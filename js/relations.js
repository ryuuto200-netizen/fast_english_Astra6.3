// A shared translation, a curated equivalent and a similar spelling are different signals.
const contrasts = [
  ['i1', 'i369', '予定より遅れたときは be late for、予定どおりなら on time です。'],
  ['i1', 'i373', '間に合わず遅れたときは be late for、間に合ったときは in time for です。'],
  ['i14', 'i579', 'どちらも連絡を取ること。get in contact with では接触する意味でも使います。'],
  ['i261', 'i579', 'get は連絡を取り始めること。keep は連絡を取り続けることです。'],
  ['i30', 'i339', 'どちらも法律や制度などが効力を持ち始めることを表します。'],
  ['i34', 'i757', 'どちらも活動への参加を表し、参加する行事や活動が in の後に続きます。'],
  [
    'i223',
    'i274',
    '人がある物事をよく知っているなら with。物事が人になじみ深いなら to の後ろにその人を置きます。',
  ],
  ['i420', 'i620', 'result from の後ろは原因、result in の後ろは結果です。'],
  ['i505', 'i519', 'for の後ろは有名な理由、to の後ろは知っている人です。'],
  ['i623', 'i381', '視線を上げる up は尊敬、下げる down は軽蔑を表します。'],
  ['i595', 'i704', 'in a word は一言で要約し、in other words は別の言い方に置き換えます。'],
  ['i677', 'i688', 'live on には生活費や生計の意味もあります。feed on は生き物が何を食べるかを表します。'],
  ['i414', 'i787', 'care for は世話をすること。care about は大切に思うことや気にかけることです。'],
  ['g164', 'g176', 'forget to do はこれからすることを忘れ、forget doing はすでにしたことを忘れます。'],
  ['g36', 'i784', 'no less than は数の多さに、no more than は少なさに注目する言い方です。'],
  ['i177', 'i556', 'look after は人の世話をすること。take after は、特に家族などに似ていることを表します。'],
  ['i177', 'i242', 'after なら世話をする、for なら探す。前置詞で動作が変わります。'],
  [
    'i242',
    'i490',
    'look for の後ろは探す対象。look forward to の後ろは楽しみにしていることを名詞や動名詞で置きます。',
  ],
  ['i369', 'i373', 'on time は予定時刻どおり。in time は何かに間に合うだけの余裕があることです。'],
  ['i152', 'i843', 'put on は服を身につけるときなどに、put off は予定を先に延ばすときなどに使います。'],
  ['i107', 'i843', 'call off なら予定を取りやめ、put off なら後日に延期します。'],
  ['i336', 'i458', 'give in は相手や圧力に屈すること。give up は取り組んでいることをやめることです。'],
  ['i381', 'i542', 'look up は情報を調べること。look up to の後ろには尊敬する相手がきます。'],
  ['i569', 'i791', 'go on doing は同じ動作を続け、go on to do は次の別の動作に移ります。'],
  ['i424', 'i430', 'スイッチを入れるのは on、切るのは off です。'],
  ['i177', 'i414', 'どちらも「世話をする」。care for には文脈により「好む」という意味もあります。'],
  ['i2', 'i137', 'どちらも「時々」。once in a while は頻度の低さを強調したいときにも使います。'],
];
const ignore = new Set(
  "one's a an be to of it as the in on for with do ing is by from at that or and not have one oneself".split(
    ' ',
  ),
);
const grams = (s) => new Set(Array.from({ length: Math.max(0, s.length - 2) }, (_, i) => s.slice(i, i + 3)));
const words = (s) => s.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) || [];
function describe(r) {
  const tokens = words(r.item.english);
  const key = tokens.join('');
  return {
    r,
    tokens,
    key,
    grams: grams(key),
    keyWords: new Set(tokens.filter((t) => !ignore.has(t) && t.length > 1)),
  };
}
export function prepareLinks(book, standard = false) {
  const links = new Map(),
    index = new Map(),
    pairs = new Map();
  for (const row of book.rows.values()) {
    const x = describe(row);
    links.set(row.item.id, x);
    const lookups = [
      ...Array.from(x.keyWords, (t) => 'w' + t),
      ...Array.from(x.grams, (t) => 'g' + t),
      ...Array.from(row.aliases, (t) => 'a' + t),
      ...row.glossary.map((t) => 'j' + t),
      'j' + row.full,
      'p' + x.tokens.slice(0, 2).join(' '),
    ];
    if (row.group === 4) lookups.push('time');
    for (const k of new Set(lookups)) {
      if (!index.has(k)) index.set(k, []);
      index.get(k).push(x);
    }
  }
  if (standard)
    for (const [a, b, note] of contrasts) {
      for (const [id, target] of [
        [a, b],
        [b, a],
      ]) {
        if (!pairs.has(id)) pairs.set(id, new Map());
        pairs.get(id).set(target, note);
      }
    }
  book.linkIndex = { links, index, pairs, cache: new Map() };
}
export function related(book, id) {
  if (!book.linkIndex) prepareLinks(book);
  const { links, index, pairs, cache } = book.linkIndex;
  if (cache.has(id)) return cache.get(id);
  const x = links.get(id),
    r = x.r,
    near = new Map(),
    same = [],
    similar = [];
  const add = (key, weight) => {
    for (const y of index.get(key) || []) near.set(y, (near.get(y) || 0) + weight);
  };
  for (const w of x.keyWords) add('w' + w, 5);
  for (const g of x.grams) add('g' + g, 1);
  for (const t of r.aliases) add('a' + t, 0);
  for (const t of r.glossary) add('j' + t, 0);
  add('j' + r.full, 0);
  add('p' + x.tokens.slice(0, 2).join(' '), 0);
  if (r.group === 4) add('time', 0);
  for (const other of pairs.get(id)?.keys() || [])
    if (!near.has(links.get(other))) near.set(links.get(other), 0);
  for (const y of near.keys()) {
    if (x === y || y.r.doubtful) continue;
    const s = y.r,
      item = s.item,
      note = pairs.get(id)?.get(item.id);
    // Japanese のために can mean either a cause or a purpose.
    if (
      (r.group === 5) !== (s.group === 5) &&
      r.glossary.includes('のために') &&
      s.glossary.includes('のために')
    )
      continue;
    const match = r.glossary.find(
      (t) =>
        t.length >= 2 &&
        s.glossary.includes(t) &&
        !['する', 'した', 'なる', 'いる', 'ある', 'こと', 'できる'].includes(t),
    );
    const alias = [...r.aliases].some((t) => t.length > 2 && s.aliases.has(t) && t !== r.en);
    if (match || r.full === s.full || alias || (r.group === 4 && s.group === 4)) {
      same.push({ item, note, match, score: note ? 10 : r.full === s.full ? 8 : alias ? 6 : 4 });
      continue;
    }
    let score = near.get(y) || 0;
    const shared = [...x.keyWords].filter((w) => y.keyWords.has(w));
    const ratio = (2 * (score - shared.length * 5)) / Math.max(1, x.grams.size + y.grams.size);
    const prefix = x.tokens[0] === y.tokens[0] && x.tokens[1] && x.tokens[1] === y.tokens[1];
    if (!note && !shared.length && !prefix && (ratio < 0.48 || score < 2)) continue;
    if (!note && x.key === y.key && r.item.english === item.english) continue;
    score =
      (note ? 100 : 0) +
      ratio * 10 +
      shared.length * 4 +
      (prefix ? 4 : 0) +
      (r.head === s.head ? 2 : 0) +
      (item.type === r.item.type ? 1 : 0) -
      Math.abs(y.tokens.length - x.tokens.length) * 0.6;
    similar.push({ item, note, score, shared: shared[0] });
  }
  const top = (list, n) => list.sort((a, b) => b.score - a.score).slice(0, n);
  const result = { same: top(same, 5), similar: top(similar, 6) };
  cache.set(id, result);
  return result;
}

export function cloze(item, rng = Math.random) {
  const matches = [...item.english.matchAll(/[a-z]+(?:'[a-z]+)?/gi)].filter((m) => m[0].length > 1);
  const particles = matches.filter((m) =>
    /^(up|out|to|in|at|for|by|of|with|from|off|over|into|about|through|after|away|as|on|down|back|against|under|around|than|that|without)$/i.test(
      m[0],
    ),
  );
  const content = matches.filter((m) => !['do', 'ing', 'one', 'oneself'].includes(m[0].toLowerCase()));
  const candidates = particles.length ? particles : content.length ? content : matches;
  const m = candidates[Math.floor(rng() * candidates.length)];
  if (!m) return null;
  const answer = m[0],
    prompt = item.english.slice(0, m.index) + '_____' + item.english.slice(m.index + answer.length);
  return { answer, prompt: prompt.trim(), particle: !!particles.length };
}
