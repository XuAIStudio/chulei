// 知识点学习页。顺序（依据用户调研）：
//   生活例子 → 知识点 + 法条重点 → 视频入口 → 案例一 + 简答题（只考本知识点）
//   → 案例二 + 选择题（串联前面的知识点；不提示单选多选；答错换说法重答，直到答对）
// 自测可跳过："只看知识点"模式，或页面上的"跳过自测"。
window.Learn = (function () {
  const TYPE = {
    real: { label: '真实案例', cls: 'real' },
    class: { label: '课堂案例', cls: 'class' },
    adapted: { label: '改编情景，非真实案件', cls: 'adapted' }
  };
  let el, C, ctx = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // 有法条数据时，把正文里的“第N条”变成可点的；没有就原样转义
  const lk = s => window.Law ? Law.linkify(s) : esc(s);
  const href = (...p) => '#/c/' + C.id + (p.length ? '/' + p.join('/') : '');

  function reportBtn(sec) { return `<button class="rep" data-rep="${sec}">这里有问题</button>`; }

  // 法条原文里高亮关键词
  function markLaw(text, marks) {
    let h = esc(text);
    (marks || []).slice().sort((a, b) => b.length - a.length).forEach(m => {
      const e = esc(m);
      h = h.split(e).join(`\u0000${e}\u0001`);
    });
    return h.replace(/\u0000/g, '<mark>').replace(/\u0001/g, '</mark>');
  }

  function caseCard(cs, n, title) {
    const t = TYPE[cs.type];
    const tail = cs.type === 'real'
      ? `案号：${esc(cs.caseNo)}${cs.url ? `　<a href="${esc(cs.url)}" target="_blank" rel="noopener">查看原文 ↗</a>` : ''}`
      : cs.type === 'adapted' ? `依据：${esc(String(cs.source).replace(/^依据/, ''))}` : `出处：${esc(cs.source)}`;
    return `<div class="sec-h"><span class="step">${n}</span>${title}<span class="ctag ${t.cls}">${t.label}</span>${reportBtn('case' + n)}</div>
      <h3 class="c-title">${esc(cs.title)}</h3>
      <p class="c-story">${esc(cs.story)}</p>
      ${cs.focus || cs.result ? `<dl class="c-dl">${cs.focus ? `<dt>争议焦点</dt><dd>${esc(cs.focus)}</dd>` : ''}${cs.result ? `<dt>${cs.type === 'adapted' ? '处理结果' : '法院怎么判'}</dt><dd>${esc(cs.result)}</dd>` : ''}</dl>` : ''}
      <p class="c-src">${tail}</p>
      ${cs.lawNote ? `<p class="c-note">法条版本提示：${esc(cs.lawNote)}</p>` : ''}`;
  }

  function open(course, pid) {
    C = course;
    el = document.getElementById('v-learn');
    const { byId, boardOf } = C._idx;
    const p = byId(pid);
    if (!p) { location.hash = href('panel'); return; }
    const b = boardOf[pid], L = C.lessons[pid];
    const status = Store.status(pid);
    const review = status === 'red';
    const quick = Store.quick;
    const crumb = `<nav class="crumb"><a href="#/">全部课程</a> › <a href="${href('panel')}">${esc(C.name)}</a> › <a href="${href('panel')}" data-focus="${b.id}">${esc(b.name)}</a> › <b>${esc(p.name)}</b></nav>`;

    if (!L) {
      const refs = p.refs || [];
      const lawBlock = (window.Law && refs.length)
        ? refs.map(r => r.law ? `<div class="lw-blk"><div class="lw-t">${Law.chip(r)}</div><div class="lw">${Law.body(r)}</div></div>` : '').join('')
        : '';
      el.innerHTML = `<div class="page narrow">${crumb}
        <h1 class="l-title">${esc(p.name)}</h1>
        <div class="card"><div class="k-core">${lk(p.core)}</div>
        <p class="law">出处：${esc(p.law)}${p.page ? `　|　课件第 ${p.page} 页` : ''}</p></div>
        ${lawBlock ? `<section class="card sec"><div class="sec-h">条文原文</div>${lawBlock}</section>` : ''}
        <div class="notice">这个知识点还没有精讲内容（生活例子、案例和自测题）。每个板块先精讲了 1–2 个重点知识点，其余的以后补充。</div>
        <div class="row"><button class="btn" id="seenBtn">${status === 'grey' ? '看过了' : '回到面板'}</button>${nextBtn(pid)}</div></div>`;
      ctx = { pid };
      bindCommon();
      el.querySelector('#seenBtn').onclick = () => { if (status === 'grey') { Store.seen(pid); App.toast('已标记为"已看"'); } location.hash = href('panel'); };
      return;
    }

    const vlink = Course.videoLink(L.video);
    ctx = { pid, review, attemptsA: 0, attemptsB: 0, firstA: null, firstB: null, doneA: false, passedA: false, doneB: false, round: 0, retry: false };

    el.innerHTML = `<div class="page narrow">${crumb}
      <div class="l-head"><h1 class="l-title">${esc(p.name)}</h1>${C.verified ? '' : '<span class="draft">草稿 · 未经负责人核对</span>'}</div>
      ${review ? `<div class="review-banner"><b>复习</b>上次这里没过关。先看换个角度的讲法，再做自测。<p>${esc(L.reframe)}</p></div>` : ''}
      ${quickBar(quick)}
      <section class="card sec daily">
        <div class="sec-h"><span class="emoji" aria-hidden="true">☕</span>先想一个生活里的事${reportBtn('daily')}</div>
        <h3 class="c-title">${esc(L.daily.title)}</h3>
        <p class="d-text">${esc(L.daily.text)}</p>
      </section>
      <section class="card sec">
        <div class="sec-h"><span class="step">1</span>知识点${reportBtn('point')}</div>
        <div class="k-core">${esc(L.point.core)}</div>
        <ul class="k-list">${L.point.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
        <p class="law">法条出处：${esc(L.point.law)}</p>
        <div class="lawkeys">
          <div class="lk-h">法条重点<span class="sub">黄色是要记住的关键词</span></div>
          ${L.lawKeys.map(k => `<div class="lk"><div class="lk-law">${esc(k.law)}</div><p class="lk-text">${markLaw(k.text, k.marks)}</p>${k.memo ? `<p class="lk-memo"><b>好记</b>${esc(k.memo)}</p>` : ''}</div>`).join('')}
        </div>
        ${vlink ? `<a class="video" href="${esc(vlink.href)}" target="_blank" rel="noopener"><span class="v-ico">▶</span><span><b>${vlink.label}</b><small>${vlink.verified ? '已核对的视频' : `搜索：${esc(L.video.keyword)}`}</small></span><span class="v-go">↗</span></a>` : ''}
      </section>
      <div id="tests"${quick ? ' hidden' : ''}>
        <section class="card sec" id="secA">${caseCard(L.caseA, 2, '案例一')}
          <div class="k-link"><b>为什么这样判</b>${esc(L.caseA.link)}</div>
          <div class="quiz" id="quizA"></div>
        </section>
        <section class="card sec locked" id="secB">
          <div class="lock-tip">先完成案例一的简答题，再做这道综合题</div>
        </section>
      </div>
      <div id="quickEnd"${quick ? '' : ' hidden'}>${quickEnd()}</div>
    </div>`;
    bindCommon();
    bindQuick();
    if (!quick) renderA();
  }

  function quickBar(quick) {
    return `<div class="quickbar"><label class="switch"><input type="checkbox" id="quickT" ${quick ? 'checked' : ''}><i></i>只看知识点，不做自测</label><span class="sub">时间紧的时候打开；以后可以随时回来自测</span></div>`;
  }
  function quickEnd() {
    return `<div class="card sec skipped"><p>已跳过自测。这个知识点会显示为<b class="tag-seen">已看</b>，不算过关；有时间时关掉上面的开关就能自测。</p>
      <div class="row"><button class="btn" id="seenNext">看过了，下一个</button><a class="btn ghost" href="${href('panel')}">回到面板</a></div></div>`;
  }

  function bindQuick() {
    const t = el.querySelector('#quickT');
    t.onchange = () => {
      Store.setQuick(t.checked);
      el.querySelector('#tests').hidden = t.checked;
      el.querySelector('#quickEnd').hidden = !t.checked;
      if (!t.checked && !el.querySelector('#quizA').innerHTML) renderA();
    };
    el.querySelector('#quickEnd').addEventListener('click', e => {
      if (e.target.id !== 'seenNext') return;
      Store.seen(ctx.pid);
      const n = nextPid(ctx.pid);
      location.hash = n ? href('learn', n) : href('panel');
    });
  }

  let bound = false;
  function bindCommon() {
    el.querySelectorAll('[data-focus]').forEach(a => a.addEventListener('click', () => setTimeout(() => Panel.focusBoard(a.dataset.focus), 30)));
    if (!bound) { el.addEventListener('click', onReport); bound = true; }
    window.scrollTo(0, 0);
  }
  function onReport(e) {
    const btn = e.target.closest('[data-rep]');
    if (!btn) return;
    const sec = btn.closest('.sec');
    if (sec.querySelector('.rep-form')) return;
    const f = document.createElement('div');
    f.className = 'rep-form';
    f.innerHTML = `<textarea placeholder="哪里有问题？比如案号不对、法条条号错了、例子不贴切……"></textarea><div class="row"><button class="btn sm">提交</button><button class="btn ghost sm">取消</button></div>`;
    sec.appendChild(f);
    const [ok, no] = f.querySelectorAll('button');
    ok.onclick = () => { Store.report({ pid: ctx ? ctx.pid : null, section: btn.dataset.rep, text: f.querySelector('textarea').value }); f.remove(); App.toast('已记录，负责人会核对这段内容'); };
    no.onclick = () => f.remove();
  }
  // ---------- 案例一：简答题 ----------
  function renderA() {
    const L = C.lessons[ctx.pid], q = ctx.retry ? L.retry : L.caseA.quiz;
    const box = el.querySelector('#quizA');
    box.innerHTML = `<div class="q-h">简答题${ctx.retry ? '<span class="ctag">换个问法</span>' : ''}<span class="hint">只考本知识点 · 写出结论和理由</span><button class="skip" data-skip>跳过自测</button></div>
      <p class="q">${esc(q.q)}</p>
      <textarea id="ansA" rows="4" placeholder="用自己的话回答"></textarea>
      <div class="row"><button class="btn" id="subA">提交</button><span class="sub">原型用关键词判断，正式版由大模型按评分要点判断。</span></div>
      <div id="vA"></div>`;
    box.querySelector('#subA').onclick = () => submitA(q);
    box.querySelector('[data-skip]').onclick = skipTests;
  }

  function submitA(q) {
    const ans = el.querySelector('#ansA').value;
    if (!ans.trim()) { App.toast('先写下你的回答'); return; }
    const r = Judge.judge(q, ans);
    ctx.attemptsA++;
    if (ctx.firstA === null) ctx.firstA = r.passed;
    const v = el.querySelector('#vA');
    el.querySelector('#subA').disabled = true;
    el.querySelector('#ansA').readOnly = true;
    const lists = `<ul class="v-list">${r.hit.map(h => `<li class="ok">${esc(h)}</li>`).join('')}${r.missed.map(m => `<li class="no">${esc(m)}</li>`).join('')}</ul>`;
    const L = C.lessons[ctx.pid];
    if (r.passed) {
      ctx.doneA = true; ctx.passedA = true;
      v.innerHTML = `<div class="verdict pass"><b>答对了</b><p>${esc(r.feedback)}</p>${lists}<p class="sub">接着做下面的综合题，它会把这个知识点和前面学过的串起来。</p></div>`;
      renderB();
    } else if (!ctx.retry) {
      v.innerHTML = `<div class="verdict fail"><b>还差一点</b><p>${esc(r.feedback)}</p>${lists}
        <div class="explain"><b>换个角度想</b><p>${esc(L.reframe)}</p></div>
        <div class="row"><button class="btn" id="retryA">换个问法再答一次</button></div></div>`;
      v.querySelector('#retryA').onclick = () => { ctx.retry = true; renderA(); };
    } else {
      ctx.doneA = true;
      v.innerHTML = `<div class="verdict fail"><b>这道没答上来</b><p>${esc(r.feedback)}</p>${lists}
        <div class="explain"><b>参考要点</b><ul>${q.points.map(p => `<li>${esc(p.text)}</li>`).join('')}</ul></div>
        <p class="sub">这个知识点会标红，加入"下次先复习"。先做完下面的综合题。</p></div>`;
      renderB();
    }
    v.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  // ---------- 案例二：选择题 ----------
  // 不提示单选/多选；答错后每个选项换一种说法（意思不变），选项顺序也打乱，直到答对。
  function shuffled(n, seed) {
    const a = [...Array(n).keys()];
    let x = seed * 9301 + 49297;
    for (let i = n - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor((x / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function renderB() {
    const L = C.lessons[ctx.pid], cb = L.caseB, ch = cb.choice;
    const sec = el.querySelector('#secB');
    sec.classList.remove('locked');
    const inv = (cb.involves || []).filter(x => x !== ctx.pid).map(x => C._idx.byId(x)).filter(Boolean);
    const order = ctx.round === 0 ? [...Array(ch.options.length).keys()] : shuffled(ch.options.length, ctx.round + ctx.pid.length);
    sec.innerHTML = `${caseCard(cb, 3, '案例二 · 综合')}
      ${inv.length ? `<p class="involves">这道题还会用到：${inv.map(p => `<a class="chip" href="${href('learn', p.id)}">${esc(p.name)}</a>`).join('')}</p>` : ''}
      <div class="quiz">
        <div class="q-h">选择题${ctx.round ? `<span class="ctag">第 ${ctx.round + 1} 次 · 换了说法</span>` : ''}<span class="hint">不提示有几个正确选项，自己判断</span></div>
        <p class="q">${esc(ch.q)}</p>
        <div class="opts" id="opts">${order.map((oi, i) => {
          const o = ch.options[oi];
          return `<label class="opt"><input type="checkbox" value="${oi}"><span class="o-k">${String.fromCharCode(65 + i)}</span><span class="o-t">${esc(o.variants[ctx.round % o.variants.length])}</span></label>`;
        }).join('')}</div>
        <div class="row"><button class="btn" id="subB">提交</button></div>
        <div id="vB"></div>
      </div>`;
    sec.querySelector('#subB').onclick = () => submitB(order);
    if (ctx.round === 0) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function submitB(order) {
    const L = C.lessons[ctx.pid], ch = L.caseB.choice;
    const picked = [...el.querySelectorAll('#opts input:checked')].map(i => +i.value);
    if (!picked.length) { App.toast('至少选一个'); return; }
    const right = ch.options.map((o, i) => (o.correct ? i : -1)).filter(i => i >= 0);
    const ok = picked.length === right.length && picked.every(i => right.includes(i));
    ctx.attemptsB++;
    if (ctx.firstB === null) ctx.firstB = ok;
    const v = el.querySelector('#vB');
    if (ok) {
      ctx.doneB = true;
      el.querySelectorAll('#opts input').forEach(i => { i.disabled = true; });
      el.querySelectorAll('#opts .opt').forEach((lab, i) => lab.classList.add(ch.options[order[i]].correct ? 'right' : 'wrong'));
      el.querySelector('#subB').disabled = true;
      v.innerHTML = `<div class="verdict pass"><b>${ctx.round ? `答对了（第 ${ctx.round + 1} 次）` : '一次答对'}</b><p>${esc(ch.explain)}</p></div>`;
      finish();
    } else {
      // 只告诉对错，不说哪个错：避免学生靠排除法蒙对
      const nRight = picked.filter(i => right.includes(i)).length;
      const hint = nRight === 0 ? '选的都不对。' : picked.length > right.length ? '有选多的。' : picked.length < right.length ? '还有漏选的。' : '有选错的。';
      v.innerHTML = `<div class="verdict fail"><b>还没答对</b><p>${hint}选项会换一种说法（意思不变），再判断一次。</p><div class="row"><button class="btn" id="againB">换个说法再答</button></div></div>`;
      v.querySelector('#againB').onclick = () => { ctx.round++; renderB(); };
    }
  }

  function finish() {
    const aOk = ctx.passedA;
    const firstTry = ctx.firstA === true && ctx.firstB === true;
    const status = Store.finish(ctx.pid, { attempts: ctx.attemptsA + ctx.attemptsB, firstTry, passed: aOk, review: ctx.review });
    const msg = status === 'lit'
      ? '两道题都一次答对，<b>已点亮</b>。'
      : !aOk ? '简答题没答上来，<b>已标红</b>，下次先复习。' : '答对了，但不是一次就对，<b>先标红</b>。复习时答对就会点亮。';
    const box = document.createElement('div');
    box.className = 'card sec finish ' + status;
    box.innerHTML = `<p>${msg}</p>${doneRow()}`;
    el.querySelector('#secB').after(box);
  }

  function skipTests() {
    Store.seen(ctx.pid);
    el.querySelector('#tests').hidden = true;
    const q = el.querySelector('#quickEnd');
    q.hidden = false;
    App.toast('已跳过自测，标记为"已看"');
  }
  // ---------- 导航 ----------
  function nextPid(pid) {
    const order = C._idx.order;
    const i = order.findIndex(x => x.id === pid);
    const rest = order.slice(i + 1).concat(order.slice(0, i));
    const n = rest.find(x => C.lessons[x.id] && Store.status(x.id) !== 'lit');
    return n && n.id;
  }
  function nextBtn(pid) {
    const n = nextPid(pid);
    return n ? `<a class="btn ghost" href="${href('learn', n)}">下一个：${esc(C._idx.byId(n).name)}</a>` : '';
  }
  function boardDone(pid) {
    const b = C._idx.boardOf[pid];
    const pts = b.points.filter(p => C.lessons[p.id]);
    return pts.length && pts.every(p => Store.status(p.id) !== 'grey');
  }
  function doneRow() {
    const b = C._idx.boardOf[ctx.pid];
    const bd = boardDone(ctx.pid) ? `<a class="btn" href="${href('summary', b.id)}">"${esc(b.name)}"学完了，看小结</a>` : '';
    return `<div class="row">${bd}<a class="btn ${bd ? 'ghost' : ''}" href="${href('panel')}">回到面板</a>${nextBtn(ctx.pid)}</div>`;
  }

  return { open };
})();
