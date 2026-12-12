import test from 'node:test';
import assert from 'node:assert/strict';
import { course, correctedDigest, linkSynonyms } from '../js/course.js';
import {
  analyze,
  choices,
  clashes,
  defaults,
  filter,
  fingerprint,
  flagged,
  folded,
  parseBook,
  prepare,
} from '../js/engine.js';
import { makePicker, rangeLabel, spanText } from '../js/ranges.js';

const book = prepare(parseBook(course));
linkSynonyms(book);
const practice = (units) => filter(book, { ...defaults(), units }, analyze([]), []);

test('the included edition matches the imported book and contains all 74 non-empty Units', async () => {
  assert.equal(await fingerprint(book), correctedDigest);
  assert.equal(book.items.length, 1084);
  assert.equal(book.items.filter((x) => x.type === 'idiom').length, 875);
  assert.equal(book.items.filter((x) => x.type === 'grammar').length, 209);
  assert.equal(book.items.filter(flagged).length, 0);
  const ids = Array.from({ length: 74 }, (_, j) => j + 1);
  assert.deepEqual(
    book.units.map((u) => u.unit),
    ids,
  );
  for (const n of ids) assert.ok(practice([n]).length > 0);
  assert.equal(practice([74]).length, 14);
});

test('every question has its original translation, without duplicate or conflicting choices', () => {
  let seed = 17;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (const x of book.items) {
    const options = choices(book, x.id, random);
    assert.equal(options.length, 4);
    assert.equal(new Set(options.map((c) => folded(c.text))).size, 4, x.id);
    assert.deepEqual(
      options.filter((c) => c.id === x.id),
      [{ id: x.id, text: x.japanese }],
    );
    for (const c of options) {
      const row = book.rows.get(c.id);
      if (x.id !== c.id) assert.ok(!flagged(row.item));
      for (const other of options) if (c !== other) assert.ok(!clashes(row, book.rows.get(other.id)), x.id);
    }
  }
});

test('selection is a draft, includes both range endpoints and supports extra individual Units', () => {
  const original = [1];
  const p = makePicker(book.units, original);
  p.toggle(74, true);
  assert.equal(p.first, 74);
  p.toggle(70, true);
  assert.deepEqual(p.value(), [70, 71, 72, 73, 74]);
  assert.equal(practice(p.value()).length, 70);
  assert.equal(rangeLabel(p.value(), book.units), 'Unit 70〜74');
  p.toggle(72);
  p.toggle(8);
  assert.deepEqual(p.value(), [8, 70, 71, 73, 74]);
  assert.equal(spanText(p.value()), '8、70〜71、73〜74');
  assert.deepEqual(original, [1]);
  p.toggle(1, true);
  p.cancelRange();
  assert.equal(p.first, null);
  p.reset();
  assert.equal(practice(p.value()).length, 1084);
  assert.equal(rangeLabel(p.value(), book.units), 'Unit 1〜74');
});

test('custom nonconsecutive numbers never introduce empty Unit IDs', () => {
  const p = makePicker(
    [2, 6, 9, 15].map((unit) => ({ unit })),
    [1, 2],
  );
  assert.deepEqual(p.value(), [2]);
  p.toggle(6, true);
  p.toggle(15, true);
  assert.deepEqual(p.value(), [6, 9, 15]);
  p.toggle(2);
  assert.deepEqual(p.value(), []);
  p.toggle(9);
  assert.deepEqual(p.value(), [9]);
});
