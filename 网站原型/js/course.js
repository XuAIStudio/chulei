// 课程加载：按需加载 data/courses/<id>.js，切换当前课程。有法条原文数据的课程还会加载 data/laws/<id>.js。
window.Course = (function () {
  const loaded = {};
  const lawsLoaded = {};
  let cur = null;

  function load(id) {
    if (window.COURSES && COURSES[id]) return Promise.resolve(COURSES[id]);
    if (loaded[id]) return loaded[id];
    loaded[id] = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = `data/courses/${id}.js`;
      s.onload = () => (COURSES && COURSES[id] ? ok(COURSES[id]) : fail(new Error('课程数据为空')));
      s.onerror = () => { delete loaded[id]; fail(new Error('找不到课程 ' + id)); };
      document.head.appendChild(s);
    });
    return loaded[id];
  }

  // 法条原文是辅助功能，加载失败不影响课程正常使用
  function loadLaws(id) {
    const meta = Course.meta(id);
    if (!meta || !meta.lawText) return Promise.resolve();
    if (lawsLoaded[id]) return lawsLoaded[id];
    lawsLoaded[id] = new Promise(ok => {
      const s = document.createElement('script');
      s.src = `data/laws/${id}.js`;
      s.onload = ok;
      s.onerror = ok;
      document.head.appendChild(s);
    });
    return lawsLoaded[id];
  }

  function index(c) {
    if (c._idx) return c;
    const order = c.boards.flatMap(b => b.points);
    const boardOf = {}, pos = {};
    c.boards.forEach(b => b.points.forEach(p => { boardOf[p.id] = b; }));
    order.forEach((p, i) => { pos[p.id] = i; });
    c._idx = { order, boardOf, pos, byId: id => order.find(p => p.id === id) };
    return c;
  }

  async function use(id) {
    const c = index(await load(id));
    await loadLaws(id);
    cur = c;
    Store.useCourse(id);
    return c;
  }

  // 视频：有核实过的 url 用 url，否则跳到 B 站搜索
  function videoLink(v) {
    if (!v) return null;
    if (v.url) return { href: v.url, label: '看讲解视频', verified: true };
    return { href: 'https://search.bilibili.com/all?keyword=' + encodeURIComponent(v.keyword), label: '在 B 站搜讲解视频', verified: false };
  }

  return {
    load, use, videoLink,
    get cur() { return cur; },
    meta(id) { return (window.CATALOG.courses || []).find(c => c.id === id); },
  };
})();
