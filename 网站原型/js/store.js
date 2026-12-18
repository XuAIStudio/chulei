// 学习记录：存在浏览器本地（原型）。正式版改存 Supabase。
// 每门课分开记录：courses[课程id] = { points, current, sessions }
// 知识点状态：grey 未学 / seen 已看（跳过自测）/ lit 已过关 / red 不熟练
window.Store = (function () {
  const KEY = 'chulei.v2', OLD = 'chulei.v1';
  const blankCourse = () => ({ points: {}, current: null, sessions: [] });
  const blank = () => ({ courses: {}, reports: [], uploads: [], seenIntro: false, quick: false });
  let s;
  try { s = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { s = blank(); }
  // 从 v1 迁移：v1 只有行政诉讼法一门课
  if (!localStorage.getItem(KEY)) {
    try {
      const o = JSON.parse(localStorage.getItem(OLD));
      if (o) {
        s.courses.xzss = { points: o.points || {}, current: o.current || null, sessions: o.sessions || [] };
        s.reports = o.reports || []; s.uploads = o.uploads || []; s.seenIntro = !!o.seenIntro;
      }
    } catch (e) { /* 旧数据损坏就忽略 */ }
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(s));
  const listeners = [];
  let cid = null;

  const course = id => (s.courses[id || cid] = s.courses[id || cid] || blankCourse());
  const rec = (pid, id) => course(id).points[pid] || { status: 'grey', attempts: 0, history: [] };

  function ensureSession() {
    const c = course();
    if (!c.current) c.current = { start: Date.now(), learned: [] };
    return c.current;
  }
  function markLearned(pid) {
    const cur = ensureSession();
    if (!cur.learned.includes(pid)) cur.learned.push(pid);
  }

  return {
    get state() { return s; },
    get courseId() { return cid; },
    useCourse(id) { cid = id; },
    current() { return course().current; },
    status(pid, id) { return rec(pid, id).status; },
    statsOf(id, pids) {
      let lit = 0, red = 0, seen = 0;
      pids.forEach(p => { const st = rec(p, id).status; if (st === 'lit') lit++; else if (st === 'red') red++; else if (st === 'seen') seen++; });
      return { lit, red, seen };
    },
    record: rec,
    onChange(fn) { listeners.push(fn); },
    emit() { listeners.forEach(fn => fn()); },
    // 一次完整的自测结果。firstTry = 两道题是否都第 1 次就答对；review = 是否复习模式
    finish(pid, { attempts, firstTry, passed, review }) {
      const c = course(), r = rec(pid);
      let status;
      if (!passed) status = 'red';
      else if (review) status = 'lit';
      else status = firstTry ? 'lit' : 'red';
      r.status = status;
      r.attempts += attempts;
      r.history.push({ t: Date.now(), attempts, passed, firstTry, review: !!review });
      c.points[pid] = r;
      markLearned(pid);
      save(); this.emit();
      return status;
    },
    // 只看知识点、跳过自测：已过关或不熟练的不降级
    seen(pid) {
      const c = course(), r = rec(pid);
      if (r.status === 'grey') { r.status = 'seen'; r.history.push({ t: Date.now(), skipped: true }); c.points[pid] = r; }
      markLearned(pid);
      save(); this.emit();
      return r.status;
    },
    endSession() {
      const c = course(), cur = c.current;
      if (cur && cur.learned.length) { cur.end = Date.now(); c.sessions.push(cur); }
      c.current = null; save();
      return cur;
    },
    get quick() { return !!s.quick; },
    setQuick(v) { s.quick = !!v; save(); this.emit(); },
    report(item) { s.reports.push(Object.assign({ t: Date.now(), course: cid }, item)); save(); },
    addUpload(u) { s.uploads.push(u); save(); },
    setSeenIntro() { s.seenIntro = true; save(); },
    reset() { s = Object.assign(blank(), { seenIntro: s.seenIntro }); save(); this.emit(); }
  };
})();
