// 路由与公共交互。
// #/                         课程库
// #/c/<课程>/panel            知识面板
// #/c/<课程>/learn/<知识点>    学习页
// #/c/<课程>/sheet            考前一页纸
// #/c/<课程>/summary/<范围>    学习小结
// #/upload                   上传资料
window.App = (function () {
  let toastT, seq = 0;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2200);
  }

  function showView(name) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + name));
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === name));
    document.body.dataset.view = name;
  }

  function setNav(C) {
    const nav = document.getElementById('topnav');
    const meta = C && Course.meta(C.id);
    const lawLink = meta && meta.lawText ? `<a href="#/c/${C.id}/law" data-nav="law">法条</a>` : '';
    nav.innerHTML = C
      ? `<a href="#/" data-nav="home">全部课程</a><a href="#/c/${C.id}/panel" data-nav="panel">${C.name}</a>${lawLink}<a href="#/c/${C.id}/sheet" data-nav="sheet"><span class="long">考前一页纸</span><span class="short">一页纸</span></a>`
      : `<a href="#/" data-nav="home">全部课程</a>`;
    document.title = C ? `触类 · ${C.name}` : '触类';
  }

  function updateEnd(C) {
    const cur = C && Store.current();
    const b = document.getElementById('endBtn');
    b.hidden = !(cur && cur.learned.length);
    b.onclick = () => { location.hash = `#/c/${C.id}/summary/session`; };
  }

  async function route() {
    const my = ++seq;
    const parts = (location.hash || '#/').replace(/^#\/?/, '').split('/');
    document.getElementById('summary').hidden = true;
    if (parts[0] !== 'c') {
      setNav(null); updateEnd(null);
      if (parts[0] === 'upload') { showView('upload'); Views.upload(); } else { showView('home'); Views.home(); }
      return;
    }
    const [, cid, page, ...rest] = parts;
    let C;
    try { C = await Course.use(cid); } catch (e) { toast('没有找到这门课'); location.hash = '#/'; return; }
    if (my !== seq) return; // 期间又切了页面
    setNav(C);
    switch (page) {
      case 'learn': showView('learn'); Learn.open(C, rest[0]); break;
      case 'sheet': showView('sheet'); Views.sheet(C); break;
      case 'summary': showView('panel'); Panel.show(C); Views.summary(C, rest[0]); break;
      case 'law': showView('law'); Law.page(rest[0], rest[1]); break;
      default: showView('panel'); Panel.show(C);
    }
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === (page === 'learn' || page === 'summary' || !page ? 'panel' : page)));
    updateEnd(C);
  }

  function init() {
    document.getElementById('zIn').onclick = () => Panel.zoomBy(1.4);
    document.getElementById('zOut').onclick = () => Panel.zoomBy(1 / 1.4);
    document.getElementById('zAll').onclick = () => Panel.fitAll();
    Store.onChange(() => updateEnd(Course.cur));
    // 旧链接 #/panel、#/learn/p203 等指向行政诉讼法
    const m = (location.hash || '').match(/^#\/(panel|learn|sheet|summary)(\/.*)?$/);
    if (m) location.replace(`#/c/xzss/${m[1]}${m[2] || ''}`);
    window.addEventListener('hashchange', route);
    route();
  }

  document.addEventListener('DOMContentLoaded', init);
  return { toast };
})();
