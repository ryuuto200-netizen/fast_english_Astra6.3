import { day, filter, makeSession, shuffle, choices, types, modes } from './engine.js';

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
  const pool = scoped(o, s.mode);
  const key = JSON.stringify([s.type, s.mode, [...s.units].sort((a, b) => a - b)]);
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
      if (strategy === 'weak') return difficulty(r);
      if (!r) return 2;
      return { review: 4, learning: 3, mastered: 0 }[r.status] + difficulty(r) / 10;
    };
    rows = shuffle(rows)
      .map((item) => ({ item, score: weight(item) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
      .map((row) => row.item);
  }
  const session = makeSession(o.book, rows, count);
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
  if (q.strategy !== 'weak' || q.questions[q.index].again || attempt.outcome === 'correct') return;
  const gap = attempt.outcome === 'skip' ? 3 : 5;
  const index = Math.min(q.questions.length, q.index + gap + 1);
  const id = attempt.id;
  q.questions.splice(index, 0, { id, again: true, choices: choices(book, id) });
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
  const remaining = scoped(o, 'unmastered').length;
  const days = day(new Date(examDate + 'T00:00:00')) - o.stats.today;
  return { remaining, days, target: Math.ceil(remaining / Math.max(days, 1)) };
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
    ...settings,
  };
}
