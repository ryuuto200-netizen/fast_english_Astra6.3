import test from 'node:test';
import assert from 'node:assert/strict';
import { course, linkSynonyms } from '../js/course.js';
import { analyze, day, fresh, parseBook, prepare, restore, question, folded, clashes } from '../js/engine.js';
import { dailyPlan, dailyItems, buildPractice, scoped, savedState, practicePlan } from '../js/study.js';
import { related, prepareLinks, cloze } from '../js/relations.js';
import { mergeRecords } from '../js/extras.js';

const book = prepare(parseBook(course));
linkSynonyms(book);
prepareLinks(book, true);
const setup = () => {
  const data = fresh();
  data.settings.units = [70, 71, 72, 73, 74];
  return { book, data, stats: analyze([]) };
};
const correct = (id) => ({ id, time: Date.now(), ms: 4000, outcome: 'correct', timed: true });

test('three 20-question runs with no mistakes cover 60 unique questions in either adaptive strategy', () => {
  for (const strategy of ['weak', 'exam']) {
    const o = setup();
    o.data.settings.strategy = strategy;
    for (let i = 0; i < 3; i++) {
      const q = buildPractice(o);
      o.data.attempts.push(...q.questions.map((x) => correct(x.id)));
      o.stats = analyze(o.data.attempts);
    }
    assert.equal(o.stats.records.size, 60);
  }
});
test('exam plan separates new material from mastery, credits today and adds overdue reviews', () => {
  const o = setup();
  o.data.examDate = new Date((day() + 7) * 86400000).toISOString().slice(0, 10);
  const pool = scoped(o, 'all');
  assert.equal(dailyPlan(o).target, 10);
  o.data.attempts = pool.slice(0, 60).map((x) => ({ ...correct(x.id), time: Date.now() - 86400000 }));
  o.stats = analyze(o.data.attempts);
  assert.equal(dailyPlan(o).quota, 2);
  assert.equal(dailyPlan(o).due, 60);
  assert.equal(dailyItems(o).length, 62);
  o.data.attempts.push(...dailyItems(o).map((x) => correct(x.id)));
  o.stats = analyze(o.data.attempts);
  assert.equal(dailyPlan(o).target, 0);
  assert.equal(dailyPlan(o).unseen, 8);
});
test('uncertain correct answers count for the score, stay due and survive merge and restore', () => {
  const o = setup(),
    a = { ...correct('i875'), unsure: true, selected: 'i875' };
  const copy = { ...o.data, notes: { i875: 'memo' }, attempts: [a], favorites: ['i875'] };
  const data = { ...restore(copy, book), ...savedState(copy, book) };
  const merged = mergeRecords(mergeRecords(o.data, data), data);
  assert.deepEqual(merged.attempts, [a]);
  assert.deepEqual(merged.notes, copy.notes);
  o.stats = analyze(merged.attempts);
  assert.equal(o.stats.tally.correct, 1);
  assert.equal(scoped(o, 'notebook').length, 1);
  assert.equal(scoped(o, 'due').length, 1);
  o.stats = analyze([a, correct(a.id)]);
  assert.equal(scoped(o, 'notebook').length, 1);
  assert.equal(scoped(o, 'due').length, 0);
});
test('same meaning and spelling links are distinct, always resolve, and include both directions of key pairs', () => {
  for (const [a, b, type] of [
    ['i2', 'i137', 'same'],
    ['i177', 'i414', 'same'],
    ['i177', 'i556', 'similar'],
    ['i369', 'i373', 'similar'],
    ['i242', 'i490', 'similar'],
    ['i152', 'i843', 'similar'],
    ['i14', 'i579', 'same'],
  ]) {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      assert.ok(
        related(book, x)[type].some((r) => r.item.id === y && r.note),
        x,
      );
  }
  assert.ok(!related(book, 'i123').same.some((x) => x.item.id === 'i675'));
  assert.ok(!related(book, 'i125').same.some((x) => x.item.id === 'i794'));
  for (const x of book.items) {
    const { same, similar } = related(book, x.id);
    const ids = [...same, ...similar].map((y) => y.item.id);
    assert.equal(ids.length, new Set(ids).size);
    assert.ok(ids.every((id) => book.byId.has(id) && id !== x.id));
  }
});
test('all reverse and eligible cloze prompts have one exact solution and four different choices', () => {
  for (const x of book.items) {
    for (const format of ['cloze', 'reverse']) {
      if (format === 'cloze' && !cloze(x)) continue;
      const q = question(book, x.id, format);
      assert.equal(new Set(q.choices.map((c) => folded(c.text))).size, 4, x.id);
      const answers = q.choices.filter((c) => c.id === x.id);
      assert.equal(answers.length, 1);
      const text = answers[0].text;
      if (format === 'cloze') assert.equal(q.prompt.replace('_____', text), x.english);
      else assert.equal(text, x.english);
    }
  }
});
test('contrast option excludes equivalent meanings and prioritizes near spellings', () => {
  const o = setup();
  o.data.settings.format = 'contrast';
  assert.ok(practicePlan(o).available.every((x) => related(book, x.id).similar.length));
  for (let i = 0; i < 100; i++) {
    const q = question(book, 'i177', 'contrast');
    assert.ok(q.choices.some((c) => c.id === 'i556'));
    assert.ok(q.choices.some((c) => c.id === 'i242'));
    assert.ok(
      q.choices.filter((c) => c.id !== q.id).every((c) => !clashes(book.rows.get(q.id), book.rows.get(c.id))),
    );
  }
});
