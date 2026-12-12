import test from 'node:test';
import assert from 'node:assert/strict';
import { course, linkSynonyms } from '../js/course.js';
import { analyze, day, fresh, parseBook, prepare } from '../js/engine.js';
import {
  buildPractice,
  trackAnswer,
  practicePlan,
  scoped,
  initialAnswers,
  savedState,
  dailyPlan,
} from '../js/study.js';

const book = prepare(parseBook(course));
linkSynonyms(book);
function setup() {
  const data = fresh();
  data.settings.units = [70, 71, 72, 73, 74];
  return { data, book, stats: analyze([]) };
}
test('a saved lap visits all 70 items once across sessions, switching ranges and restoring', () => {
  const o = setup();
  const seen = new Set();
  for (const n of [20, 20, 20, 10]) {
    const q = (o.data.quiz = buildPractice(o));
    assert.equal(q.questions.length, n);
    for (const { id } of q.questions) {
      assert(!seen.has(id));
      seen.add(id);
      trackAnswer(o.data, book, { id, outcome: 'correct' });
    }
    Object.assign(o.data, savedState(JSON.parse(JSON.stringify(o.data)), book));
    o.data.settings.units = [74];
    assert.equal(practicePlan(o).available.length, 14);
    o.data.settings.units = [70, 71, 72, 73, 74];
  }
  assert.equal(seen.size, 70);
  assert.equal(practicePlan(o).round, 2);
  assert.equal(practicePlan(o).available.length, 70);
});
test('weak drills give one extra try per miss and preserve the primary score', () => {
  for (const [outcome, gap] of [
    ['skip', 3],
    ['wrong', 5],
  ]) {
    const o = setup();
    o.data.settings.strategy = 'weak';
    const q = (o.data.quiz = buildPractice(o));
    const id = q.questions[0].id;
    assert.equal(trackAnswer(o.data, book, { id, outcome }), gap);
    q.index = gap + 1;
    assert.equal(q.questions[q.index].id, id);
    trackAnswer(o.data, book, { id, outcome });
    assert.equal(q.questions.length, 21);
    q.responses = q.questions.map((x) => ({ id: x.id, outcome }));
    assert.equal(initialAnswers(q).length, 20);
  }
});
test('prioritize mistakes over unknowns, limit reviews to the selected units, and adapt to recall speed', () => {
  const o = setup();
  o.data.settings.count = 1;
  const events = ['i1', 'i875', 'i874', 'i873'].map((id, i) => ({
    id,
    time: Date.now(),
    ms: i === 2 ? 2000 : 10000,
    timed: true,
    outcome: i < 2 ? 'wrong' : 'correct',
  }));
  o.stats = analyze(events);
  assert.deepEqual(
    scoped(o, 'due').map((x) => x.id),
    ['i875'],
  );
  for (const strategy of ['weak', 'exam']) {
    o.data.settings.strategy = strategy;
    assert.equal(buildPractice(o).questions[0].id, 'i875');
  }
  assert.equal(o.stats.records.get('i874').due - day(), 3);
  assert.equal(o.stats.records.get('i873').due - day(), 1);
  o.data.examDate = new Date((day() + 7) * 86400000).toISOString().slice(0, 10);
  assert.deepEqual(dailyPlan(o), {
    days: 7,
    seen: 3,
    mastered: 0,
    total: 70,
    unseen: 67,
    quota: 10,
    target: 8,
    due: 1,
    minutes: 2,
    estimated: true,
  });
});
