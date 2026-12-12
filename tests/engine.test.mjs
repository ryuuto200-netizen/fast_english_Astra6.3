import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { starter } from '../js/starter.js';
import {
  analyze,
  day,
  filter,
  prepare,
  defaults,
  restore,
  choices,
  folded,
  flagged,
  parseBook,
  fingerprint,
  makeSession,
  clashes,
} from '../js/engine.js';

const raw = process.env.BOOK ? JSON.parse(readFileSync(process.env.BOOK, 'utf8')) : starter;
const book = prepare(parseBook(raw));
test('each question has one exact answer and three distinct translations', () => {
  let seed = 77;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const x of raw.items) {
    const options = choices(book, x.id, random);
    assert.equal(options.length, 4);
    assert.equal(new Set(options.map((c) => folded(c.text))).size, 4, x.id);
    assert.deepEqual(
      options.filter((c) => c.id === x.id),
      [{ id: x.id, text: x.japanese }],
    );
    for (const c of options) {
      const r = book.rows.get(c.id);
      assert.ok(r, 'No fallback required for ' + x.id);
      if (c.id !== x.id) assert.ok(!flagged(r.item));
      for (const other of options) if (other !== c) assert.ok(!clashes(r, book.rows.get(other.id)));
    }
  }
});
test('range, count and shuffle are independent of the distractor pool', () => {
  const pool = filter(book, { ...defaults(), units: [book.units[0].unit], type: 'idiom' }, analyze([]), []);
  assert.ok(pool.every((x) => x.unit === book.units[0].unit && x.type === 'idiom'));
  const sample = makeSession(book, book.items, 150);
  assert.equal(sample.questions.length, 100);
  assert.equal(new Set(sample.questions.map((x) => x.id)).size, 100);
  assert.equal(makeSession(book, pool, 100).questions.length, Math.min(100, pool.length));
  assert.equal(makeSession(book, pool, 1).questions.length, 1);
  assert.throws(() => makeSession(book, [], 1));
});
test('review intervals count distinct local dates, with mistakes due immediately', () => {
  const id = book.items[0].id;
  const attempts = [];
  const add = (outcome, offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    attempts.push({ id, outcome, time: d.getTime(), ms: 700 });
    return analyze(attempts);
  };
  const due = (stats) => filter(book, { ...defaults(), mode: 'due' }, stats, []).length;
  assert.equal(due(add('wrong', -1)), 1);
  assert.equal(due(add('correct', -1)), 1);
  assert.equal(add('correct', -1).records.get(id).days, 1);
  const s = add('correct', 0);
  assert.equal(s.streak, 2);
  assert.equal(s.records.get(id).status, 'mastered');
  assert.equal(s.records.get(id).due, day() + 3);
  assert.equal(due(s), 0);
  assert.equal(due(add('skip', 0)), 1);
  assert.equal(filter(book, { ...defaults(), mode: 'favorite' }, s, [id])[0].id, id);
});
test('book keys are compatible with previous records and ignore file order', async () => {
  assert.equal(await fingerprint(book), await fingerprint({ items: [...book.items].reverse() }));
  const changed = structuredClone(raw);
  changed.items[0].japanese += '。';
  assert.notEqual(await fingerprint(book), await fingerprint(changed));
});
test('malformed books and backups cannot replace valid records', () => {
  assert.throws(() => parseBook({ ...raw, items: [...raw.items, raw.items[0]] }));
  assert.throws(() => restore({ attempts: [{}], favorites: [], sessions: [] }, book));
  const valid = {
    attempts: [{ id: book.items[0].id, time: 1, ms: 0, outcome: 'skip' }],
    sessions: [],
    favorites: [book.items[0].id],
  };
  assert.deepEqual(restore(valid, book), valid);
});
