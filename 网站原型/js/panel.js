// 知识面板：可缩放、拖动的画布；分层显示；小地图；聚焦板块；学习状态实时着色。
window.Panel = (function () {
  let C = null;
  const BW = 440, TW = 200, TH = 112, TG = 12, HEAD = 96, PB = 22, MARGIN = 120;
  const LOD1 = 0.55, LOD2 = 1.45;
  let vp, world, mini, crumb, inited = false, portrait = null, builtFor = null;
  let cam = { x: 0, y: 0, k: 1 }, layout = {}, worldW = 0, worldH = 0, minK = 0.05, anim = 0;
  let focused = null, highlight = null;
  const L = id => C.lessons[id];

  // ---------- 布局 ----------
  function computeLayout() {
    portrait = vp.clientHeight > vp.clientWidth * 1.1;
    const cols = portrait ? 2 : 5, GX = portrait ? 100 : 140, GY = portrait ? 130 : 200;
    const rows = Math.ceil(C.boards.length / cols);
    const rowH = [];
    C.boards.forEach((b, i) => {
      const r = Math.floor(i / cols);
      const h = HEAD + Math.ceil(b.points.length / 2) * (TH + TG) + PB;
      rowH[r] = Math.max(rowH[r] || 0, h);
    });
    C.boards.forEach((b, i) => {
      const r = Math.floor(i / cols);
      let c = i % cols;
      if (r % 2 === 1) c = cols - 1 - c; // 蛇形排列，保持"案件从发生到结束"的顺序
      let y = MARGIN;
      for (let j = 0; j < r; j++) y += rowH[j] + GY;
      const h = HEAD + Math.ceil(b.points.length / 2) * (TH + TG) + PB;
      layout[b.id] = { x: MARGIN + c * (BW + GX), y, w: BW, h, r, c };
    });
    worldW = MARGIN * 2 + cols * BW + (cols - 1) * GX;
    worldH = MARGIN * 2 + rowH.reduce((a, h) => a + h, 0) + (rows - 1) * GY;
  }

  function render() {
    world.style.width = worldW + 'px';
    world.style.height = worldH + 'px';
    let paths = '';
    C.boards.forEach((b, i) => {
      const n = C.boards[i + 1];
      if (!n) return;
      const a = layout[b.id], z = layout[n.id];
      if (a.r === z.r) {
        const y = a.y + HEAD / 2, right = a.c < z.c;
        paths += `<path d="M${right ? a.x + a.w : a.x} ${y} L${right ? z.x - 6 : z.x + z.w + 6} ${y}"/>`;
      } else {
        const x = a.x + a.w / 2;
        paths += `<path d="M${x} ${a.y + a.h} L${x} ${z.y - 6}"/>`;
      }
    });
    let html = `<svg class="links" width="${worldW}" height="${worldH}"><defs><marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>${paths}</svg>`;
    C.boards.forEach((b, i) => {
      const l = layout[b.id];
      const tiles = b.points.map((p, j) => {
        const tx = 14 + (j % 2) * (TW + TG), ty = HEAD + Math.floor(j / 2) * (TH + TG);
        const tag = L(p.id) ? '<i class="t-tag">精讲</i>' : '';
        return `<div class="tile" data-p="${p.id}" style="left:${tx}px;top:${ty}px">${tag}<div class="t-name">${p.name}</div><div class="t-core">${p.core}</div></div>`;
      }).join('');
      const dots = b.points.map(p => `<i data-d="${p.id}"></i>`).join('');
      html += `<div class="board" data-b="${b.id}" style="left:${l.x}px;top:${l.y}px;width:${l.w}px;height:${l.h}px">
        <div class="b-head"><span class="b-no">${String(i + 1).padStart(2, '0')}</span><span class="b-name">${b.name}</span><span class="b-prog"></span></div>
        <div class="b-glance"><div class="g-name">${b.name}</div><div class="g-prog"></div><div class="g-dots">${dots}</div></div>
        <div class="tiles">${tiles}</div></div>`;
    });
    world.innerHTML = html;
    refresh();
  }

  // ---------- 状态着色 ----------
  function refresh() {
    if (!inited || !C || builtFor !== C.id) return;
    C.boards.forEach(b => {
      const el = world.querySelector(`[data-b="${b.id}"]`);
      let lit = 0, red = 0, seen = 0;
      b.points.forEach(p => {
        const s = Store.status(p.id);
        if (s === 'lit') lit++;
        if (s === 'red') red++;
        if (s === 'seen') seen++;
        const t = el.querySelector(`[data-p="${p.id}"]`), d = el.querySelector(`[data-d="${p.id}"]`);
        t.className = 'tile s-' + s + (highlight && !highlight.has(p.id) ? ' dim' : '');
        d.className = 's-' + s;
      });
      const prog = `${lit}/${b.points.length}` + (red ? `<em>${red} 红</em>` : '') + (seen ? `<em class="seen">${seen} 已看</em>` : '');
      el.querySelector('.b-prog').innerHTML = prog;
      el.querySelector('.g-prog').innerHTML = prog;
      el.classList.toggle('done', lit === b.points.length);
    });
    updateDim();
    drawMini();
  }

  function updateDim() {
    C.boards.forEach(b => {
      const el = world.querySelector(`[data-b="${b.id}"]`);
      const dim = (focused && focused !== b.id) || (highlight && !b.points.some(p => highlight.has(p.id)));
      el.classList.toggle('dim', !!dim);
      el.classList.toggle('focus', focused === b.id);
    });
  }

  function updateCrumb() {
    const b = focused && C.boards.find(x => x.id === focused);
    crumb.innerHTML = `<a data-act="all">${C.name}</a>` + (b ? ` <span>›</span> <b>${b.name}</b>` : '');
  }
  // ---------- 镜头 ----------
  function apply() {
    world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.k})`;
    const lod = cam.k < LOD1 ? 0 : cam.k < LOD2 ? 1 : 2;
    world.dataset.lod = lod;
    drawMini();
  }

  // 用户手动缩小到接近全局时，退出聚焦
  function checkUnfocus() {
    if (focused && cam.k < fitRect(0, 0, worldW, worldH).k * 1.25) { focused = null; updateDim(); updateCrumb(); drawMini(); }
  }

  function fitRect(x, y, w, h, pad = 32) {
    const W = vp.clientWidth, H = vp.clientHeight;
    const k = Math.min((W - pad * 2) / w, (H - pad * 2) / h);
    return { k, x: (W - w * k) / 2 - x * k, y: (H - h * k) / 2 - y * k };
  }

  function animateTo(t, ms = 450) {
    cancelAnimationFrame(anim);
    const W = vp.clientWidth / 2, H = vp.clientHeight / 2;
    const c0 = { cx: (W - cam.x) / cam.k, cy: (H - cam.y) / cam.k, k: cam.k };
    const c1 = { cx: (W - t.x) / t.k, cy: (H - t.y) / t.k, k: t.k };
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      const k = c0.k * Math.pow(c1.k / c0.k, e);
      const cx = c0.cx + (c1.cx - c0.cx) * e, cy = c0.cy + (c1.cy - c0.cy) * e;
      cam = { k, x: W - cx * k, y: H - cy * k };
      apply();
      if (p < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  function zoomAt(sx, sy, f) {
    const k = Math.max(minK, Math.min(3, cam.k * f));
    const wx = (sx - cam.x) / cam.k, wy = (sy - cam.y) / cam.k;
    cam = { k, x: sx - wx * k, y: sy - wy * k };
    apply();
  }

  function fitAll(instant) {
    focused = null; highlight = null;
    const t = fitRect(0, 0, worldW, worldH);
    minK = t.k * 0.7;
    refresh(); updateCrumb();
    instant ? (cam = t, apply()) : animateTo(t);
  }

  function focusBoard(id) {
    const l = layout[id];
    focused = id; highlight = null;
    refresh(); updateCrumb();
    animateTo(fitRect(l.x, l.y, l.w, l.h, 24));
  }

  // 学习小结：缩到"本次学过的部分"，其他变淡
  function fitPoints(pids) {
    const bs = C.boards.filter(b => b.points.some(p => pids.includes(p.id)));
    if (!bs.length) return fitAll();
    const x0 = Math.min(...bs.map(b => layout[b.id].x)), y0 = Math.min(...bs.map(b => layout[b.id].y));
    const x1 = Math.max(...bs.map(b => layout[b.id].x + layout[b.id].w)), y1 = Math.max(...bs.map(b => layout[b.id].y + layout[b.id].h));
    focused = null; highlight = new Set(pids);
    refresh(); updateCrumb();
    const t = fitRect(x0, y0, x1 - x0, y1 - y0, 40);
    animateTo({ ...t, k: Math.min(t.k, 1.3) });
  }

  // ---------- 小地图 ----------
  function drawMini() {
    if (!mini || !worldW) return;
    const ctx = mini.getContext('2d'), dpr = window.devicePixelRatio || 1;
    const MW = mini.clientWidth, MH = mini.clientHeight;
    if (mini.width !== MW * dpr) { mini.width = MW * dpr; mini.height = MH * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, MW, MH);
    const s = Math.min(MW / worldW, MH / worldH), ox = (MW - worldW * s) / 2, oy = (MH - worldH * s) / 2;
    C.boards.forEach(b => {
      const l = layout[b.id], n = b.points.length;
      const lit = b.points.filter(p => Store.status(p.id) === 'lit').length;
      const red = b.points.filter(p => Store.status(p.id) === 'red').length;
      const seen = b.points.filter(p => Store.status(p.id) === 'seen').length;
      ctx.fillStyle = red ? '#b8473a' : lit === n ? '#c9962b' : lit ? '#d9c28a' : seen ? '#a9bccb' : '#cfc8bb';
      ctx.globalAlpha = focused && focused !== b.id ? 0.35 : 1;
      ctx.fillRect(ox + l.x * s, oy + l.y * s, l.w * s, l.h * s);
    });
    ctx.globalAlpha = 1;
    const W = vp.clientWidth, H = vp.clientHeight;
    ctx.strokeStyle = '#1f2a37'; ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + (-cam.x / cam.k) * s, oy + (-cam.y / cam.k) * s, (W / cam.k) * s, (H / cam.k) * s);
  }

  function miniJump(e) {
    const r = mini.getBoundingClientRect();
    const MW = r.width, MH = r.height, s = Math.min(MW / worldW, MH / worldH);
    const ox = (MW - worldW * s) / 2, oy = (MH - worldH * s) / 2;
    const wx = (e.clientX - r.left - ox) / s, wy = (e.clientY - r.top - oy) / s;
    animateTo({ k: cam.k, x: vp.clientWidth / 2 - wx * cam.k, y: vp.clientHeight / 2 - wy * cam.k }, 300);
  }
  // ---------- 手势：拖动、滚轮缩放、双指缩放、点击 ----------
  function bindInput() {
    const pts = new Map();
    let moved = 0, downTarget = null, pinch = null;
    vp.addEventListener('pointerdown', e => {
      cancelAnimationFrame(anim);
      vp.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) { moved = 0; downTarget = e.target; }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
        moved = 99;
      }
    });
    vp.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        cam.x += dx; cam.y += dy; apply();
      } else if (pts.size === 2 && pinch) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const r = vp.getBoundingClientRect();
        cam.x += dx / 2; cam.y += dy / 2;
        zoomAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinch.d);
        pinch.d = d;
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (pts.size) return;
      checkUnfocus();
      if (moved > 6 || !downTarget) return;
      const tile = downTarget.closest('.tile'), board = downTarget.closest('.board');
      if (tile && world.dataset.lod !== '0') location.hash = `#/c/${C.id}/learn/${tile.dataset.p}`;
      else if (board) focusBoard(board.dataset.b);
    };
    vp.addEventListener('pointerup', up);
    vp.addEventListener('pointercancel', up);
    vp.addEventListener('wheel', e => {
      e.preventDefault();
      cancelAnimationFrame(anim);
      const r = vp.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)));
      checkUnfocus();
    }, { passive: false });
    mini.addEventListener('pointerdown', e => { e.stopPropagation(); miniJump(e); });
    crumb.addEventListener('click', e => { if (e.target.dataset.act === 'all') fitAll(); });
    window.addEventListener('resize', () => {
      if (!inited || !vp.clientWidth) return;
      const was = portrait;
      if (!C) return;
      if ((vp.clientHeight > vp.clientWidth * 1.1) !== was) { computeLayout(); render(); fitAll(true); }
      else { minK = fitRect(0, 0, worldW, worldH).k * 0.7; drawMini(); }
    });
  }

  // ---------- 对外接口 ----------
  function show(course) {
    C = course;
    if (!inited) {
      vp = document.getElementById('vp'); world = document.getElementById('world');
      mini = document.getElementById('mini'); crumb = document.getElementById('crumb');
      inited = true;
      bindInput();
    }
    if (builtFor !== C.id) {
      builtFor = C.id; focused = null; highlight = null;
      computeLayout(); render(); fitAll(true);
    } else {
      refresh();
    }
  }

  function zoomBy(f) { zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, f); checkUnfocus(); }
  function clearHighlight() { highlight = null; refresh(); }

  Store.onChange(() => { if (C) refresh(); });
  return { show, refresh, fitAll, focusBoard, fitPoints, zoomBy, clearHighlight };
})();
