import { parseBook, prepare, restore, fingerprint, defaults, clamp, modes, types } from './engine.js';

function open(name, legacy = false) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name);
    req.onupgradeneeded = () => {
      if (legacy)
        req.transaction.abort(); // Never create or upgrade the old app's database.
      else req.result.createObjectStore('shelf');
    };
    req.onsuccess = () => resolve(req.result);
    req.onblocked = req.onerror = () =>
      legacy ? resolve(null) : reject(Error('端末の保存領域を開けません。'));
  });
}
function get(db, key, store = 'shelf') {
  return new Promise((resolve, reject) => {
    const r = db.transaction(store, 'readonly').objectStore(store).get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
const sessionOnly = new Map();
let db;
export const read = (key) => (db ? get(db, key) : Promise.resolve(sessionOnly.get(key)));
export function write(values) {
  if (!db) {
    for (const [key, value] of Object.entries(values)) sessionOnly.set(key, structuredClone(value));
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction('shelf', 'readwrite');
    for (const [key, value] of Object.entries(values)) tx.objectStore('shelf').put(value, key);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(Error('保存できません。空き容量を確認して、記録をバックアップしてください。'));
  });
}

async function previous() {
  if (indexedDB.databases && !(await indexedDB.databases()).some((d) => d.name === 'fast-english-study'))
    return;
  const old = await open('fast-english-study', true);
  if (!old) return;
  try {
    const entry = await get(old, 'book', 'records');
    if (!entry) return;
    const book = parseBook(entry.book);
    const id = await fingerprint(book);
    if (entry.id !== id) return;
    const state = await get(old, 'study:' + id, 'records');
    const name = typeof entry.name === 'string' ? entry.name : 'マイ教材';
    const changes = { ['book:' + id]: book, catalog: [{ id, name }], active: id };
    if (state) {
      const index = prepare(book);
      const data = restore(state, index);
      const s = state.settings;
      const config = defaults();
      if (s && Object.hasOwn(types, s.type) && Object.hasOwn(modes, s.mode) && Array.isArray(s.units))
        Object.assign(config, {
          type: s.type,
          mode: s.mode,
          count: clamp(s.count),
          units: s.units.filter((u) => book.units.some((x) => x.unit === u)),
        });
      const q = state.quiz;
      let quiz = null;
      if (
        q &&
        !q.finished &&
        q.questions?.[q.index] &&
        Array.isArray(q.responses) &&
        q.questions.every(
          (row) =>
            index.byId.has(row.id) &&
            row.choices?.length === 4 &&
            row.choices.some((c) => c.id === row.id && c.text === index.byId.get(row.id).japanese),
        )
      ) {
        quiz = {
          ...q,
          style: 'quiz',
          totalElapsed: q.totalElapsed || q.responses.reduce((sum, a) => sum + a.ms, 0),
        };
      }
      changes['study:' + id] = { ...data, settings: config, quiz };
    }
    return changes;
  } finally {
    old.close();
  }
}
export async function init() {
  try {
    db = await open('astra-english-v1');
  } catch {
    return '端末に保存できないため、今回のみの利用です。';
  }
  db.onversionchange = () => db.close();
  if (await read('initialized')) return '';
  let copy;
  try {
    copy = await previous();
  } catch {
    return '旧版を読み込めませんでした。教材は手動でも追加できます。';
  }
  await write({ initialized: true, ...copy });
  return copy ? '以前の教材と学習記録を引き継ぎました。' : '';
}
