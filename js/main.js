import { starter } from './starter.js';
import {
  parseBook,
  prepare,
  fingerprint,
  analyze,
  day,
  fresh,
  makeSession,
  restore,
  clamp,
  modes,
} from './engine.js';
import { init, read, write } from './storage.js';
import { icon as i } from './icons.js';
import * as ui from './ui.js';
const { esc, button: btn, ico, fmt } = ui;
const $ = (q) => document.querySelector(q);
const app = $('#app'),
  dialog = $('#sheet'),
  notice = $('#notice');
const blankSearch = () => ({ scope: 'all', kind: 'all', search: '', unit: 'all', limit: 40 });
const o = { ...blankSearch(), period: 7, view: 'home', catalog: [], prefs: { goal: 20, theme: 'system' } };
let messageTimer,
  working = false,
  importing = '',
  pendingUnits,
  confirmAction,
  clockStart = null;
function toast(text) {
  clearTimeout(messageTimer);
  const target = dialog.open ? dialog.querySelector('.message') : notice;
  target.textContent = text;
  messageTimer = setTimeout(() => {
    target.textContent = '';
    notice.textContent = '';
  }, 3600);
}
function error(e) {
  toast(e?.message || '操作が完了しませんでした。');
}
function save() {
  return write({ ['study:' + o.id]: o.data }).catch(error);
}
function recalc() {
  o.stats = analyze(o.data.attempts);
}
function theme() {
  const dark =
    o.prefs.theme === 'dark' ||
    (o.prefs.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name="theme-color"]').content = dark ? '#0f1729' : '#f5f8fd';
}
async function activate(id) {
  const raw = id === 'starter' ? starter : await read('book:' + id);
  const book = prepare(parseBook(raw));
  const data = (await read('study:' + id)) || fresh();
  Object.assign(o, { id, book, data }, blankSearch());
  recalc();
}

function tick() {
  const time = $('#clock');
  if (time && clockStart !== null)
    time.textContent = ui.clock(o.data.quiz.totalElapsed + performance.now() - clockStart);
}
function stop() {
  if (clockStart === null) return;
  const dt = performance.now() - clockStart,
    q = o.data.quiz;
  clockStart = null;
  q.totalElapsed += dt;
  if (!q.responses[q.index]) q.elapsed += dt;
}
function run() {
  if (clockStart === null && o.view === 'quiz' && !document.hidden && !o.data.quiz.finished)
    clockStart = performance.now();
}
function render(reset = false) {
  if (o.stats.today !== day()) recalc();
  const view = o.view;
  const screens = {
    home: ui.home,
    library: ui.library,
    stats: ui.statsView,
    quiz: ui.quiz,
    result: ui.result,
  };
  const html = screens[view](o);
  app.innerHTML = view === 'quiz' ? html : ui.shell(view, html);
  document.title =
    { home: '英熟語・英文法', library: '問題帳', stats: '学習記録', quiz: '練習中', result: '練習結果' }[
      view
    ] + ' | Astra';
  if (view === 'home') counter($('#count'), o.data.settings.count);
  if (reset) {
    window.scrollTo(0, 0);
    $('main').focus({ preventScroll: true });
  }
  if (view === 'quiz') {
    run();
    tick();
  }
}
function route(view, replace = false, fromBrowser = false) {
  close();
  notice.textContent = '';
  window.speechSynthesis?.cancel();
  if (o.view === 'quiz' && clockStart !== null) {
    stop();
    save();
  }
  if (
    !['home', 'library', 'stats', 'result', 'quiz'].includes(view) ||
    (view === 'result' && !o.data.quiz?.finished) ||
    (view === 'quiz' && (!o.data.quiz || o.data.quiz.finished))
  )
    view = 'home';
  o.view = view;
  if (location.hash !== '#' + view)
    history[replace || fromBrowser ? 'replaceState' : 'pushState'](null, '', '#' + view);
  render(true);
}
function close() {
  if (dialog.open) dialog.close();
  confirmAction = null;
}
function sheet(title, body, foot = '') {
  dialog.innerHTML = `<div class="row sheethead"><h2 id="sheet-title">${title}</h2>${ico('close', 'x', '閉じる')}</div>
    <div class="sheetbody">${body}</div><div role="status" class="message"></div>${foot ? '<div class="sheetfoot">' + foot + '</div>' : ''}`;
  if (!dialog.open) dialog.showModal();
  if (dialog.querySelector('#target')) counter($('#target'), o.prefs.goal);
  dialog.scrollTop = 0;
}
function confirm(title, text, label, action) {
  confirmAction = action;
  sheet(
    title,
    '<p>' + text + '</p>',
    btn('close', 'キャンセル', 'secondary') + btn('confirm', label, 'primary'),
  );
}
function row(action, ic, title, info = '', val = '') {
  return btn(
    action,
    i(ic) + `<span>${title}${info ? '<small>' + info + '</small>' : ''}</span>` + i('chevron-right', 17),
    'menurow',
    `data-val="${esc(val)}"`,
  );
}
function books() {
  sheet(
    '教材を選ぶ',
    `<p class="sub">教材ごとに記録を保存します。</p>` +
      [...o.catalog, { id: 'starter', name: 'スターター · 100問' }]
        .map(({ id, name }) =>
          row(
            'choose',
            id === o.id ? 'circle-check' : 'book-open',
            esc(name),
            id === o.id ? '使用中' : '',
            id,
          ),
        )
        .join('') +
      '<p class="sub">読み込んだ教材はこのブラウザに保存されます。</p>',
    btn('import', i('upload') + '教材JSONを追加', 'primary wide'),
  );
}
function settings() {
  sheet(
    '設定',
    `<h3 class="section-label">外観</h3>${ui.tabs('theme', { system: '自動', light: 'ライト', dark: 'ダーク' }, o.prefs.theme)}
    <h3 class="section-label">練習</h3>` +
      row('goal', 'target', '1日の目標　' + o.prefs.goal + '問') +
      row(
        'books',
        'book-open',
        '教材の選択・追加',
        esc(o.catalog.find((x) => x.id === o.id)?.name || 'スターター'),
      ) +
      row('about', 'circle-help', '復習のしくみ') +
      '<h3 class="section-label">この教材の記録</h3>' +
      row('backup', 'download', '記録を書き出す') +
      row('restore', 'upload', '記録を復元する') +
      '<p class="sub">学習記録はこのブラウザに保存されます。別の端末に移すときは、同じ教材を追加してから記録を復元してください。</p>',
  );
}
function units() {
  pendingUnits = new Set(
    o.data.settings.units.length ? o.data.settings.units : o.book.units.map((u) => u.unit),
  );
  sheet(
    '出題範囲',
    `<div class="row checks">${btn('unit-all', '全選択', 'textbtn')}${btn('unit-none', 'すべて解除', 'textbtn')}</div>
    <div class="checklist">${o.book.units.map(({ unit, title }) => `<label><input type="checkbox" value="${unit}" ${pendingUnits.has(unit) ? 'checked' : ''}><b>Unit ${unit}</b><span>${esc(title)}</span></label>`).join('')}</div>`,
    btn('use-units', '決定', 'primary wide'),
  );
  unitCount();
}
function unitCount() {
  const use = dialog.querySelector('[data-act="use-units"]');
  const count = pendingUnits.size ? ui.poolOf(o, { ...o.data.settings, units: [...pendingUnits] }).length : 0;
  use.disabled = !pendingUnits.size;
  use.textContent = use.disabled ? 'Unitを選択してください' : '決定　·　対象 ' + fmt(count) + '問';
}
function mode() {
  sheet(
    '学習状況',
    Object.entries(modes)
      .map(([key, title]) => {
        const size = ui.poolOf(o, { ...o.data.settings, mode: key }).length;
        return btn(
          'use-mode',
          `<span>${title}</span><small>${fmt(size)}問</small>${i(o.data.settings.mode === key ? 'circle-check' : 'chevron-right', 18)}`,
          'menurow',
          `data-val="${key}"`,
        );
      })
      .join(''),
  );
}
function counter(input, n) {
  input.value = clamp(n);
  input.style.setProperty('--v', ((input.value - 1) / 99) * 100 + '%');
  const parent = input.closest('.counter');
  parent.querySelector('output b').textContent = input.value;
  parent.querySelector('[data-act="minus"]').disabled = +input.value === 1;
  parent.querySelector('[data-act="plus"]').disabled = +input.value === 100;
  if (input.id === 'count') {
    o.data.settings.count = +input.value;
    const n = ui.poolOf(o).length;
    $('#limit').hidden = n >= +input.value;
    $('[data-act="start"]').innerHTML = ui.startText(n, +input.value);
  }
}
function start(items, style = 'quiz', amount = o.data.settings.count) {
  if (!items.length) {
    toast('対象の問題がありません。');
    return;
  }
  const begin = () => {
    o.data.quiz = makeSession(o.book, items, amount, style);
    save();
    route('quiz', o.view === 'result');
  };
  if (o.data.quiz && !o.data.quiz.finished)
    confirm(
      '新しく始めますか？',
      '中断中の練習は終了します。解答済みの記録は残ります。',
      '新しく始める',
      begin,
    );
  else begin();
}
function review(mode) {
  const rows = ui.subset(o, mode);
  if (!rows.length) {
    sheet(
      modes[mode],
      mode === 'favorite'
        ? '<p>問題帳や練習中に、しおりをタップするとここから復習できます。</p>'
        : '<p>今は復習する問題がありません。間違えた問題はすぐに、正解した問題は翌日以降にここに出ます。</p>',
      btn(
        mode === 'favorite' ? 'library' : 'close',
        mode === 'favorite' ? '問題帳を開く' : '閉じる',
        'primary wide',
      ),
    );
    return;
  }
  start(rows, 'quiz', Math.min(rows.length, 100));
}
function answer(choice, cardOutcome) {
  const q = o.data.quiz;
  if (o.view !== 'quiz' || q.finished || q.responses[q.index]) return;
  const item = q.questions[q.index];
  if (q.style === 'card' ? !q.flipped || !cardOutcome : choice !== -1 && !item.choices[choice]) return;
  stop();
  const outcome =
    cardOutcome || (choice === -1 ? 'skip' : item.choices[choice].id === item.id ? 'correct' : 'wrong');
  const attempt = { id: item.id, outcome, ms: Math.round(q.elapsed), time: Date.now() };
  o.data.attempts.push(attempt);
  q.responses.push({ ...attempt, choice });
  recalc();
  save();
  render();
  const next = $('[data-act="next"]');
  next.focus({ preventScroll: true });
  const fb = $('.feedback').getBoundingClientRect();
  const overlay = $('.actions').getBoundingClientRect();
  const obscured = Math.min(fb.bottom, fb.top + 230) - overlay.top;
  if (obscured > 0) window.scrollBy(0, obscured + 10);
}
function next() {
  const q = o.data.quiz;
  if (!q.responses[q.index] || q.finished) return;
  stop();
  window.speechSynthesis?.cancel();
  if (q.index === q.questions.length - 1) {
    q.finished = true;
    o.data.sessions.push({
      time: Date.now(),
      correct: q.responses.filter((a) => a.outcome === 'correct').length,
      total: q.questions.length,
      ms: Math.round(q.totalElapsed),
    });
    save();
    route('result', true);
  } else {
    q.index++;
    q.elapsed = 0;
    q.flipped = false;
    save();
    render(true);
  }
}
function star(id) {
  const favorites = new Set(o.data.favorites);
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  o.data.favorites = [...favorites];
  save();
  if (o.view === 'library' && o.scope === 'favorite') refreshList();
  else if (o.view === 'home') render();
  document.querySelectorAll('[data-act="star"]').forEach((b) => {
    if (b.dataset.id !== id) return;
    b.classList.toggle('marked', favorites.has(id));
    b.setAttribute('aria-pressed', String(favorites.has(id)));
  });
}
function speak(id) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance)
    return toast('この端末では発音を再生できません。');
  const line = o.book.byId
    .get(id)
    .english.replace(/[～〜…]/g, ' ')
    .replace(/〔.*?〕/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sound = new SpeechSynthesisUtterance(line);
  sound.lang = 'en-US';
  sound.rate = 0.88;
  sound.onerror = (e) => {
    if (!['canceled', 'interrupted'].includes(e.error)) toast('英語の音声を再生できませんでした。');
  };
  speechSynthesis.cancel();
  speechSynthesis.speak(sound);
}
function refreshList(reset = false) {
  if (reset) o.limit = 40;
  $('#items').innerHTML = ui.list(o);
}
function backup() {
  const { attempts, favorites, sessions } = o.data;
  const info = { format: 'fast-english-study', version: 1, book: o.id, attempts, favorites, sessions };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(info)], { type: 'application/json' }));
  a.download = 'astra-records-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function upload(file) {
  if (file.size > 16 * 1024 * 1024) throw Error('16MB以内のJSONを選択してください。');
  let raw;
  try {
    raw = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  } catch {
    throw Error('JSONを読み取れません。ファイルを確認してください。');
  }
  if (importing === 'restore') {
    if (raw?.book !== o.id || raw?.format !== 'fast-english-study' || raw?.version !== 1)
      throw Error('同じ教材から書き出した学習記録を選んでください。');
    const data = restore(raw, o.book);
    confirm(
      '記録を復元しますか？',
      `現在の記録と中断中の練習を、${fmt(data.attempts.length)}件の解答と${fmt(data.favorites.length)}件のお気に入りで置き換えます。`,
      '復元する',
      async () => {
        const updated = { ...o.data, ...data, quiz: null };
        await write({ ['study:' + o.id]: updated });
        o.data = updated;
        recalc();
        route('home');
        toast('記録を復元しました。');
      },
    );
    return;
  }
  const book = parseBook(raw),
    id = await fingerprint(book);
  const catalog = [{ id, name: file.name }, ...o.catalog.filter((entry) => entry.id !== id)];
  await write({ initialized: true, catalog, active: id, ['book:' + id]: book });
  o.catalog = catalog;
  await activate(id);
  route('home');
  toast(fmt(book.items.length) + '問を読み込みました。');
}
async function handle(b) {
  const { act, val, id } = b.dataset,
    s = o.data.settings,
    q = o.data.quiz;
  switch (act) {
    case 'home':
    case 'library':
      route(act);
      break;
    case 'close':
      close();
      break;
    case 'confirm': {
      const doIt = confirmAction;
      close();
      await doIt?.();
      break;
    }
    case 'goal':
      sheet(
        '1日の目標',
        ui.slider('target', o.prefs.goal, '目標の解答数'),
        btn('set-goal', '保存する', 'primary wide'),
      );
      break;
    case 'set-goal':
      o.prefs.goal = clamp($('#target').value);
      await write({ prefs: o.prefs });
      close();
      render();
      break;
    case 'type':
      s.type = val;
      save();
      render();
      break;
    case 'mode':
      mode();
      break;
    case 'use-mode':
      s.mode = val;
      close();
      save();
      render();
      break;
    case 'units':
      units();
      break;
    case 'unit-all':
    case 'unit-none':
      pendingUnits.clear();
      dialog.querySelectorAll('.checklist input').forEach((el) => {
        el.checked = act === 'unit-all';
        if (el.checked) pendingUnits.add(+el.value);
      });
      unitCount();
      break;
    case 'use-units':
      s.units = pendingUnits.size === o.book.units.length ? [] : [...pendingUnits];
      close();
      save();
      render();
      break;
    case 'minus':
    case 'plus': {
      const inp = b.closest('.counter').querySelector('input');
      counter(inp, Number(inp.value) + (act === 'minus' ? -1 : 1));
      if (inp.id === 'count') save();
      break;
    }
    case 'start':
      start(ui.poolOf(o));
      break;
    case 'newset': {
      const rows = ui.poolOf(o);
      if (rows.length) start(rows, q.style);
      else {
        route('home', true);
        toast('今の条件で出題できる問題はすべて終わりました。');
      }
      break;
    }
    case 'favorite':
    case 'due':
      review(act);
      break;
    case 'resume':
      route('quiz');
      break;
    case 'pause':
      route('home', true);
      break;
    case 'answer':
      answer(+val);
      break;
    case 'skip':
      answer(-1);
      break;
    case 'next':
      next();
      break;
    case 'repeat':
    case 'retry': {
      const items = q.responses
        .filter((a) => act === 'repeat' || a.outcome !== 'correct')
        .map((a) => o.book.byId.get(a.id));
      start(items, q.style, items.length);
      break;
    }
    case 'cards':
      start(ui.searchItems(o), 'card');
      break;
    case 'flip':
      q.flipped = true;
      save();
      render();
      break;
    case 'again':
      answer(-1, 'wrong');
      break;
    case 'known':
      answer(-1, 'correct');
      break;
    case 'star':
      star(id);
      break;
    case 'speak':
      speak(id);
      break;
    case 'detail':
      sheet('問題の詳細', ui.detail(o, id));
      break;
    case 'clear':
      Object.assign(o, blankSearch());
      render();
      break;
    case 'more':
      o.limit += 40;
      refreshList();
      break;
    case 'period':
      o.period = Number(val);
      render();
      break;
    case 'scope-list':
    case 'unit-list':
      Object.assign(o, blankSearch(), act === 'unit-list' ? { unit: 'u' + val } : { scope: val });
      route('library');
      break;
    case 'settings':
      settings();
      break;
    case 'about':
      sheet(
        '復習のしくみ',
        `<div class="about"><h3 class="section-label">今日の復習</h3><p>間違いと「わからない」はすぐに復習できます。正解すると、正解した日数に応じて次回までの間隔が1日、3日、7日、14日、30日と延びます。</p><h3 class="section-label">習得の目安</h3><p>2日以上にわたって3回連続で正解すると「習得済み」です。暗記カードの「覚えた」も正解として記録します。</p><h3 class="section-label">復習の範囲</h3><p>ホームの復習では教材全体から最大100問を選びます。範囲を限定するには練習メニューの学習状況を変更してください。</p></div>`,
      );
      break;
    case 'theme':
      o.prefs.theme = val;
      theme();
      await write({ prefs: o.prefs });
      settings();
      break;
    case 'books':
      books();
      break;
    case 'choose':
      await activate(val);
      await write({ active: val });
      route('home');
      break;
    case 'backup':
      backup();
      break;
    case 'restore':
    case 'import':
      importing = act;
      $('#upload').click();
      break;
  }
}

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || working || b.disabled) return;
  working = true;
  try {
    await handle(b);
  } catch (err) {
    error(err);
  } finally {
    working = false;
  }
});
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.type === 'range') counter(el, Number(el.value));
  if (el.id === 'search') {
    o.search = el.value;
    refreshList(true);
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'count') save();
  if (['kind', 'scope', 'unit'].includes(el.id)) {
    o[el.id] = el.value;
    refreshList(true);
  }
  if (el.type === 'checkbox') {
    if (el.checked) pendingUnits.add(+el.value);
    else pendingUnits.delete(+el.value);
    unitCount();
  }
  if (el.id === 'upload' && el.files[0] && !working) {
    working = true;
    try {
      await upload(el.files[0]);
    } catch (err) {
      error(err);
    } finally {
      working = false;
      el.value = '';
    }
  }
});
document.addEventListener('keydown', (e) => {
  if (o.view !== 'quiz' || dialog.open || e.repeat || e.metaKey || e.altKey || e.ctrlKey) return;
  const q = o.data.quiz;
  if (e.key === 'Escape') route('home', true);
  if (e.key === 'Enter' && q.responses[q.index] && !e.target.closest('.star,.sound,.qbar')) {
    e.preventDefault();
    next();
  }
  if (/^[1-4]$/.test(e.key) && q.style !== 'card') answer(Number(e.key) - 1);
});
function suspend() {
  if (clockStart !== null) {
    stop();
    save();
  }
}
window.addEventListener('pagehide', suspend);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
  else if (o.data) {
    if (o.stats.today !== day()) render();
    run();
  }
});
window.addEventListener('pageshow', () => {
  if (o.data) run();
});
window.addEventListener('hashchange', () => {
  if (o.data) route(location.hash.slice(1), false, true);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
setInterval(tick, 250);

async function boot() {
  const msg = await init();
  o.catalog = (await read('catalog')) || [];
  Object.assign(o.prefs, await read('prefs'));
  theme();
  await activate((await read('active')) || 'starter');
  route(location.hash.slice(1) || 'home', true);
  if (msg) toast(msg);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot().catch((e) => {
  app.innerHTML =
    '<div class="frame"><h2>起動できませんでした</h2><p>' +
    esc(e.message) +
    '</p><a href="./">もう一度試す</a></div>';
});
