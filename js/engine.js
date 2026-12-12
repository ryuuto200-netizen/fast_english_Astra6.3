import { related, cloze } from './relations.js';
export const types = { all: 'すべて', idiom: '英熟語', grammar: '英文法' };
export const modes = {
  all: 'すべて',
  due: '今日の復習',
  review: '要復習',
  favorite: 'お気に入り',
  notebook: '苦手単語帳',
  new: '未学習',
  unmastered: '未習得',
  mastered: '習得済み',
};
export const labels = { new: '未学習', review: '要復習', learning: '学習中', mastered: '習得済み' };
export const defaults = () => ({ count: 20, units: [], type: 'all', mode: 'all' });
export const fresh = () => ({ settings: defaults(), attempts: [], favorites: [], sessions: [], quiz: null });
export const clamp = (v) => Math.max(1, Math.min(100, Math.round(Number(v)) || 1));
export const folded = (s) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{Z}\p{P}\p{S}\s]+/gu, '');
export const flagged = (item) => /見切れ\]|判読不能|要確認\]/.test(item.japanese + item.english);
export function parseBook(raw) {
  if (!Array.isArray(raw?.units) || !Array.isArray(raw?.items) || !raw.items.length)
    throw Error('教材の units と items が見つかりません。教材JSONを選んでください。');
  const seen = new Set(),
    ids = new Set();
  const units = raw.units.map((u) => {
    if (!Number.isSafeInteger(u?.unit) || u.unit < 1 || seen.has(u.unit) || typeof u.title !== 'string')
      throw Error('Unitの番号やタイトルを確認してください。');
    seen.add(u.unit);
    return { unit: u.unit, title: u.title };
  });
  const items = raw.items.map((x, i) => {
    if (
      !x ||
      !['idiom', 'grammar'].includes(x.type) ||
      ids.has(x.id) ||
      !seen.has(x.unit) ||
      !Number.isSafeInteger(x.number) ||
      x.number <= 0 ||
      !['id', 'english', 'japanese'].every((k) => typeof x[k] === 'string' && x[k].trim())
    )
      throw Error(`${i + 1}問目の項目に不足か重複があります。`);
    ids.add(x.id);
    return Object.fromEntries(
      [
        'id',
        'unit',
        'type',
        'number',
        'english',
        'japanese',
        'tag',
        'example_en',
        'example_ja',
        'note',
        'reference',
      ].map((k) => [k, ['unit', 'number'].includes(k) || typeof x[k] === 'string' ? x[k] : '']),
    );
  });
  if (new Set(items.map((x) => folded(x.japanese))).size < 4) throw Error('4種類以上の訳が必要です。');
  return { items, units };
}

export async function fingerprint({ items }) {
  // Same identity as Fast English, independent of source order or file name.
  const keys = items.map((x) => [x.id, x.english, x.japanese]).sort(([a], [b]) => a.localeCompare(b));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(keys)));
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('');
}

export function shuffle(source, random = Math.random) {
  const a = [...source];
  for (let n = a.length; n > 1; n--) {
    const j = Math.floor(random() * n);
    [a[j], a[n - 1]] = [a[n - 1], a[j]];
  }
  return a;
}

const collocations = [
  /^(?:comeintocontactwith|getintouchwith|getincontactwith|keepintouchwith|keepincontactwith)/,
  /^(?:carryon|goon|keepon|continue)(?:doing|ing)?$/,
  /^(?:hangonto|holdonto|clingto|stickto)$/,
  /^(?:mistakeaforb|takeaforb)$/,
  /^(?:fromtimetotime|attimes|nowandthen|sometimes|onceinawhile|everyonceinawhile|occasionally)$/,
  /^(?:owingto|dueto|becauseof|onaccountof|asaresultof)$/,
  /^(?:must|haveto|needto|beobligedto|hasto)(?:do)?$/,
  /^(?:putoff|postpone|delay)$/,
  /^(?:takecareof|lookafter|carefor)$/,
  /^(?:aslongas|solongas|providedthat|onconditionthat)$/,
];
function describe(item) {
  const ja = item.japanese,
    en = folded(item.english);
  const plain = ja.replace(/（[^）]*）|\([^)]*\)|【[^】]*】/g, '');
  const glossary = plain
    .split(/[；;／/、，,]/)
    .map(folded)
    .filter(Boolean);
  const aliases = new Set([en]);
  for (const m of item.note.matchAll(/[≒≈＝=]\s*([^／/\n]+)/g)) {
    const a = m[1].replace(/〔[^〕]*〕/g, '').split(/[\u3040-\u9fff]/)[0];
    if (folded(a).length > 2) aliases.add(folded(a));
  }
  const shape = /A.*B/.test(ja)
    ? 'pair'
    : /^[～〜…]を/.test(plain)
      ? 'object'
      : /^[～〜…]に/.test(plain)
        ? 'indirect'
        : /[うくぐすむるつぶぬ]$/.test(plain)
          ? 'verb'
          : /[いな]$/.test(plain)
            ? 'adj'
            : /[～〜…]/.test(plain)
              ? 'clause'
              : 'other';
  return {
    item,
    aliases,
    en,
    exclude: new Set(),
    glossary,
    shape,
    group: collocations.findIndex((re) => re.test(en)),
    full: folded(ja),
    size: ja.length,
    head: item.english.toLowerCase().split(' ')[0],
    doubtful: flagged(item),
  };
}
export function clashes(a, b) {
  if (a.exclude.has(b.item.id) || a.full === b.full || (a.group >= 0 && a.group === b.group)) return true;
  for (const alias of a.aliases) if (b.aliases.has(alias)) return true;
  for (const x of a.glossary)
    for (const y of b.glossary) {
      if (x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x)))) return true;
    }
  return false;
}

export function prepare(book) {
  const rows = book.items.map(describe);
  return {
    ...book,
    byId: new Map(book.items.map((x) => [x.id, x])),
    rows: new Map(rows.map((x) => [x.item.id, x])),
  };
}

// Matching uses normalized copies only. Every displayed translation comes directly from its item.
export function choices(book, id, rng = Math.random, style = 'quiz', record) {
  const links = related(book, id);
  const near = new Set(links.similar.map((x) => x.item.id));
  const annotated = new Set(links.similar.filter((x) => x.note).map((x) => x.item.id));
  const same = new Set(links.same.map((x) => x.item.id));
  const lastMistake = record?.history.findLast((a) => a.outcome === 'wrong' && a.selected)?.selected;
  const reverse = style === 'reverse';
  const correct = book.rows.get(id);
  const pool = [];
  for (const r of book.rows.values()) {
    if (r === correct || same.has(r.item.id) || r.doubtful || clashes(correct, r)) continue;
    const score =
      (r.shape === correct.shape ? 4 : 0) +
      (r.item.type === correct.item.type ? 3 : 0) +
      (r.head === correct.head ? 1.5 : 0) +
      (near.has(r.item.id) ? (style === 'contrast' ? 15 : 3) : 0) +
      (style === 'contrast' && annotated.has(r.item.id) ? 26 : 0) +
      (lastMistake === r.item.id ? 6 : 0) +
      (r.glossary.length === correct.glossary.length ? 1.25 : 0) -
      Math.min(5, Math.abs(Math.log((correct.size + 2) / (r.size + 2))) * 5) +
      rng() * 4;
    pool.push({ r, score });
  }
  pool.sort((a, b) => b.score - a.score);
  const selected = [correct];
  for (const { r } of pool) {
    if (!selected.some((other) => clashes(r, other))) selected.push(r);
    if (selected.length === 4) break;
  }
  let fallback = 0;
  // Small custom books can contain only synonyms.
  for (const japanese of [
    '待ち合わせの時刻を決める',
    '発表の順番を入れ替える',
    '〜から返事を受け取る',
    '資料を配り終える',
    '〜の位置を確認する',
    '席を譲る',
    '〜の変更を伝える',
  ]) {
    if (selected.length === 4) break;
    const english = [
      'arrange a meeting',
      'change the order',
      'hear back from',
      'finish handing out',
      'locate the venue',
      'offer a seat',
      'announce a change',
    ][fallback++];
    const f = describe({ id: '', english, japanese, note: '' });
    if (!selected.some((other) => other.full === f.full)) selected.push(f);
  }
  return shuffle(
    selected.map(({ item }) => ({ id: item.id, text: reverse ? item.english : item.japanese })),
    rng,
  );
}

export function day(time = Date.now()) {
  const d = new Date(time);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}
export function analyze(attempts) {
  const records = new Map(),
    days = new Map();
  for (const a of attempts) {
    const d = day(a.time),
      ok = a.outcome === 'correct';
    const tally = days.get(d) || { n: 0, correct: 0, ms: 0 };
    tally.n++;
    tally.ms += a.ms;
    if (ok) tally.correct++;
    days.set(d, tally);
    const r = records.get(a.id) || { history: [], correct: 0, streak: 0, days: 0 };
    r.history.push(a);
    if (ok) r.correct++;
    if (!ok || a.unsure) r.weak = true;
    if (ok && !a.unsure) {
      if (!r.streak || d !== r.lastDay) r.days++;
      r.streak++;
    } else {
      r.days = 0;
      r.streak = 0;
    }
    r.status = !ok || a.unsure ? 'review' : r.days >= 2 && r.streak >= 3 ? 'mastered' : 'learning';
    if (r.status === 'mastered') r.weak = false;
    r.lastDay = d;
    let interval = [0, 1, 3, 7, 14, 30][Math.min(5, r.days)];
    if (ok && !a.unsure && a.timed) {
      if (a.ms >= 8000 || r.history.at(-2)?.outcome === 'wrong' || r.history.at(-2)?.outcome === 'skip')
        interval = 1;
      else if (a.ms <= 3000 && r.history.length === 1) interval = 3;
    }
    r.due = d + interval;
    records.set(a.id, r);
  }
  const today = day();
  let streak = 0,
    cursor = days.has(today) ? today : today - 1;
  while (days.has(cursor--)) streak++;
  return { records, days, streak, today, tally: days.get(today) || { n: 0, correct: 0 } };
}
export function filter(book, settings, stats, favorites) {
  const units = new Set(settings.units),
    stars = new Set(favorites);
  return book.items.filter((item) => {
    if ((settings.type !== 'all' && item.type !== settings.type) || (units.size && !units.has(item.unit)))
      return false;
    const r = stats.records.get(item.id),
      state = r?.status || 'new';
    switch (settings.mode) {
      case 'all':
        return true;
      case 'favorite':
        return stars.has(item.id);
      case 'notebook':
        return !!r?.weak;
      case 'due':
        return !!r && r.due <= stats.today;
      case 'unmastered':
        return state !== 'mastered';
      default:
        return state === settings.mode;
    }
  });
}
export function question(book, id, style, record) {
  const item = book.byId.get(id);
  if (style === 'cloze') {
    const blank = cloze(item);
    if (blank) {
      const seen = new Set([
        blank.answer.toLowerCase(),
        ...(item.english.toLowerCase().match(/[a-z]+/g) || []),
      ]);
      const picks = [{ id, text: blank.answer }];
      const candidates = choices(book, id, Math.random, 'contrast', record)
        .filter((c) => c.id !== id && book.byId.has(c.id))
        .map((c) => cloze(book.byId.get(c.id)))
        .filter((x) => x && x.particle === blank.particle)
        .map((x) => x.answer);
      candidates.push(
        ...shuffle(
          blank.particle
            ? ['of', 'by', 'after', 'to', 'from', 'in', 'out', 'up', 'off', 'with', 'over', 'on']
            : ['keep', 'take', 'get', 'give', 'bring', 'make', 'come', 'seem'],
        ),
      );
      for (const token of candidates) {
        const t = token.toLowerCase();
        if (seen.has(t)) continue;
        if (/^(?:on|upon)$/.test(t) && /^(?:on|upon)$/i.test(blank.answer)) continue;
        const alternate = folded(blank.prompt.replace('_____', t));
        if ([...book.rows.values()].some((r) => r.en === alternate && clashes(book.rows.get(id), r)))
          continue;
        seen.add(t);
        picks.push({ id: '', text: /^[A-Z]/.test(blank.answer) ? t[0].toUpperCase() + t.slice(1) : t });
        if (picks.length === 4) break;
      }
      if (picks.length === 4) return { id, prompt: blank.prompt, choices: shuffle(picks) };
    }
  }
  return { id, choices: style === 'card' ? [] : choices(book, id, Math.random, style, record) };
}
export function makeSession(book, pool, count, style = 'quiz', records) {
  const questions = shuffle(pool)
    .slice(0, clamp(count))
    .map(({ id }) => question(book, id, style, records?.get(id)));
  if (!questions.length) throw Error('出題できる問題がありません。範囲を変更してください。');
  return {
    questions,
    style,
    index: 0,
    responses: [],
    finished: false,
    totalElapsed: 0,
    elapsed: 0,
    flipped: false,
  };
}

export function restore(raw, book) {
  if (!['attempts', 'favorites', 'sessions'].every((k) => Array.isArray(raw?.[k])))
    throw Error('記録の形式が違います。');
  const valid = (a) =>
    a && Number.isFinite(a.time) && a.time >= 0 && a.time < 8.64e15 && Number.isFinite(a.ms) && a.ms >= 0;
  if (
    raw.attempts.some(
      (a) =>
        !valid(a) || !book.byId.has(a.id) || !['correct', 'wrong', 'skip', 'timeout'].includes(a.outcome),
    ) ||
    raw.favorites.some((id) => !book.byId.has(id)) ||
    raw.sessions.some(
      (s) =>
        !valid(s) ||
        !Number.isSafeInteger(s.total) ||
        s.total < 1 ||
        !Number.isSafeInteger(s.correct) ||
        s.correct < 0 ||
        s.correct > s.total,
    )
  )
    throw Error('記録に読み取れない項目があります。');
  return {
    attempts: raw.attempts
      .map(({ id, time, ms, outcome, timed, unsure, selected }) => ({
        ...(unsure === true ? { unsure } : {}),
        ...(book.byId.has(selected) ? { selected } : {}),
        id,
        time,
        ms,
        outcome,
        ...(timed === true ? { timed } : {}),
      }))
      .sort((a, b) => a.time - b.time),
    favorites: [...new Set(raw.favorites)],
    sessions: raw.sessions
      .map(({ time, total, correct, ms }) => ({ time, total, correct, ms }))
      .sort((a, b) => a.time - b.time),
  };
}
