// 法条：引用显示成可点的标签，点开看国家法律法规数据库的原文；“法条”页可以翿全文、搜索。
// 搬自行诉 demo（c95238af20d9），改为配合多课程结构：法条数据按课程按需加载（data/laws/<课程 id>.js），不再依赖全局 COURSE。
// 没有法条数据的课程：chip/linkify 都原样显示文字，不会报错。
window.Law = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ORDER = { xzss: ['xzsf', 'jieshi', 'fuyi', 'peichang', 'zhengju'] };
  const TAB = { xzsf: '行政诉讼法', jieshi: '行诉法解释', fuyi: '行政复议法', peichang: '国家赔偿法', zhengju: '证据规定' };
  const NAMES = { '行政诉讼法': 'xzsf', '中华人民共和国行政诉讼法': 'xzsf', '行诉法解释': 'jieshi', '行诉解释': 'jieshi', '行政复议法': 'fuyi', '国家赔偿法': 'peichang', '行政诉讼证据规定': 'zhengju' };
  const DIG = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const num = s => {
    if (/^\d+$/.test(s)) return +s;
    let n = 0, cur = 0;
    for (const ch of s) {
      if (ch in DIG) cur = DIG[ch];
      else if (ch === '十') { n += (cur || 1) * 10; cur = 0; }
      else if (ch === '百') { n += (cur || 1) * 100; cur = 0; }
    }
    return n + cur;
  };

  const LAWS = () => window.LAWS || {};
  const paras = r => { const L = LAWS()[r.law]; return (L && L.articles[String(r.art)]) || null; };
  // 一条拆成款：（一）（二）这样的项归到前一款
  function kuans(ps) {
    const out = [];
    ps.forEach(p => { if (/^（[一二三四五六七八九十]+）/.test(p) && out.length) out[out.length - 1].push(p); else out.push([p]); });
    return out;
  }

  function label(r) {
    const L = LAWS()[r.law];
    if (!L) return r.raw || '';
    return `${L.short}第${r.art}条` + (r.kuan ? `第${r.kuan.join('、')}款` : '') + (r.xiang ? `第${r.xiang.join('、')}项` : '');
  }

  // 条文正文：引用到的款、项加底色；指定了款时其余款变淡
  function body(r, q) {
    const ps = paras(r);
    if (!ps) return '';
    const ks = kuans(ps);
    const kSet = r.kuan ? new Set(r.kuan) : (r.xiang ? new Set([1]) : null);
    const hl = s => q ? esc(s).split(esc(q)).join(`<mark>${esc(q)}</mark>`) : esc(s);
    return ks.map((k, i) => {
      const on = kSet && kSet.has(i + 1), off = kSet && !on;
      return `<div class="lw-k${on && !r.xiang ? ' hit' : ''}${off ? ' off' : ''}">${k.map((p, j) => {
        const item = j > 0 && r.xiang && on && r.xiang.includes(j);
        return `<p class="${j ? 'lw-x' : ''}${item ? ' hit' : ''}">${hl(p)}</p>`;
      }).join('')}</div>`;
    }).join('');
  }

  function chip(r) {
    if (!r || !r.law) return r && r.raw ? `<span class="lref raw">${esc(r.raw)}</span>` : '';
    if (!LAWS()[r.law]) return '';
    return `<button type="button" class="lref" data-ref="${esc(JSON.stringify(r))}">${esc(label(r))}</button>`;
  }
  const chips = refs => (refs || []).map(chip).join('');

  // 正文里的“第13条第3项”“《行诉法解释》第20条”变成可点的；没写法名的条号按行政诉讼法算。
  // 这里的法名白名单是为行诉课写的；没有加载对应法条数据时 paras(r) 会返回空，自动跳过，不会链错。
  const RE = /(?:《(中华人民共和国行政诉讼法|行政诉讼法|行诉法解释|行政复议法|国家赔偿法|行政诉讼证据规定)》|(行诉法解释|行诉解释))?第([0-9]+|[一二三四五六七八九十百零]+)条(?:第([0-9一二三四五六七八九十]+)款)?(?:第([0-9一二三四五六七八九十]+)项)?/g;
  function linkify(text) {
    const s = String(text == null ? '' : text);
    if (!Object.keys(LAWS()).length) return esc(s);
    const foreign = (s.match(/《([^》]+)》/g) || []).some(x => !(x.slice(1, -1) in NAMES));
    let out = '', last = 0, m;
    RE.lastIndex = 0;
    while ((m = RE.exec(s))) {
      const name = m[1] || m[2];
      if (!name && foreign) continue;
      const r = { law: name ? NAMES[name] : 'xzsf', art: num(m[3]) };
      if (m[4]) r.kuan = [num(m[4])];
      if (m[5]) r.xiang = [num(m[5])];
      if (!paras(r)) continue;
      out += esc(s.slice(last, m.index)) + `<a href="#" class="lref in" data-ref="${esc(JSON.stringify(r))}">${esc(m[0])}</a>`;
      last = m.index + m[0].length;
    }
    return out + esc(s.slice(last));
  }

  // 条文 -> 用到它的知识点（按当前课程现算，课程不大不值得缓存）
  function usedBy(C) {
    const map = {};
    (C.boards || []).forEach(b => b.points.forEach(p => (p.refs || []).forEach(r => {
      if (!r.law) return;
      const k = r.law + ':' + r.art;
      (map[k] = map[k] || []).includes(p.id) || map[k].push(p.id);
    })));
    return map;
  }

  // ---------- 原文弹层 ----------
  const wrap = () => document.getElementById('lawsheet');
  function open(r) {
    const C = window.Course && Course.cur;
    if (!C) return;
    const L = LAWS()[r.law], ps = paras(r);
    if (!L || !ps) return;
    const w = wrap();
    const pts = (usedBy(C)[r.law + ':' + r.art] || []).map(id => C._idx.byId(id)).filter(Boolean);
    w.innerHTML = `<div class="ls-back" data-x></div>
      <div class="ls" role="dialog" aria-label="${esc(label(r))}">
        <div class="ls-h"><div><b>${esc(L.short)}</b><span>第${r.art}条</span></div><button class="ls-x" data-x aria-label="关闭">×</button></div>
        <div class="ls-v">${esc(L.version)}</div>
        <div class="lw">${body(r)}</div>
        ${pts.length ? `<div class="ls-pts"><span>讲到这条的知识点</span>${pts.map(p => `<a class="chip" href="#/c/${C.id}/learn/${p.id}">${esc(p.name)}</a>`).join('')}</div>` : ''}
        <div class="row ls-a"><a class="btn ghost sm" href="#/c/${C.id}/law/${r.law}/${r.art}">看前后条文</a><a class="btn ghost sm" href="${esc(L.url)}&title=${encodeURIComponent(L.title)}" target="_blank" rel="noopener">国家法律法规数据库 ↗</a></div>
        <div class="ls-src">原文来自国家法律法规数据库，现行有效版本</div>
      </div>`;
    w.hidden = false;
    requestAnimationFrame(() => w.classList.add('on'));
  }
  function close() {
    const w = wrap();
    if (!w || w.hidden) return;
    w.classList.remove('on');
    setTimeout(() => { w.hidden = true; w.innerHTML = ''; }, 180);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('.lref[data-ref]');
    if (b) { e.preventDefault(); open(JSON.parse(b.dataset.ref)); return; }
    if (e.target.closest('#lawsheet [data-x]')) close();
    if (e.target.closest('#lawsheet a[href^="#"]')) close();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('hashchange', close);

  // ---------- 法条页 ----------
  let curKey = null, query = '';
  // “第三章 管 辖” -> “第三章 管辖”
  const chap = t => t.replace(/^(第\S+?[章节])\s*/, '$1 ').replace(/^(\S+ )(.*)$/, (m, a, b) => a + (b.replace(/\s/g, '').length <= 3 ? b.replace(/\s/g, '') : b));

  function page(key, art) {
    const C = window.Course && Course.cur;
    const el = document.getElementById('v-law');
    if (!C) { el.innerHTML = '<div class="page narrow"><p class="sub">请先进入一门课。</p></div>'; return; }
    const order = (ORDER[C.id] || Object.keys(LAWS())).filter(k => LAWS()[k]);
    if (!order.length) { el.innerHTML = `<div class="page narrow"><nav class="crumb"><a href="#/">全部课程</a> › <a href="#/c/${C.id}/panel">${esc(C.name)}</a> › <b>法条原文</b></nav><h1 class="l-title">法条原文</h1><p class="sub">这门课暂时还没有法条原文数据。</p></div>`; return; }
    if (key && LAWS()[key]) curKey = key;
    else if (!curKey || !LAWS()[curKey]) curKey = order[0];
    const L = LAWS()[curKey];
    el.innerHTML = `<div class="page narrow law-page">
      <nav class="crumb"><a href="#/">全部课程</a> › <a href="#/c/${C.id}/panel">${esc(C.name)}</a> › <b>法条原文</b></nav>
      <h1 class="l-title">法条原文</h1>
      <p class="sub lp-src">国家法律法规数据库的现行有效版本</p>
      <div class="lp-tabs">${order.map(k => `<a class="${k === curKey ? 'on' : ''}" href="#/c/${C.id}/law/${k}">${esc(TAB[k] || LAWS()[k].short)}</a>`).join('')}</div>
      <div class="lp-head"><h2>${esc(L.title)}</h2><span>${esc(L.version)}</span></div>
      <div class="lp-find"><input id="lawQ" type="search" placeholder="搜条文里的字，或者输入条号" value="${esc(query)}" autocomplete="off"><span id="lawN" class="sub"></span></div>
      ${L.chapters && L.chapters.length ? `<div class="lp-toc"${query ? ' hidden' : ''}>${L.chapters.filter(c => c.level === 1).map(c => `<a data-go="${c.from}">${esc(chap(c.title))}</a>`).join('')}</div>` : ''}
      <div id="lawList"></div>
    </div>`;
    const q = el.querySelector('#lawQ');
    q.oninput = () => { query = q.value.trim(); const t = el.querySelector('.lp-toc'); if (t) t.hidden = !!query; list(C); };
    const toc = el.querySelector('.lp-toc');
    if (toc) toc.addEventListener('click', e => {
      const a = e.target.closest('[data-go]'); if (!a) return;
      query = ''; q.value = ''; list(C); go(+a.dataset.go, false);
    });
    list(C);
    if (art) setTimeout(() => go(+art, true), 30); else window.scrollTo(0, 0);
  }

  function list(C) {
    const L = LAWS()[curKey], box = document.getElementById('lawList'), n = document.getElementById('lawN');
    const nums = Object.keys(L.articles).map(Number).sort((a, b) => a - b);
    const q = query;
    const byNo = q.match(/^第?\s*(\d+|[一二三四五六七八九十百零]+)\s*条?$/);
    let shown = nums;
    if (q && !byNo) shown = nums.filter(a => L.articles[a].join('').includes(q));
    const chapAt = {};
    if (!q && L.chapters) L.chapters.forEach(c => { (chapAt[c.from] = chapAt[c.from] || []).push(c); });
    const used = usedBy(C);
    box.innerHTML = shown.map(a => {
      const pts = (used[curKey + ':' + a] || []).map(id => C._idx.byId(id)).filter(Boolean);
      return (chapAt[a] || []).map(c => `<h3 class="lp-ch l${c.level}">${esc(chap(c.title))}</h3>`).join('')
        + `<article class="art" id="a-${a}"><div class="art-h"><b>第${a}条</b>${pts.map(p => `<a class="art-p" href="#/c/${C.id}/learn/${p.id}">${esc(p.name)}</a>`).join('')}</div><div class="lw">${body({ law: curKey, art: a }, q && !byNo ? q : '')}</div></article>`;
    }).join('') || `<p class="sub">没有找到“${esc(q)}”。</p>`;
    n.textContent = q && !byNo ? `${shown.length} 条` : '';
    if (byNo) go(num(byNo[1]), true);
  }

  function go(a, flash) {
    const t = document.getElementById('a-' + a);
    if (!t) return;
    const bar = document.querySelector('.lp-find');
    const y = t.getBoundingClientRect().top + window.scrollY - 52 - (bar ? bar.offsetHeight : 0) - 10;
    window.scrollTo({ top: y, behavior: 'smooth' });
    if (flash) { t.classList.remove('target'); void t.offsetWidth; t.classList.add('target'); }
  }

  return { label, chip, chips, body, linkify, open, close, page, paras, esc, short: k => (LAWS()[k] || {}).short };
})();
