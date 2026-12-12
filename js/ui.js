import { icon as i } from './icons.js';
import { labels, types, modes, filter, flagged, folded } from './engine.js';
export const fmt = (n) => n.toLocaleString('ja-JP');
export const esc = (s = '') =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const rich = (s) =>
  esc(s)
    .replace(/\*{1,2}([^*\n]+)\*{1,2}/g, '<strong>$1</strong>')
    .replaceAll('\n', '<br>');
export const pct = (a, b) => (b ? Math.round((100 * a) / b) + '%' : '—');
export const clock = (ms) =>
  [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60].map((n) => String(n).padStart(2, '0')).join(':');
export const mark = (id, o) =>
  `<button class="iconbtn star ${o.data.favorites.includes(id) ? 'marked' : ''}" aria-label="お気に入り" aria-pressed="${o.data.favorites.includes(id)}" data-act="star" data-id="${esc(id)}">${i('bookmark', 21)}</button>`;
export const speak = (id) =>
  `<button class="iconbtn sound" aria-label="発音を聞く" data-act="speak" data-id="${esc(id)}">${i('volume-2', 21)}</button>`;
export function button(action, contents, cls = '', attrs = '') {
  return `<button data-act="${action}" class="${cls}" ${attrs}>${contents}</button>`;
}
export const ico = (act, name, label, cls = '') =>
  button(act, i(name), 'iconbtn ' + cls, `aria-label="${label}"`);
export const tabs = (act, items, current) =>
  `<div class="segments">${Object.entries(items)
    .map(([v, t]) => button(act, t, '', `data-val="${v}" aria-pressed="${v === current}"`))
    .join('')}</div>`;
export function shell(view, body) {
  return `<header><div class="frame top">
    <a href="#home" class="brand" aria-label="Astra ホーム"><img src="./assets/mark.svg" width="38" height="38" alt="">Astra</a>
    <nav aria-label="メイン">${[
      ['home', 'layers', '練習'],
      ['library', 'book-open', '問題帳'],
      ['stats', 'chart-column', '学習記録'],
    ]
      .map(
        ([id, ic, label]) =>
          `<a href="#${id}" ${id === view ? 'aria-current="page"' : ''}>${i(ic, 19)}<span>${label}</span></a>`,
      )
      .join('')}
    <span class="divider"></span>${ico('settings', 'settings', '設定')}</nav>
  </div></header><main tabindex="-1" class="frame ${view}">${body}</main>`;
}
export const rangeLabel = (units) =>
  units.length === 0 ? '全Unit' : units.length === 1 ? 'Unit ' + units[0] : units.length + ' Unit';
export function poolOf(o, custom) {
  return filter(o.book, custom || o.data.settings, o.stats, o.data.favorites);
}
export const subset = (o, mode) => poolOf(o, { type: 'all', units: [], mode });
export function banner(o) {
  const {
      streak,
      tally: { n },
    } = o.stats,
    { goal } = o.prefs;
  return `<section class="horizon">
    <div class="sky"></div>
    <div class="goal">
      <div class="line"><h1>今日の学習</h1><span class="streak">${i('flame', 16)}${streak}日連続</span></div>
      <button data-act="goal" aria-label="${fmt(n)}/ ${goal} 問 今日の目標を変更" class="today ${n >= 100 ? 'large' : ''}"><b>${fmt(n)}</b><span>/</span> ${goal} 問 ${n >= goal ? i('circle-check', 19) : i('pencil', 15)}</button>
      <div role="progressbar" aria-label="今日の目標" aria-valuenow="${Math.min(n, goal)}" aria-valuemin="0" aria-valuemax="${goal}" class="meter"><div style="width:${Math.min(100, (n / goal) * 100)}%"></div></div>
    </div>
  </section>`;
}
export function slider(id, value, label) {
  return `<div class="counter"><div class="row"><label for="${id}">${label}</label><output for="${id}" class="amount"><b>${value}</b> 問</output></div>
    <div class="track">${ico('minus', 'minus', '1問減らす')}<input id="${id}" type="range" min="1" max="100" value="${value}" step="1" style="--v:${((value - 1) / 99) * 100}%">${ico('plus', 'plus', '1問増やす')}</div></div>`;
}
export function startText(n, count) {
  return n ? `${Math.min(count, n)}問でスタート ${i('arrow-right', 21)}` : '出題できる問題がありません';
}
export function home(o) {
  const {
    book,
    data: { settings: s, quiz: q },
    stats,
  } = o;
  const count = poolOf(o).length,
    due = subset(o, 'due').length;
  const resume = q && !q.finished;
  const featured = book.items[(stats.today + 9) % book.items.length];
  const controls = `<section class="panel practice">
    <div class="row heading"><h2>練習メニュー</h2>
      ${button('books', i('book-marked', 16) + (o.id === 'starter' ? 'スターター' : 'マイ教材') + i('chevron-down', 15), 'book-switch')}</div>
    ${tabs('type', types, s.type)}
    <div class="fields">
      ${button('units', i('layers', 18) + `<span>${rangeLabel(s.units)}</span>` + i('chevron-down', 16), 'field', 'aria-label="出題範囲 ' + rangeLabel(s.units) + '"')}
      ${button('mode', i('sliders-horizontal', 18) + `<span>${s.mode === 'all' ? '学習状況' : modes[s.mode]}</span>` + i('chevron-down', 16), 'field', 'aria-label="学習状況 ' + modes[s.mode] + '"')}
    </div>
    ${slider('count', s.count, '問題数')}
    <div class="launch">
      <p id="limit" class="sub" ${count >= s.count ? 'hidden' : ''}>${count ? '対象の' + count + '問を出題します' : '絞り込みを変更してください'}</p>
      ${button('start', startText(count, s.count), 'primary wide', count ? '' : 'disabled')}
    </div>
    <div class="footline"><span>${i('shuffle', 15)}ランダム出題</span><span>${i('infinity', 17)}時間制限なし</span></div>
  </section>`;
  const row = (act, icon, title, n, cls) =>
    button(
      act,
      `<span class="tile ${cls}">${i(icon, 21)}</span><strong>${title}</strong><span class="num">${fmt(n)}<small> 問</small></span>${i('chevron-right', 18)}`,
      'review-row',
    );
  const review = `<section class="panel quick"><div class="row"><h2>復習する</h2>${ico('about', 'circle-help', '復習のしくみ')}</div>
    ${row('due', 'rotate-ccw', '今日の復習', due, 'orange')}
    ${row('favorite', 'bookmark', 'お気に入り', o.data.favorites.length, 'violet')}
  </section>`;
  const phrase = `<section class="panel phrase"><div class="row"><h2>${i('sparkles', 18)}今日のフレーズ</h2>${mark(featured.id, o)}</div>
    <div class="line"><h3 lang="en">${esc(featured.english)}</h3>${speak(featured.id)}</div>
    <button class="peek" data-act="detail" data-id="${esc(featured.id)}"><span>${esc(featured.japanese)}</span>${i('chevron-right', 17)}</button>
    ${featured.example_en ? `<p class="phrase-example" lang="en">${rich(featured.example_en)}</p>` : ''}</section>`;
  return `${resume ? button('resume', i('play', 18) + '<strong>続きから再開</strong><span>' + (q.index + 1) + ' / ' + q.questions.length + ' 問</span>' + i('arrow-right'), 'resume') : ''}
    ${banner(o)}<div class="grid">
      <div class="stack">${controls}
      <div class="source">${i('book-open', 17)}<span>${fmt(book.items.length)}問 ・ ${book.units.length} Unit</span>
        ${button('import', i('upload', 16) + '教材を追加', 'textbtn')}</div></div>
      <div class="stack">${review}${phrase}</div>
    </div>`;
}

export function notes(x) {
  return `${flagged(x) ? '<p class="alert">訳に読み取れない箇所があります。原本を確認してください。</p>' : ''}
    ${x.example_en || x.example_ja ? `<div class="example"><p lang="en">${rich(x.example_en)}</p><p>${rich(x.example_ja)}</p></div>` : ''}
    ${
      x.note || x.reference || x.tag
        ? `<details><summary>補足・関連表現</summary>${[x.tag, x.note, x.reference]
            .filter(Boolean)
            .map((a) => `<p>${rich(a)}</p>`)
            .join('')}</details>`
        : ''
    }`;
}
const meta = (x) => `<span class="meta">Unit ${x.unit} <b>·</b> ${types[x.type]} ${x.number}</span>`;
export function quiz(o) {
  const {
      book,
      data: { quiz: q },
    } = o,
    item = q.questions[q.index],
    x = book.byId.get(item.id);
  const r = q.responses[q.index],
    last = q.index === q.questions.length - 1,
    card = q.style === 'card';
  const ok = r?.outcome === 'correct',
    other = book.byId.get(item.choices[r?.choice]?.id);
  const options = item.choices
    .map((c, k) => {
      const answer = r && c.id === x.id,
        wrong = r && k === r.choice && !ok;
      const badge = answer ? i('check') : wrong ? i('x') : k + 1;
      return button(
        'answer',
        `<span>${badge}</span><b>${esc(c.text)}</b>`,
        'option' + (answer ? ' correct' : wrong ? ' wrong' : ''),
        `data-val="${k}" ${r ? 'disabled' : ''}`,
      );
    })
    .join('');
  const canSee = card && (q.flipped || r);
  return `<main tabindex="-1" class="quiz">
    <div class="qbar"><div class="row">${ico('pause', 'x', '中断してホームへ')}<div class="qindex"><b>${q.index + 1}</b> / ${q.questions.length}</div><div class="clock">${i('timer', 17)}<time id="clock">${clock(q.totalElapsed)}</time></div></div>
      <div class="meter"><div style="width:${(q.responses.length / q.questions.length) * 100}%"></div></div>
    </div>
    <div class="panel prompt ${card ? 'flash' : ''}">
      <div class="row">${meta(x)}${mark(x.id, o)}</div>
      <h1 lang="en" class="${x.english.length > 30 ? 'long' : ''}">${esc(x.english)}</h1>${speak(x.id)}
      ${canSee ? `<div class="answer-back"><h3>${esc(x.japanese)}</h3>${notes(x)}</div>` : ''}
    </div>
    ${card ? '' : `<div class="answers">${options}</div>`}
    ${
      r
        ? `<div class="feedback ${ok ? 'yes' : 'no'}"><div role="status"><h2>${i(ok ? 'circle-check' : 'rotate-ccw')}${ok ? '正解！' : r.outcome === 'skip' ? '覚えておこう' : 'もう一度復習しよう'}</h2></div>
      ${card ? '' : `<b>${esc(x.japanese)}</b>${other && !ok ? `<p>選んだ訳は <strong lang="en">${esc(other.english)}</strong> の意味です。</p>` : ''}${notes(x)}`}</div>`
        : ''
    }
    <div class="actions">${
      r
        ? button('next', (last ? '結果を見る' : '次の問題へ') + i('arrow-right'), 'primary wide')
        : !card
          ? button('skip', 'わからない', 'skip wide')
          : q.flipped
            ? button('again', i('rotate-ccw') + 'もう一度', 'secondary') +
              button('known', i('check') + '覚えた', 'primary')
            : button('flip', '訳を確認する' + i('eye'), 'primary wide')
    }</div>
  </main>`;
}
export function result(o) {
  const {
    book,
    data: { quiz: q },
  } = o;
  const right = q.responses.filter((a) => a.outcome === 'correct').length,
    total = q.questions.length;
  const ms = q.responses.reduce((s, a) => s + a.ms, 0);
  return `<section class="panel score">
    <div class="tile orange">${i('trophy', 26)}</div><h1>練習完了！</h1>
    <div class="score-num"><b>${right}</b> / ${total} 問正解</div>
    <div class="facts">${fact('正答率', pct(right, total))}${fact('経過時間', clock(q.totalElapsed))}${fact('平均解答', (ms / total / 1000).toFixed(1) + '秒')}</div>
    ${right < total ? button('retry', i('rotate-ccw') + '間違えた' + (total - right) + '問を復習', 'primary wide') : button('newset', '新しい問題を解く' + i('arrow-right'), 'primary wide')}
    <div class="line">${button('repeat', '同じ問題を解く', 'secondary')}${button('home', 'ホームへ', 'secondary')}</div></section>
    <section class="panel log"><h2>解答の振り返り</h2>${q.responses
      .map((a) => {
        const x = book.byId.get(a.id);
        return `<div class="word"><span class="${a.outcome === 'correct' ? 'yes' : 'no'}">${i(a.outcome === 'correct' ? 'circle-check' : a.outcome === 'wrong' ? 'circle-x' : 'circle-help')}</span>
        <button data-act="detail" data-id="${esc(x.id)}"><b lang="en">${esc(x.english)}</b><span>${esc(x.japanese)}</span></button>${mark(x.id, o)}</div>`;
      })
      .join('')}</section>`;
}
export function detail(o, id) {
  const x = o.book.byId.get(id),
    r = o.stats.records.get(id);
  const attempts = r?.history.slice(-8).reverse() || [];
  return `<div class="detail"><div class="row">${meta(x)}<div class="line">${speak(id)}${mark(id, o)}</div></div>
    <h2 lang="en">${esc(x.english)}</h2><h3>${esc(x.japanese)}</h3>${notes(x)}
    <h3 class="section-label">解答履歴　${r ? fmt(r.history.length) + '回 ・ 正答率 ' + pct(r.correct, r.history.length) : '未学習'}</h3>
    ${attempts.map((a) => `<div class="row history"><span class="${a.outcome === 'correct' ? 'yes' : 'no'}">${{ correct: '正解', wrong: '不正解', skip: 'わからない', timeout: '時間切れ' }[a.outcome]}</span><time>${new Date(a.time).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>${(a.ms / 1000).toFixed(1)}秒</div>`).join('')}</div>`;
}
const fact = (label, value) => `<div><b>${value}</b><span>${label}</span></div>`;
export function library(o) {
  return `<div class="pagehead row"><h1>問題帳</h1>${button('cards', i('square-stack', 18) + '暗記カード', 'secondary')}</div>
    <section class="panel catalog">
      <label class="search">${i('search')}<input type="search" id="search" aria-label="問題を検索" value="${esc(o.search)}" placeholder="英語・日本語・番号で検索"></label>
      <div class="filters">${[
        ['kind', types],
        ['scope', { ...modes, all: '学習状況', learning: '学習中' }],
        [
          'unit',
          Object.fromEntries([
            ['all', '全Unit'],
            ...o.book.units.map((x) => ['u' + x.unit, 'Unit ' + x.unit]),
          ]),
        ],
      ]
        .map(
          ([key, values]) =>
            `<select id="${key}" aria-label="${{ kind: '種類', scope: '学習状況', unit: '範囲' }[key]}">${Object.entries(
              values,
            )
              .map(([v, label]) => `<option value="${v}" ${o[key] === v ? 'selected' : ''}>${label}</option>`)
              .join('')}</select>`,
        )
        .join('')}</div>
      <div id="items">${list(o)}</div>
    </section>`;
}
export function searchItems(o) {
  const query = folded(o.search);
  return poolOf(o, {
    type: o.kind,
    mode: o.scope,
    units: o.unit === 'all' ? [] : [Number(o.unit.slice(1))],
  }).filter(
    (x) =>
      !query ||
      String(x.number) === query ||
      folded(x.english).includes(query) ||
      folded(x.japanese).includes(query),
  );
}
export function list(o) {
  const filtered = searchItems(o);
  return (
    `<div class="sub row">${fmt(filtered.length)} 件${o.search || o.scope !== 'all' || o.kind !== 'all' || o.unit !== 'all' ? button('clear', '絞り込み解除', 'textbtn') : ''}</div>` +
    filtered
      .slice(0, o.limit)
      .map((x) => {
        const state = o.stats.records.get(x.id)?.status || 'new';
        return `<div class="word"><button data-act="detail" data-id="${esc(x.id)}">${meta(x)}<b lang="en">${esc(x.english)}</b><span>${esc(x.japanese)}</span></button><small class="badge ${state}">${labels[state]}</small>${mark(x.id, o)}</div>`;
      })
      .join('') +
    (filtered.length > o.limit ? button('more', 'さらに表示' + i('chevron-down'), 'secondary wide') : '')
  );
}
export function statsView(o) {
  const { days, today, tally, streak, records } = o.stats,
    { attempts, sessions } = o.data;
  const correct = attempts.filter((a) => a.outcome === 'correct').length;
  const max = Math.max(1, ...Array.from({ length: o.period }, (_, k) => days.get(today - k)?.n || 0));
  const chart = Array.from({ length: o.period }, (_, k) => {
    const d = today - o.period + k + 1,
      n = days.get(d)?.n || 0;
    const date = new Date(d * 86400000),
      label = date.getUTCMonth() + 1 + '/' + date.getUTCDate();
    return `<div class="bar ${d === today ? 'now' : ''}" aria-label="${label} ${n}問"><div><b style="height:${(n / max) * 100}%"><em>${n}</em></b></div><span>${d === today ? '今日' : label}</span></div>`;
  }).join('');
  const units = o.book.units
    .map((u) => {
      const rows = o.book.items.filter((x) => x.unit === u.unit),
        seen = rows.flatMap((x) => records.get(x.id)?.history || []);
      return button(
        'unit-list',
        `<span>Unit ${u.unit}</span><span>${esc(u.title)}</span><b>${pct(seen.filter((x) => x.outcome === 'correct').length, seen.length)}</b>${i('chevron-right', 16)}`,
        'unit-stat',
        `data-val="${u.unit}"`,
      );
    })
    .join('');
  return `<div class="pagehead row"><h1>学習記録</h1>${button('books', i('book-marked', 17) + (o.id === 'starter' ? 'スターター' : 'マイ教材') + i('chevron-down', 15), 'textbtn')}</div>
    <div class="grid"><div class="stack">
    <section class="panel chart"><div class="row"><h2>解答数</h2>${tabs('period', { 7: '7日', 30: '30日' }, String(o.period))}</div>
      <div class="bars days${o.period}">${chart}</div><div class="facts">${fact('今日の解答', fmt(tally.n) + '問')}${fact('今日の正答率', pct(tally.correct, tally.n))}${fact('連続学習', streak + '日')}</div>
    </section>
    <section class="panel"><h2>これまでの学習</h2>
      <div class="facts">${fact('総解答数', fmt(attempts.length) + '問')}${fact('正答率', pct(correct, attempts.length))}${fact('学習した日', days.size + '日')}</div>
      <div class="row sub"><strong>学習した問題</strong><b>${fmt(records.size)} / ${fmt(o.book.items.length)}</b></div>
      <div class="meter"><div style="width:${(records.size / o.book.items.length) * 100}%"></div></div>
      <div class="breakdown">${Object.entries(labels)
        .map(([key, label]) =>
          button('scope-list', label + ' ' + fmt(subset(o, key).length), 'badge ' + key, `data-val="${key}"`),
        )
        .join('')}</div></section></div>
    <div class="stack">
    <section class="panel past"><h2>練習の履歴</h2>${
      sessions.length
        ? sessions
            .slice(-30)
            .reverse()
            .map(
              (s) =>
                `<div class="row history"><time>${new Date(s.time).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time><b>${s.correct}/${s.total}問</b><span>${clock(s.ms)}</span></div>`,
            )
            .join('')
        : '<p class="sub">練習を完了すると、ここに結果が残ります。</p>'
    }</section>
    <section class="panel units"><details><summary>Unit別の正答率</summary>${units}</details></section></div></div>`;
}
