import { related } from './relations.js';
import { formats } from './study.js';
import {
  practicePlan,
  strategies,
  scoped,
  unitProgress,
  dailyPlan,
  initialAnswers,
  difficulty,
} from './study.js';
import { rangeLabel } from './ranges.js';
import { courseId } from './course.js';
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
  const popup = [
    'mode',
    'kind',
    'scope',
    'units',
    'settings',
    'books',
    'goal',
    'detail',
    'about',
    'strategy',
    'format',
    'presets',
    'schedule',
  ].includes(action)
    ? 'aria-haspopup="dialog"'
    : '';
  return `<button ${popup} data-act="${action}" class="${cls}" ${attrs}>${contents}</button>`;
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
    <nav aria-label="メイン"><div class="nav-track">${[
      ['home', 'layers', '練習'],
      ['library', 'book-open', '問題帳'],
      ['stats', 'chart-column', '学習記録'],
    ]
      .map(
        ([id, ic, label]) =>
          `<a href="#${id}" ${id === view ? 'aria-current="page"' : ''}>${i(ic, 19)}<span>${label}</span></a>`,
      )
      .join('')}
    </div><span class="divider"></span>${ico('settings', 'settings', '設定')}</nav>
  </div></header><main tabindex="-1" class="frame ${view}">${body}</main>`;
}
const bookName = (o) =>
  o.id === courseId ? '英熟語・英文法' : o.id === 'starter' ? 'スターター' : 'マイ教材';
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
export function presets(o) {
  const { settings: s, previousUnits, presets } = o.data;
  const row = (
    units,
    name,
    index,
  ) => `<div class="preset-row">${button('load-preset', `<span>${esc(name)}<small>${rangeLabel(units, o.book.units)}</small></span>`, '', `data-val="${index}"`)}
 ${index === 'prev' ? i('rotate-ccw', 18) : button('delete-preset', i('x', 17), 'iconbtn', `data-val="${index}" aria-label="${esc(name)}を削除"`)}</div>`;
  return `<label for="preset-name">${rangeLabel(s.units, o.book.units)} を保存</label>
 <div class="preset-entry"><input id="preset-name" maxlength="32" placeholder="例　期末テスト" autocomplete="off">${button('save-preset', '保存', 'primary')}</div>
 ${previousUnits ? row(previousUnits, '前回の範囲', 'prev') : ''}
 ${presets.map((p, k) => row(p.units, p.name, k)).join('')}`;
}
export function examForm(o) {
  const today = new Date(o.stats.today * 86400000).toISOString().slice(0, 10);
  return `<label for="exam-date">テストを受ける日</label><input type="date" id="exam-date" min="${today}" value="${esc(o.data.examDate || '')}" required>
 <p class="sub">選択中の種類・Unitが対象です。前日までに初回学習を終えるペースに、期限が来た復習を加えます。</p>`;
}
function examRow(o) {
  const plan = dailyPlan(o);
  const hint = !plan
    ? '日付を設定'
    : plan.days < 0
      ? '日付を更新'
      : plan.days === 0
        ? '今日がテスト'
        : `あと${plan.days}日`;
  const guide =
    plan && plan.days >= 0 ? `<small>${esc(o.data.examDate)} · 未学習 ${plan.unseen}問</small>` : '';
  const link = button(
    'schedule',
    `<span class="tile mint">${i('target', 21)}</span><strong>テスト日${guide}</strong><span class="date-hint">${hint}</span>${i('chevron-right', 18)}`,
    'review-row',
  );
  if (!guide) return link;
  return (
    link +
    `<div class="exam-plan">
    <div class="facts">${fact('学習率', pct(plan.seen, plan.total))}${fact('習得率', pct(plan.mastered, plan.total))}${fact('今日残り', plan.target + '問')}</div>
    <p class="sub">新規 ${plan.target - plan.due}問 ＋ 復習 ${plan.due}問 · 約${plan.minutes}分${plan.estimated ? '（1問8秒換算）' : ''}</p>
    ${plan.target ? button('daily', '今日の分を解く' + (plan.target > 100 ? '（先に100問）' : '') + i('arrow-right', 16), 'secondary wide') : '今日の予定は完了です'}
    </div>`
  );
}
export function home(o) {
  const {
    book,
    data: { settings: s, quiz: q },
    stats,
  } = o;
  const plan = practicePlan(o),
    count = plan.available.length,
    due = scoped(o, 'due').length;
  const [title, , icon] = strategies[plan.strategy];
  const hint = plan.strategy === 'lap' ? `${plan.round}周目 · 残り${fmt(count)}問` : `対象 ${fmt(count)}問`;
  const resume = q && !q.finished;
  const featured = book.items[(stats.today + 9) % book.items.length];
  const controls = `<section class="panel practice">
    <div class="row heading"><h2>練習</h2>
      ${button('books', i('book-marked', 16) + bookName(o) + i('chevron-down', 15), 'book-switch')}</div>
    ${tabs('type', types, s.type)}
    <div class="fields">
      ${button('units', i('layers', 18) + `<span>${rangeLabel(s.units, book.units)}</span>` + i('chevron-down', 16), 'field', 'aria-label="出題範囲 ' + rangeLabel(s.units, book.units) + '"')}
      ${button('mode', i('sliders-horizontal', 18) + `<span>${s.mode === 'all' ? '学習状況' : modes[s.mode]}</span>` + i('chevron-down', 16), 'field', 'aria-label="学習状況 ' + modes[s.mode] + '"')}
    </div>
    <div class="row method">
    ${button('strategy', i(icon, 17) + title + i('chevron-down', 14), 'strategy')}
    ${button('format', i(formats[s.format || 'quiz'][2], 17) + formats[s.format || 'quiz'][0] + i('chevron-down', 14), 'strategy')}</div>
    ${slider('count', s.count, '問題数')}
    <div class="launch">
      <p id="limit" class="sub" ${count >= s.count ? 'hidden' : ''}>${count ? '対象の' + count + '問を出題します' : '絞り込みを変更してください'}</p>
      ${button('start', startText(count, s.count), 'primary wide', count ? '' : 'disabled')}
    </div>
    <div class="footline">${button('presets', i('book-marked', 16) + '範囲を保存・呼び出す', 'textbtn')}
      ${o.data.previousUnits ? button('load-preset', i('rotate-ccw', 15) + '前回の範囲', 'textbtn', 'data-val="prev"') : `<span>${i('infinity', 16)}時間制限なし</span>`}</div>
  </section>`;
  const row = (act, icon, title, n, cls) =>
    button(
      act,
      `<span class="tile ${cls}">${i(icon, 21)}</span><strong>${title}</strong><span class="num">${fmt(n)}<small> 問</small></span>${i('chevron-right', 18)}`,
      'review-row',
    );
  const review = `<section class="panel quick"><div class="row"><h2>復習と計画</h2><small class="sub">${rangeLabel(s.units, book.units)}</small>${ico('about', 'circle-help', '復習のしくみ')}</div>
    ${row('due', 'rotate-ccw', '今日の復習', due, 'orange')}
    ${row('notebook', 'book-marked', '苦手単語帳', scoped(o, 'notebook').length, 'mint')}
    ${row('favorite', 'bookmark', 'お気に入り', scoped(o, 'favorite').length, 'violet')}
    ${examRow(o)}
  </section>`;
  const phrase = `<section class="panel phrase"><div class="row"><h2>${i('sparkles', 18)}今日のフレーズ</h2>${mark(featured.id, o)}</div>
    <div class="line"><h3 lang="en">${englishText(featured.english)}</h3>${speak(featured.id)}</div>
    <button class="peek" data-act="detail" data-id="${esc(featured.id)}"><span>${esc(featured.japanese)}</span>${i('chevron-right', 17)}</button>
    ${featured.example_en ? `<p class="phrase-example" lang="en">${rich(featured.example_en)}</p>` : ''}</section>`;
  return `${resume ? button('resume', i('play', 18) + '<strong>続きから再開</strong><span>' + (q.index + 1) + ' / ' + q.questions.length + ' 問</span>' + i('arrow-right'), 'resume') : ''}
    ${o.data.returnQuiz ? button('return-quiz', i('arrow-left', 16) + '元の練習に戻る', 'secondary wide return-quiz') : ''}
    ${banner(o)}<div class="grid">
      <div class="stack">${controls}
      <div class="source">${i('book-open', 17)}<span>${fmt(book.items.length)}問 ・ ${book.units.length} Unit</span>
        <span>${hint}</span></div></div>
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
const englishText = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const meta = (x) => `<span class="meta">Unit ${x.unit} <b>·</b> ${types[x.type]} ${x.number}</span>`;
function relatedRows(o, x) {
  const { same, similar } = related(o.book, x.id);
  const section = (list, title) =>
    list.length
      ? `<h3 class="section-label">${title}</h3>${list
          .map(({ item }) =>
            button(
              'jump',
              `<span><b lang="en">${englishText(item.english)}</b><small>${esc(item.japanese)}</small></span>${i('chevron-right', 17)}`,
              'relation',
              `data-id="${esc(item.id)}" data-from="${esc(x.id)}"`,
            ),
          )
          .join('')}`
      : '';
  if (!same.length && !similar.length) return '';
  return `<div class="related">${section(same, '類義語・共通の意味')}${section(similar, '形・スペルが似た表現')}
    ${button('drill', i('layers', 18) + '関連表現をまとめて練習', 'secondary wide', `data-id="${esc(x.id)}"`)}</div>`;
}
export function comparison(o, id, from) {
  const x = o.book.byId.get(from);
  const { same, similar } = related(o.book, from);
  const pair = [...same, ...similar].find((y) => y.item.id === id);
  const note =
    pair?.note ||
    (pair?.match
      ? `「${pair.match}」という意味が共通します。ほかの訳も確認しましょう。`
      : same.includes(pair)
        ? '意味の近い表現です。後ろに続く語の形も比べてみましょう。'
        : pair?.shared
          ? `共通する語は「${pair.shared}」。その前後の語と訳に注目しましょう。`
          : '語順や前置詞と、訳の違いに注目しましょう。');
  return `<div class="compare">${button('back-detail', i('arrow-left', 17) + ' 戻る', 'textbtn')}
    <b lang="en">${englishText(x.english)}</b><span>${esc(x.japanese)}</span><p>${esc(note)}</p></div>`;
}
export function previous(o) {
  const q = o.data.quiz;
  return q.responses
    .slice(0, q.index)
    .map((a, k) => {
      const x = o.book.byId.get(a.id),
        picked = q.questions[k].choices[a.choice];
      return `<div class="past-item"><b>${k + 1}. ${englishText(x.english)}</b><p>${esc(x.japanese)}</p>
    <small class="${a.outcome === 'correct' ? 'yes' : 'no'}">${a.outcome === 'correct' ? '正解' : picked ? '選択　' + esc(picked.text) : '要復習'}</small>
    ${button('detail', '詳細' + i('chevron-right', 15), 'textbtn', `data-id="${esc(x.id)}"`)}</div>`;
    })
    .reverse()
    .join('');
}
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
  const reverse = q.style === 'reverse',
    mock = q.style === 'mock',
    hidden = reverse || !!item.prompt;
  const prompt = item.prompt || (reverse ? x.japanese : x.english);
  const ok = r?.outcome === 'correct',
    other = book.byId.get(item.choices[r?.choice]?.id);
  const options = item.choices
    .map((c, k) => {
      const answer = !mock && r && c.id === x.id,
        wrong = !mock && r && k === r.choice && !ok;
      const badge = answer ? i('check') : wrong ? i('x') : k + 1;
      return button(
        'answer',
        `<span>${badge}</span><b>${reverse ? englishText(c.text) : esc(c.text)}</b>`,
        'option' + (answer ? ' correct' : wrong ? ' wrong' : mock && r?.choice === k ? ' picked' : ''),
        `data-val="${k}" ${r ? 'disabled' : ''}`,
      );
    })
    .join('');
  const canSee = card && (q.flipped || r);
  return `<main tabindex="-1" class="quiz">
    <div class="qbar"><div class="row">${ico('pause', 'x', '中断してホームへ')}<div class="qindex">${q.index && !mock ? button('previous', i('rotate-ccw', 16), 'iconbtn', 'aria-label="前の問題を確認"') : ''}<b>${q.index + 1}</b> / ${q.questions.length}</div><div class="clock">${i('timer', 17)}<time id="clock">${clock(q.totalElapsed)}</time></div></div>
      <div class="meter"><div style="width:${(q.responses.length / q.questions.length) * 100}%"></div></div>
    </div>
    <div class="panel prompt ${card ? 'flash' : ''}">
      <div class="row">${meta(x)}${item.again ? '<small class="redo">解き直し</small>' : ''}<div class="line">${hidden && !r ? '' : speak(x.id)}${mark(x.id, o)}</div></div>
      <h1 lang="${reverse ? 'ja' : 'en'}" class="${prompt.length > 30 || reverse ? 'long' : ''}">${reverse ? esc(prompt) : englishText(prompt)}</h1>
      ${item.prompt ? `<p>${esc(x.japanese)}</p>` : mock ? '<p class="sub">模擬テスト · 最後にまとめて採点</p>' : ''}
      ${canSee ? `<div class="answer-back"><h3>${esc(x.japanese)}</h3>${notes(x)}</div>` : ''}
    </div>
    ${card ? '' : `<div class="answers">${options}</div>`}
    ${
      r
        ? mock
          ? '<div class="feedback" role="status">解答を記録しました</div>'
          : `<div class="feedback ${ok ? 'yes' : 'no'}"><div role="status"><h2>${i(ok ? 'circle-check' : 'rotate-ccw')}${ok ? '正解！' : r.outcome === 'skip' ? '覚えておこう' : 'もう一度復習しよう'}</h2></div>
      ${card ? '' : `<b>${hidden ? englishText(x.english) + '<br>' : ''}${esc(x.japanese)}</b>${other && !ok ? `<p>選んだ表現　${englishText(other.english)} · ${esc(other.japanese)}</p>` : ''}${notes(x)}`}
       ${r.gap != null ? `<p>${r.gap ? 'あと' + r.gap + '問解いたら' : '次に'}もう一度出題します。</p>` : ''}
      ${button('detail', i('book-open', 17) + ' 関連表現・メモ' + i('chevron-right', 16), 'textbtn', `data-id="${esc(x.id)}"`)}</div>
      ${relatedRows(o, x)}`
        : ''
    }
    <div class="actions">${
      r
        ? (mock || ok
            ? button(
                'unsure',
                i(r.unsure ? 'check' : 'circle-help', 17) + '自信なし',
                'secondary unsure',
                `aria-pressed="${!!r.unsure}"`,
              )
            : '') + button('next', (last ? '結果を見る' : '次の問題へ') + i('arrow-right'), 'primary wide')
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
  const first = initialAnswers(q),
    right = first.filter((a) => a.outcome === 'correct').length,
    total = first.length;
  const ms = first.reduce((s, a) => s + a.ms, 0);
  const extra = q.responses.filter((_, n) => q.questions[n].again);
  const retries = extra.length
    ? `<p class="redo-summary">解き直し　${extra.filter((a) => a.outcome === 'correct').length} / ${extra.length} 問正解</p>`
    : '';
  const done = q.lap?.endsRound;
  return `<section class="panel score">
    <div class="tile orange">${i('trophy', 26)}</div><h1>${q.style === 'mock' ? '模擬テスト結果' : done ? '一周完了！' : '練習完了！'}</h1>
    <div class="score-num"><b>${right}</b> / ${total} 問正解</div>
    <div class="facts">${fact(extra.length ? '初回正答率' : '正答率', pct(right, total))}${fact('経過時間', clock(q.totalElapsed))}${fact('平均解答', (ms / total / 1000).toFixed(1) + '秒')}</div>
    ${retries}
    ${o.data.returnQuiz ? button('return-quiz', i('arrow-left', 16) + '元の練習に戻る', 'secondary wide return-quiz') : ''}
    ${right < total ? button('retry', i('rotate-ccw') + '間違えた' + (total - right) + '問を復習', 'primary wide') : button('newset', '新しい問題を解く' + i('arrow-right'), 'primary wide')}
    <div class="line">${button('repeat', '同じ問題を解く', 'secondary')}${button('home', 'ホームへ', 'secondary')}</div></section>
    <section class="panel log"><h2>解答の振り返り</h2>${q.responses
      .map((a, k) => {
        const x = book.byId.get(a.id);
        return `<div class="word"><span class="${a.outcome === 'correct' ? 'yes' : 'no'}">${i(a.outcome === 'correct' ? 'circle-check' : a.outcome === 'wrong' ? 'circle-x' : 'circle-help')}</span>
        <button data-act="detail" data-id="${esc(x.id)}"><b lang="en">${englishText(x.english)}</b><span>${a.unsure ? '自信なし · ' : ''}${q.questions[k].again ? '解き直し · ' : ''}${esc(x.japanese)}</span>${a.outcome !== 'correct' && q.questions[k].choices[a.choice] ? `<small class="no">選択　${esc(q.questions[k].choices[a.choice].text)}</small>` : ''}</button>${mark(x.id, o)}</div>`;
      })
      .join('')}</section>`;
}
export function detail(o, id) {
  const x = o.book.byId.get(id),
    r = o.stats.records.get(id);
  const attempts = r?.history.slice(-8).reverse() || [];
  return `<div class="detail"><div class="row">${meta(x)}<div class="line">${speak(id)}${mark(id, o)}</div></div>
    <h2 lang="en">${englishText(x.english)}</h2><h3>${esc(x.japanese)}</h3>${notes(x)}
    <label class="memo">自分のメモ<textarea data-note="${esc(id)}" maxlength="1500" rows="2" placeholder="覚え方を入力（自動保存）">${esc(Object.hasOwn(o.data.notes || {}, id) ? o.data.notes[id] : '')}</textarea></label>
    ${relatedRows(o, x)}
    <h3 class="section-label">解答履歴　${r ? fmt(r.history.length) + '回 ・ 正答率 ' + pct(r.correct, r.history.length) : '未学習'}</h3>
    ${attempts.map((a) => `<div class="row history"><span class="${a.outcome === 'correct' ? 'yes' : 'no'}">${{ correct: '正解', wrong: '不正解', skip: 'わからない', timeout: '時間切れ' }[a.outcome]}${a.unsure ? ' · 自信なし' : ''}</span><time>${new Date(a.time).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>${(a.ms / 1000).toFixed(1)}秒</div>`).join('')}</div>`;
}
const fact = (label, value) => `<div><b>${value}</b><span>${label}</span></div>`;
export function library(o) {
  return `<div class="pagehead row"><h1>問題帳</h1><div class="line">${ico('print', 'download', '表示範囲を印刷・PDF保存')}${button('cards', i('square-stack', 18) + '暗記カード', 'secondary')}</div></div>
    <section class="panel catalog">
      <label class="search">${i('search')}<input type="search" id="search" aria-label="問題を検索" value="${esc(o.search)}" placeholder="英語・日本語・番号・メモで検索"></label>
      <div class="filters">
      ${button('kind', '<span>' + types[o.kind] + '</span>' + i('chevron-down', 14), 'filter-button', 'aria-label="種類 ' + types[o.kind] + '"')}
      ${button('scope', '<span>' + (o.scope === 'all' ? '学習状況' : modes[o.scope] || labels[o.scope]) + '</span>' + i('chevron-down', 14), 'filter-button')}
      ${button('units', '<span>' + rangeLabel(o.libraryUnits, o.book.units) + '</span>' + i('chevron-down', 14), 'filter-button')}
      </div>
      <div id="items">${list(o)}</div>
    </section>`;
}
export function searchItems(o) {
  const query = folded(o.search);
  return poolOf(o, {
    type: o.kind,
    mode: o.scope,
    units: o.libraryUnits,
  }).filter(
    (x) =>
      !query ||
      String(x.number) === query ||
      folded(x.english).includes(query) ||
      folded(x.japanese).includes(query) ||
      folded(String(o.data.notes?.[x.id] || '')).includes(query),
  );
}
export function list(o) {
  const filtered = searchItems(o);
  return (
    (o.scope === 'notebook'
      ? '<p class="sub">間違い・わからない・自信なしを自動で集め、習得したら外します。</p>' +
        (filtered.length
          ? button(
              'practice-list',
              Math.min(filtered.length, o.data.settings.count) + '問を復習する' + i('arrow-right', 18),
              'primary wide',
            )
          : '')
      : '') +
    `<div class="sub row">${fmt(filtered.length)} 件${o.search || o.scope !== 'all' || o.kind !== 'all' || o.libraryUnits.length > 0 ? button('clear', '絞り込み解除', 'textbtn') : ''}</div>` +
    (!filtered.length ? '<p class="empty">対象の問題がありません。絞り込みを変えてみましょう。</p>' : '') +
    filtered
      .slice(0, o.limit)
      .map((x) => {
        const state = o.stats.records.get(x.id)?.status || 'new';
        return `<div class="word"><button data-act="detail" data-id="${esc(x.id)}">${meta(x)}<b lang="en">${englishText(x.english)}</b><span>${esc(x.japanese)}</span></button><small class="badge ${state}">${labels[state]}</small>${mark(x.id, o)}</div>`;
      })
      .join('') +
    (filtered.length > o.limit ? button('more', 'さらに表示' + i('chevron-down'), 'secondary wide') : '')
  );
}
function activity({ today, days }) {
  const start = today - 364;
  const offset = new Date(start * 86400000).getUTCDay();
  const cells = [],
    months = [];
  let active = 0;
  for (let k = 0; k < 365; k++) {
    const date = new Date((start + k) * 86400000);
    const n = days.get(start + k)?.n || 0;
    if (n) active++;
    const label = date.getUTCMonth() + 1 + '/' + date.getUTCDate() + '　' + n + '問';
    if (date.getUTCDate() === 1 && k < 345)
      months.push(
        `<span style="grid-column:${1 + Math.floor((offset + k) / 7)}">${date.getUTCMonth() + 1}月</span>`,
      );
    cells.push(
      `<span role="img" aria-label="${label}" title="${label}" class="heat h${!n ? 0 : n < 10 ? 1 : n < 20 ? 2 : n < 40 ? 3 : 4}" ${!k ? 'style="grid-row:' + (offset + 1) + '"' : ''}></span>`,
    );
  }
  return `<section class="panel activity"><div class="row"><h2>学習カレンダー</h2><span class="sub">過去365日</span></div>
 <div class="months">${months.join('')}</div><div class="heatmap">${cells.join('')}</div>
 <div class="row sub"><b>${active}日 学習</b><div class="heatkey">少 ${[0, 1, 2, 3, 4].map((n) => `<span class="heat h${n}"></span>`).join('')} 多</div></div></section>`;
}
function graph(o) {
  const { days, today, tally, streak } = o.stats;
  const seconds = o.measure === 'seconds';
  const values = Array.from({ length: o.period }, (_, k) => {
    const d = today - o.period + k + 1,
      record = days.get(d);
    const n = record ? (seconds ? +(record.ms / record.n / 1000).toFixed(1) : record.n) : 0;
    const date = new Date(d * 86400000);
    return { n, label: d === today ? '今日' : date.getUTCMonth() + 1 + '/' + date.getUTCDate() };
  });
  const max = Math.max(1, ...values.map((v) => v.n));
  const chart = values
    .map(
      ({ n, label }) =>
        `<div class="bar ${label === '今日' ? 'now' : ''}" role="img" aria-label="${label} ${n}${seconds ? '秒' : '問'}"><div><b style="height:${(n / max) * 100}%"><em>${n}</em></b></div><span>${label}</span></div>`,
    )
    .join('');
  return `<section class="panel chart"><div class="row"><h2>学習の推移</h2>${tabs('period', { 7: '7日', 30: '30日' }, String(o.period))}</div>
 ${tabs('measure', { count: '解答数', seconds: '平均解答時間（秒）' }, o.measure || 'count')}
 <div class="bars days${o.period}">${chart}</div><div class="facts">${fact('今日の解答', fmt(tally.n) + '問')}${fact('今日の正答率', pct(tally.correct, tally.n))}${fact('連続学習', streak + '日')}</div></section>`;
}
function rankings(o) {
  const { records } = o.stats;
  const progress = unitProgress(o.book.items, records);
  const units = o.book.units
    .filter((u) => progress.has(u.unit))
    .map((u) => ({ ...u, ...progress.get(u.unit) }))
    .sort(
      (a, b) =>
        b.mastered / b.total - a.mastered / a.total || b.seen / b.total - a.seen / a.total || a.unit - b.unit,
    );
  const hard = o.book.items
    .filter((x) => {
      const r = records.get(x.id);
      return r && r.correct < r.history.length;
    })
    .sort((a, b) => difficulty(records.get(b.id)) - difficulty(records.get(a.id)))
    .slice(0, 20);
  const difficulties = hard
    .map((x, index) => {
      const r = records.get(x.id);
      return button(
        'detail',
        `<span>${index + 1}</span><span><b lang="en">${englishText(x.english)}</b><small>Unit ${x.unit} · ${r.history.length - r.correct}回ミス</small></span><b>${pct(r.correct, r.history.length)}</b>${i('chevron-right', 16)}`,
        'rank-row',
        `data-id="${esc(x.id)}"`,
      );
    })
    .join('');
  const ranking = units
    .map((u) =>
      button(
        'unit-list',
        `<span>Unit ${u.unit}</span><span>${esc(u.title)}<small>習得 ${u.mastered} / ${u.total}　正答率 ${pct(u.correct, u.tries)}</small></span><b>${pct(u.mastered, u.total)}</b>${i('chevron-right', 16)}`,
        'rank-row',
        `data-val="${u.unit}"`,
      ),
    )
    .join('');
  return `<section class="panel ranks"><details ${hard.length && hard.length <= 5 ? 'open' : ''}><summary>苦手な問題 TOP 20</summary>${difficulties || '<p class="sub">間違えた問題がここに並びます。</p>'}</details>
 <details><summary>Unit別の習得率</summary>${ranking}</details></section>`;
}
export function statsView(o) {
  const { records, days } = o.stats;
  const { attempts, sessions } = o.data;
  const correct = attempts.filter((a) => a.outcome === 'correct').length;
  const first = [...records.values()].filter((r) => r.history[0].outcome === 'correct').length;
  const mastered = subset(o, 'mastered').length;
  return `<div class="pagehead row"><h1>学習記録</h1>${button('books', i('book-marked', 17) + bookName(o) + i('chevron-down', 15), 'textbtn')}</div>
 <div class="grid"><div class="stack">
 <section class="panel mastery"><div class="row"><h2>習得状況</h2><b>${pct(mastered, o.book.items.length)}</b></div>
 <div class="master-n"><b>${fmt(mastered)}</b> / ${fmt(o.book.items.length)} 問習得</div>
 <div class="meter"><div style="width:${(mastered / o.book.items.length) * 100}%"></div></div>
 <div class="breakdown">${Object.entries(labels)
   .map(([key, label]) =>
     button('scope-list', label + ' ' + fmt(subset(o, key).length), 'badge ' + key, `data-val="${key}"`),
   )
   .join('')}</div>
 <div class="facts">${fact('初見正答率', pct(first, records.size))}${fact('復習正答率', pct(correct - first, attempts.length - records.size))}${fact('全体正答率', pct(correct, attempts.length))}</div>
 <p class="sub">学習済み ${fmt(records.size)}問　総解答 ${fmt(attempts.length)}回　${days.size}日間</p></section>
 ${graph(o)}</div>
 <div class="stack">${activity(o.stats)}${rankings(o)}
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
 }</section></div></div>`;
}
