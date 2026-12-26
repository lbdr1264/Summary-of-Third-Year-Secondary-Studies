// كل درس 50 سؤال فقط، بنفس نسب أنواع الأسئلة تقريبًا. لتغيير العدد عدّل LIMIT
(function () {
  const LIMIT = 50;
  (window.LESSONS_DATA || window.LESSONS).forEach((lesson) => {
    const groups = {};
    lesson.questions.forEach((q) => (groups[q.type] = groups[q.type] || []).push(q));
    const keep = new Set();
    const lists = Object.values(groups);
    for (let i = 0; keep.size < Math.min(LIMIT, lesson.questions.length); i++) {
      // ياخد من النوع اللي نسبته المختارة أقل
      const share = (l) => l.filter((q) => keep.has(q)).length / l.length;
      const next = lists.filter((l) => share(l) < 1).sort((a, b) => share(a) - share(b) || b.length - a.length)[0];
      keep.add(next.find((q) => !keep.has(q)));
    }
    lesson.questions = lesson.questions.filter((q) => keep.has(q));
  });
})();
