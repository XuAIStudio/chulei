// 闯关判定（原型）：用关键词模拟 PRD 7.3 的 AI 判定，输出格式与 7.3 的 JSON 一致。
// 正式版：把题目、评分要点和学生回答发给后端，后端用 7.3 提示词调用大模型。
window.Judge = (function () {
  const norm = t => (t || '').replace(/\s+/g, '').replace(/[，。、；：！？,.;:!?“”"'（）()]/g, '');

  function hitPoint(ans, point) {
    return point.kw.every(group => group.some(k => ans.includes(norm(k))));
  }

  function judge(quiz, answer) {
    const ans = norm(answer);
    const hit = [], missed = [];
    quiz.points.forEach(p => (hitPoint(ans, p) ? hit : missed).push(p.text));
    const passed = ans.length >= 4 && missed.length === 0;
    let feedback;
    if (ans.length < 4) feedback = '回答太短了，试着把理由也写出来。';
    else if (passed) feedback = '要点都答到了，过关！';
    else if (hit.length) feedback = `答对了"${hit[0].slice(0, 20)}"这一层。还缺：${missed[0].slice(0, 30)}。`;
    else feedback = `方向还没对上。提示：想想"${missed[0].slice(0, 30)}"。`;
    return { passed, hit, missed, error: '', feedback: feedback.slice(0, 80) };
  }

  return { judge };
})();
