// 首页（课程库）、课程首页、学习小结、考前一页纸、上传资料。
window.Views = (function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ICON = { 理论法学: '⚖', 公法: '🏛', 民商法: '🤝', 刑事法: '🔒', 诉讼法: '📜', 经济社会法: '🏭', 国际法: '🌐', 职业伦理: '🎓' };

  // ---------- 首页：课程库 ----------
  function home() {
    const el = document.getElementById('v-home');
    const cat = window.CATALOG;
    const ups = Store.state.uploads;
    const card = m => {
      const pids = [];
      const rec = (Store.state.courses[m.id] || {}).points || {};
      Object.keys(rec).forEach(k => pids.push(k));
      const st = Store.statsOf(m.id, pids);
      const started = st.lit + st.red + st.seen;
      return `<a class="course" href="#/c/${m.id}/panel">
        <div class="co-h"><b>${esc(m.name)}</b>${started ? `<span class="co-p">${st.lit}/${m.points}</span>` : ''}</div>
        <p>${esc(m.intro)}</p>
        <div class="co-f"><span>${m.boards} 板块 · ${m.points} 知识点 · ${m.lessons} 精讲</span>${m.real ? `<span class="co-real">真实案例 ${m.real}</span>` : ''}</div>
        <div class="bar"><i style="width:${(st.lit / m.points) * 100}%"></i><i class="r" style="width:${(st.red / m.points) * 100}%"></i><i class="s" style="width:${(st.seen / m.points) * 100}%"></i></div>
      </a>`;
    };
    const groups = cat.groups.map(g => {
      const cs = cat.courses.filter(c => c.group === g);
      return cs.length ? `<section class="cgroup"><h2><span aria-hidden="true">${ICON[g] || ''}</span>${g}</h2><div class="courses">${cs.map(card).join('')}</div></section>` : '';
    }).join('');
    el.innerHTML = `<div class="page wide">
      <div class="hero">
        <h1>触类<small>触类旁通</small></h1>
        <p>每门课一张能放大缩小的知识面板。先看生活例子，再看法条重点，最后用两道案例题检验自己。</p>
      </div>
      ${Store.state.seenIntro ? '' : `<div class="notice intro"><b>数据说明</b>　原型阶段，你的学习记录只保存在这台设备的浏览器里，不会上传。课程内容是草稿，未经老师和负责人逐条核对，请以法条原文和教材为准。<button class="btn sm ghost" id="okIntro">知道了</button></div>`}
      <div class="modebar card"><label class="switch"><input type="checkbox" id="quickHome" ${Store.quick ? 'checked' : ''}><i></i><b>只看知识点，不做自测</b></label><span class="sub">期末时间紧、只想过一遍知识点时打开。所有课程通用，随时可以关。</span></div>
      ${groups || '<div class="notice">还没有可用的课程。运行 tools/build_data.py 生成课程数据。</div>'}
      <section class="cgroup"><h2><span aria-hidden="true">📎</span>我的资料</h2>
        <div class="courses"><a class="course alt" href="#/upload"><div class="co-h"><b>上传自己的资料</b></div><p>PPT · PDF · Word。AI 先生成知识树，你确认后开始学习。</p><div class="co-f"><span>只有你本人可见</span></div></a>
        ${ups.map(u => `<div class="course alt"><div class="co-h"><b>${esc(u.name)}</b></div><p>${u.boards} 个板块 · 仅本人可见</p><div class="co-f"><span>${new Date(u.t).toLocaleDateString()}</span></div></div>`).join('')}</div>
      </section>
      <footer class="foot">原型 v0.2 · 内容为草稿，未经逐条核对 · <a id="resetAll">清空学习记录</a></footer>
    </div>`;
    const ok = el.querySelector('#okIntro');
    if (ok) ok.onclick = () => { Store.setSeenIntro(); home(); };
    el.querySelector('#quickHome').onchange = e => { Store.setQuick(e.target.checked); App.toast(e.target.checked ? '已打开：只看知识点，不做自测' : '已关闭：学完会有自测'); };
    el.querySelector('#resetAll').onclick = () => { if (confirm('清空本机的全部学习记录？')) { Store.reset(); home(); } };
  }

  // ---------- 学习小结（面板上的浮层） ----------
  function summary(C, scope) {
    const box = document.getElementById('summary');
    const { byId } = C._idx;
    let pids, title;
    if (scope === 'session') {
      const s = Store.endSession();
      pids = s ? s.learned : [];
      title = '本次学习小结';
    } else {
      const b = C.boards.find(x => x.id === scope);
      if (!b) return;
      pids = b.points.filter(p => Store.status(p.id) !== 'grey').map(p => p.id);
      title = `"${b.name}"小结`;
    }
    if (!pids.length) { box.hidden = true; App.toast('这次还没有学习记录'); return; }
    const lit = pids.filter(id => Store.status(id) === 'lit'), red = pids.filter(id => Store.status(id) === 'red'), seen = pids.filter(id => Store.status(id) === 'seen');
    Panel.fitPoints(pids);
    const chips = (ids, cls) => `<div class="chips">${ids.map(id => `<a class="chip ${cls}" href="#/c/${C.id}/learn/${id}">${esc(byId(id).name)}</a>`).join('')}</div>`;
    box.innerHTML = `<div class="s-card">
      <button class="s-x" aria-label="关闭">×</button>
      <h3>${title}</h3>
      <p class="s-num"><span class="lit">${lit.length}</span> 个点亮　<span class="red">${red.length}</span> 个标红　<span class="seen">${seen.length}</span> 个只看了</p>
      ${red.length ? `<p><b>下次先复习这几个：</b></p>${chips(red, 'red')}` : ''}
      ${seen.length ? `<p><b>只看了、还没自测：</b></p>${chips(seen, 'seen')}` : ''}
      ${!red.length && !seen.length ? '<p>这部分全部点亮了。</p>' : ''}
      <div class="row"><button class="btn" data-a="go">继续学习</button><a class="btn ghost" href="#/c/${C.id}/sheet">考前一页纸</a></div>
    </div>`;
    box.hidden = false;
    const close = () => { box.hidden = true; Panel.clearHighlight(); };
    box.querySelector('.s-x').onclick = close;
    box.querySelector('[data-a="go"]').onclick = () => { close(); Panel.fitAll(); };
  }
  // ---------- 考前一页纸 ----------
  function sheet(C) {
    const el = document.getElementById('v-sheet');
    const all = C._idx.order, boardOf = C._idx.boardOf;
    const r = all.filter(p => Store.status(p.id) === 'red');
    const learned = all.some(p => Store.status(p.id) !== 'grey');
    const mark = s => s === 'lit' ? '●' : s === 'red' ? '▲' : s === 'seen' ? '◐' : '○';
    const top = r.length
      ? `<h2>要复习的 ${r.length} 个知识点</h2><ol class="sh-reds">${r.map(p => {
          const L = C.lessons[p.id];
          const items = L ? L.point.items.slice(0, 3) : [];
          const memo = L && L.lawKeys ? L.lawKeys.map(k => k.memo).filter(Boolean)[0] : '';
          return `<li><b>${esc(p.name)}</b><span class="sh-b">${esc(boardOf[p.id].name)}</span><p>${esc(L ? L.point.core : p.core)}</p>${items.length ? `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${memo ? `<p class="sh-memo">好记：${esc(memo)}</p>` : ''}<p class="law">${esc(L ? L.point.law : p.law)}</p></li>`;
        }).join('')}</ol>`
      : `<div class="sh-ok">${learned ? '没有标红的知识点。下面只给整门课的骨架。' : '还没有学习记录，下面先给整门课的骨架。'}</div>`;
    el.innerHTML = `<div class="page sheet-page">
      <div class="row no-print"><a class="btn ghost sm" href="#/c/${C.id}/panel">← 回到面板</a><button class="btn sm" id="print">保存为 PDF / 打印</button></div>
      <article class="sheet">
        <header><h1>${esc(C.name)} · 考前一页纸</h1><span>触类 · ${new Date().toLocaleDateString()} · 草稿内容，以法条原文为准</span></header>
        ${top}
        <h2>整门课骨架</h2>
        <div class="sh-skel">${C.boards.map((b, i) => `<div><b>${i + 1}. ${esc(b.name)}</b><p>${b.points.map(p => `<span class="m-${Store.status(p.id)}">${mark(Store.status(p.id))}${esc(p.name)}</span>`).join('　')}</p></div>`).join('')}</div>
        <p class="sh-legend">● 已过关　▲ 不熟练　◐ 只看了　○ 未学</p>
      </article>
    </div>`;
    el.querySelector('#print').onclick = () => window.print();
  }

  // ---------- 上传资料（原型：演示流程，不真正解析文件） ----------
  const MAX_MB = 20, EXT = ['pptx', 'pdf', 'docx'];
  function upload() {
    const el = document.getElementById('v-upload');
    el.innerHTML = `<div class="page narrow">
      <nav class="crumb"><a href="#/">全部课程</a> › <b>上传自己的资料</b></nav>
      <h1 class="l-title">上传自己的资料</h1>
      <label class="drop" id="drop"><input type="file" id="file" accept=".pptx,.pdf,.docx" hidden>
        <b>点击选择文件</b><span>支持 PPT（.pptx）、PDF、Word（.docx），单个文件不超过 ${MAX_MB} MB<br>第一版只支持有文字层的文件，扫描件识别不了</span></label>
      <div id="upState"></div>
      <p class="sub">上传的资料只有你本人可见。AI 整理的内容会标注"AI 自动整理，未经人工校对"，每个知识点附出处（文件名 + 页码）。</p>
    </div>`;
    el.querySelector('#file').onchange = e => handleFile(e.target.files[0]);
  }

  function handleFile(f) {
    const st = document.getElementById('upState');
    if (!f) return;
    const ext = f.name.split('.').pop().toLowerCase();
    if (!EXT.includes(ext)) { st.innerHTML = `<div class="verdict fail">不支持 .${esc(ext)} 文件。请上传 .pptx、.pdf 或 .docx。</div>`; return; }
    if (f.size > MAX_MB * 1024 * 1024) { st.innerHTML = `<div class="verdict fail">文件 ${(f.size / 1048576).toFixed(1)} MB，超过 ${MAX_MB} MB 上限。</div>`; return; }
    const steps = ['读取文件', '提取文字', 'AI 生成知识树'];
    let i = 0;
    const tick = () => {
      st.innerHTML = `<div class="card"><b>${esc(f.name)}</b><ol class="steps">${steps.map((s, j) => `<li class="${j < i ? 'ok' : j === i ? 'on' : ''}">${s}</li>`).join('')}</ol></div>`;
      if (i++ < steps.length) setTimeout(tick, 800); else showTree(f);
    };
    tick();
  }

  function showTree(f) {
    const st = document.getElementById('upState');
    const name = f.name.replace(/\.[^.]+$/, '');
    const demo = [['第一部分', ['概念', '特征', '分类']], ['第二部分', ['主要规则', '例外情形']], ['第三部分', ['程序', '法律后果']]];
    st.innerHTML = `<div class="card">
      <div class="sec-h">知识树草稿<span class="ctag adapted">AI 自动整理，未经人工校对</span></div>
      <div class="notice">原型演示：没有真正解析你的文件，下面是固定的示例结构。正式版会提取文字、调用大模型生成，并在每个知识点旁标出"${esc(f.name)} 第 N 页"。</div>
      <ul class="tree">${demo.map(([b, ps], i) => `<li><b>${b}</b><ul>${ps.map((p, j) => `<li>${p} <span class="sub">出处：${esc(f.name)} 第 ${i * 6 + j * 2 + 2} 页（示例）</span></li>`).join('')}</ul></li>`).join('')}</ul>
      <div class="row"><button class="btn" id="okTree">确认知识树</button><button class="btn ghost" id="reTree">重新选择文件</button></div>
    </div>`;
    st.querySelector('#okTree').onclick = () => {
      Store.addUpload({ name, boards: demo.length, t: Date.now() });
      App.toast('已保存，只有你本人可见');
      location.hash = '#/';
    };
    st.querySelector('#reTree').onclick = upload;
  }

  return { home, summary, sheet, upload };
})();
