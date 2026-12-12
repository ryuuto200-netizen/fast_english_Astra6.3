import { day, filter, makeSession, shuffle, question, types, modes } from './engine.js';

import { cloze, related } from './relations.js';
export const formats = {
  quiz: ['通常練習', '英語から日本語を選ぶ', 'layers'],
  reverse: ['逆引き', '日本語から英語を選ぶ', 'arrow-down-up'],
  cloze: ['穴埋め', '訳を見て空欄を完成させる', 'pencil'],
  contrast: ['混同対策', '形の似た表現を優先して出題', 'list-filter'],
  mock: ['模擬テスト', '最後にまとめて採点', 'graduation-cap'],
};
export const strategies = {
  lap: ['一周モード', '範囲を一周するまで重複なし', 'refresh-cw'],
  weak: ['苦手克服', '苦手を優先し、間違いは再出題', 'target'],
  random: ['ランダム', '毎回シャッフルして出題', 'shuffle'],
  exam: ['テスト直前', '要復習・未習得の問題を優先', 'timer'],
};

export const scoped = (o, mode) => filter(o.book, { ...o.data.settings, mode }, o.stats, o.data.favorites);

export function difficulty(record) {
  if (!record) return 0;
  const recent = record.history.slice(-5);
  const mistakes = recent.filter((a) => a.outcome !== 'correct').length;
  const latency = recent.reduce((sum, a) => sum + Math.min(15000, a.ms), 0) / recent.length;
  return (record.status === 'review' ? 4 : 0) + (mistakes / recent.length) * 3 + latency / 15000;
}

export function practicePlan(o) {
  const { settings: s, laps = {} } = o.data;
  const strategy = s.strategy || 'lap';
  const style = s.format || 'quiz';
  let pool = scoped(o, s.mode);
  if (style === 'cloze') pool = pool.filter((x) => cloze(x, () => 0));
  if (style === 'contrast') pool = pool.filter((x) => related(o.book, x.id).similar.length);

  const key = JSON.stringify([
    s.type,
    s.mode,
    [...s.units].sort((a, b) => a - b),
    ...(style === 'quiz' ? [] : [style]),
  ]);
  if (strategy !== 'lap') return { strategy, pool, available: pool };
  const done = new Set(laps[key]?.ids);
  const rest = pool.filter((x) => !done.has(x.id));
  const reset = pool.length > 0 && !rest.length;
  const round = (laps[key]?.round || 1) + Number(reset);
  return { strategy, pool, key, round, available: reset ? pool : rest };
}

export function buildPractice(o) {
  const { strategy, key, round, available } = practicePlan(o);
  const { count } = o.data.settings;
  let rows = available;
  if (strategy === 'weak' || strategy === 'exam') {
    const weight = (x) => {
      const r = o.stats.records.get(x.id);
      if (!r) return 30;
      const age = Math.max(0, o.stats.today - r.lastDay);
      const extra = difficulty(r) * (strategy === 'weak' ? 1 : 0.4);
      if (r.status === 'review') return 60 + extra;
      if (r.due <= o.stats.today) return 40 + extra + Math.min(age, 10);
      return (r.status === 'mastered' ? 0 : 10) + Math.min(8, age) + extra;
    };
    rows = shuffle(rows)
      .map((item) => ({ item, score: weight(item) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
      .map((row) => row.item);
  }
  const session = makeSession(o.book, rows, count, o.data.settings.format, o.stats.records);
  session.strategy = strategy;
  if (key) session.lap = { key, round, endsRound: session.questions.length === available.length };
  return session;
}

export function trackAnswer(data, book, attempt) {
  const q = data.quiz;
  if (q.lap) {
    const { key, round } = q.lap;
    data.laps ??= {};
    if (data.laps[key]?.round !== round) data.laps[key] = { round, ids: [] };
    data.laps[key].ids.push(attempt.id);
  }
  // A single extra retrieval per missed item. Keep the first-pass score independent.
  if (
    q.style === 'mock' ||
    q.strategy !== 'weak' ||
    q.questions[q.index].again ||
    attempt.outcome === 'correct'
  )
    return;
  const gap = attempt.outcome === 'skip' ? 3 : 5;
  const index = Math.min(q.questions.length, q.index + gap + 1);
  const id = attempt.id;
  q.questions.splice(index, 0, { ...question(book, id, q.style, { history: [attempt] }), again: true });
  return index - q.index - 1;
}

export function initialAnswers(q) {
  return q.responses.filter((_, n) => !q.questions[n].again);
}
export function unitProgress(items, records) {
  const result = new Map();
  for (const x of items) {
    const u = result.get(x.unit) || { total: 0, seen: 0, correct: 0, tries: 0, mastered: 0, review: 0 };
    u.total++;
    const r = records.get(x.id);
    if (r) {
      u.seen++;
      u.tries += r.history.length;
      u.correct += r.correct;
      if (r.status === 'mastered') u.mastered++;
      if (r.status === 'review') u.review++;
    }
    u.state = !u.seen ? 'new' : u.review ? 'review' : u.mastered === u.total ? 'mastered' : 'learning';
    result.set(x.unit, u);
  }
  return result;
}
export function dailyPlan(o) {
  const { examDate } = o.data;
  if (!examDate) return null;
  const items = scoped(o, 'all');
  const days = day(new Date(examDate + 'T00:00:00')) - o.stats.today;
  const seen = items.filter((x) => o.stats.records.has(x.id)).length;
  const mastered = scoped(o, 'mastered').length;
  const unseen = items.length - seen;
  const records = o.stats.records;
  const due = scoped(o, 'due');
  const today = items.filter(
    (x) => records.has(x.id) && day(records.get(x.id).history[0].time) === o.stats.today,
  ).length;
  const quota = Math.ceil((unseen + today) / Math.max(1, days));
  const target = Math.max(0, quota - today) + due.length;
  const times = o.data.attempts
    .slice(-50)
    .filter((a) => a.ms >= 500 && a.outcome !== 'skip')
    .map((a) => Math.min(a.ms, 60000));
  const seconds = times.length >= 5 ? times.reduce((n, v) => n + v, 0) / times.length / 1000 : 8;
  return {
    days,
    seen,
    mastered,
    unseen,
    total: items.length,
    due: due.length,
    quota,
    target,
    minutes: Math.ceil((seconds * target) / 60),
    estimated: times.length < 5,
  };
}

export function dailyItems(o) {
  const plan = dailyPlan(o);
  if (!plan || plan.days < 0) return [];
  return [
    ...scoped(o, 'due').sort(
      (a, b) => difficulty(o.stats.records.get(b.id)) - difficulty(o.stats.records.get(a.id)),
    ),
    ...shuffle(scoped(o, 'new')).slice(0, plan.target - plan.due),
  ].slice(0, 100);
}

export function savedState(raw, book) {
  const unitIds = new Set(book.units.map((u) => u.unit));
  const valid = (units) => Array.isArray(units) && units.every((n) => unitIds.has(n));
  const presets = (Array.isArray(raw.presets) ? raw.presets : [])
    .filter((p) => p && typeof p.name === 'string' && valid(p.units))
    .map((p) => ({ name: p.name.slice(0, 32), units: [...new Set(p.units)] }));
  const examDate =
    /^\d{4}-\d{2}-\d{2}$/.test(raw.examDate) && Number.isFinite(Date.parse(raw.examDate)) ? raw.examDate : '';
  const laps = {};
  for (const [key, value] of Object.entries(raw.laps || {})) {
    if (
      !key.startsWith('[') ||
      !Array.isArray(value?.ids) ||
      !Number.isSafeInteger(value.round) ||
      value.round < 1
    )
      continue;
    laps[key] = { round: value.round, ids: [...new Set(value.ids.filter((id) => book.byId.has(id)))] };
  }
  const s = raw.settings;
  const settings =
    s &&
    Object.hasOwn(types, s.type) &&
    Object.hasOwn(modes, s.mode) &&
    valid(s.units) &&
    Number.isInteger(s.count) &&
    s.count >= 1 &&
    s.count <= 100
      ? {
          settings: {
            format: Object.hasOwn(formats, s.format) ? s.format : 'quiz',
            type: s.type,
            mode: s.mode,
            count: s.count,
            units: s.units,
            strategy: Object.hasOwn(strategies, s.strategy) ? s.strategy : 'lap',
          },
        }
      : {};
  return {
    ...(Array.isArray(raw.presets) ? { presets } : {}),
    ...('examDate' in raw ? { examDate } : {}),
    laps,
    ...(raw.notes && typeof raw.notes === 'object'
      ? {
          notes: Object.fromEntries(
            Object.entries(raw.notes)
              .filter(([id, note]) => book.byId.has(id) && typeof note === 'string')
              .map(([id, note]) => [id, note.slice(0, 1500)]),
          ),
        }
      : {}),
    ...settings,
  };
}
