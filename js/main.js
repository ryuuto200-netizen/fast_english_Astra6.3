import { prepareLinks, related } from './relations.js';
import { dailyItems } from './study.js';
import { installGlass, refreshGlass } from './glass.js';
import { chime, printRange, calendar, mergeRecords } from './extras.js';
import { practicePlan, buildPractice, trackAnswer, initialAnswers, scoped, savedState } from './study.js';
import { course, courseId, correctedDigest, reconcileCourse, linkSynonyms } from './course.js';
import {
  strategyMenu,
  formatMenu,
  panel,
  books,
  settings,
  toggleBranch,
  units,
  filterMenu,
  editUnits,
  searchUnits,
  selectedUnits,
  unitView,
} from './panels.js';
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
import * as ui from './ui.js';
const { esc, button: btn, fmt } = ui;
const $ = (q) => document.querySelector(q);
const app = $('#app'),
  dialog = $('#sheet'),
  notice = $('#notice');
const blankSearch = () => ({ scope: 'all', kind: 'all', search: '', libraryUnits: [], limit: 40 });
const o = { ...blankSearch(), period: 7, view: 'home', catalog: [], prefs: { goal: 20, theme: 'system' } };
let messageTimer,
  working = false,
  importing = '',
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
  document.documentElement.dataset.size = o.prefs.size || 'normal';
  const dark =
    o.prefs.theme === 'dark' ||
    (o.prefs.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name="theme-color"]').content = dark ? '#0f1729' : '#f5f8fd';
}
async function activate(id) {
  const custom = id === 'starter' ? null : await read('book:' + id);
  const raw = id === 'starter' ? starter : custom || (id === courseId ? course : null);
  const book = prepare(parseBook(custom && id === courseId ? reconcileCourse(raw) : raw));
  if (id === courseId) linkSynonyms(book);
  const data = (await read('study:' + id)) || fresh();
  prepareLinks(book, id === courseId);
  if (id === courseId && data.quiz && ['quiz', 'mock', 'contrast'].includes(data.quiz.style)) {
    for (const question of data.quiz.questions)
      for (const choice of question.choices || []) {
        if (book.byId.has(choice.id)) choice.text = book.byId.get(choice.id).japanese;
      }
  }
  data.presets ??= [];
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
  if (!dialog.open && clockStart === null && o.view === 'quiz' && !document.hidden && !o.data.quiz.finished)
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
  refreshGlass();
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
  panel(title, body, foot);
  if (dialog.querySelector('#target')) counter($('#target'), o.prefs.goal);
}
function confirm(title, text, label, action) {
  confirmAction = action;
  sheet(
    title,
    '<p>' + text + '</p>',
    btn('close', 'キャンセル', 'secondary') + btn('confirm', label, 'primary'),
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
    const n = practicePlan(o).available.length;
    $('#limit').hidden = n >= +input.value;
    $('[data-act="start"]').innerHTML = ui.startText(n, +input.value);
  }
}
function start(items, style = 'quiz', amount = o.data.settings.count, practice = false) {
  if (!items.length) {
    toast('対象の問題がありません。');
    return;
  }
  const begin = () => {
    if (o.view !== 'result' && o.data.returnQuiz) delete o.data.returnQuiz;
    o.data.quiz = practice ? buildPractice(o) : makeSession(o.book, items, amount, style, o.stats.records);
    save();
    route('quiz', o.view === 'result');
  };
  if ((o.data.quiz && !o.data.quiz.finished) || (o.data.returnQuiz && o.view !== 'result'))
    confirm(
      '新しく始めますか？',
      o.data.returnQuiz
        ? '元の練習と関連表現の練習を終了します。採点済みの記録は残ります。'
        : o.data.quiz.style === 'mock'
          ? '採点前の模擬テストは終了し、今回の解答は残りません。'
          : '中断中の練習は終了します。解答済みの記録は残ります。',
      '新しく始める',
      begin,
    );
  else begin();
}
function review(mode) {
  const rows = scoped(o, mode);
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
  start(rows);
}
function answer(choice, cardOutcome) {
  const q = o.data.quiz;
  if (o.view !== 'quiz' || q.finished || q.responses[q.index]) return;
  const item = q.questions[q.index];
  if (q.style === 'card' ? !q.flipped || !cardOutcome : choice !== -1 && !item.choices[choice]) return;
  stop();
  const outcome =
    cardOutcome || (choice === -1 ? 'skip' : item.choices[choice].id === item.id ? 'correct' : 'wrong');
  const attempt = {
    id: item.id,
    outcome,
    ms: Math.round(q.elapsed),
    time: Date.now(),
    ...(item.choices[choice]?.id ? { selected: item.choices[choice].id } : {}),
    ...(q.style !== 'card' ? { timed: true } : {}),
  };
  let gap;
  if (q.style !== 'mock') {
    gap = trackAnswer(o.data, o.book, attempt);
    o.data.attempts.push(attempt);
    if (o.prefs.sound) chime(outcome);
  }
  q.responses.push({ ...attempt, choice, gap });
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
    if (q.style === 'mock') {
      for (const a of q.responses) {
        trackAnswer(o.data, o.book, a);
        o.data.attempts.push({ ...a });
      }
      o.data.attempts.sort((a, b) => a.time - b.time);
      recalc();
    }
    q.finished = true;
    const first = initialAnswers(q);
    o.data.sessions.push({
      time: Date.now(),
      correct: first.filter((a) => a.outcome === 'correct').length,
      total: first.length,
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
    .english.replace(/[～〜…*]/g, ' ')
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
  const { attempts, favorites, sessions, presets, examDate, laps, settings } = o.data;
  const info = {
    notes: o.data.notes || {},
    format: 'fast-english-study',
    version: 1,
    book: o.id,
    attempts,
    favorites,
    sessions,
    presets,
    examDate,
    laps,
    settings,
  };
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
  if (['restore', 'merge'].includes(importing)) {
    if (raw?.book !== o.id || raw?.format !== 'fast-english-study' || raw?.version !== 1)
      throw Error('同じ教材から書き出した学習記録を選んでください。');
    const data = { ...restore(raw, o.book), ...savedState(raw, o.book) };
    if (importing === 'merge') {
      const merged = mergeRecords(o.data, data);
      confirm(
        '別端末の記録を追加しますか？',
        `解答を${merged.attempts.length - o.data.attempts.length}件追加します。重複するメモはこの端末を優先し、お気に入りは両方残します。`,
        '追加する',
        async () => {
          await write({ ['study:' + o.id]: merged });
          o.data = merged;
          recalc();
          route('home');
          toast('記録をまとめました。');
        },
      );
      return;
    }
    confirm(
      '記録を復元しますか？',
      `現在の学習データと中断中の練習を、${fmt(data.attempts.length)}件の解答と${fmt(data.favorites.length)}件のお気に入りを含むバックアップで置き換えます。`,
      '復元する',
      async () => {
        const updated = { ...o.data, ...data, quiz: null, returnQuiz: null };
        await write({ ['study:' + o.id]: updated });
        o.data = updated;
        recalc();
        route('home');
        toast('記録を復元しました。');
      },
    );
    return;
  }
  const book = parseBook(raw);
  const digest = await fingerprint(book);
  const id = digest === correctedDigest ? courseId : digest;
  const catalog = [{ id, name: file.name }, ...o.catalog.filter((entry) => entry.id !== id)];
  await write({ initialized: true, catalog, active: id, ['book:' + id]: book });
  o.catalog = catalog;
  await activate(id);
  route('home');
  toast(fmt(book.items.length) + '問を読み込みました。');
}
function changeUnits(list) {
  const s = o.data.settings;
  if (s.units.join(',') === list.join(',')) return;
  o.data.previousUnits = s.units;
  s.units = [...list];
}
let trail = [];
function showDetail() {
  stop();
  const id = trail.at(-1),
    from = trail.at(-2);
  sheet(from ? '表現を比較' : '問題の詳細', (from ? ui.comparison(o, id, from) : '') + ui.detail(o, id));
}
dialog.addEventListener('close', () => {
  if (!dialog.open && o.data) run();
});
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
    case 'format':
      formatMenu(o, b);
      break;
    case 'choose-format':
      s.format = val;
      close();
      save();
      render();
      break;
    case 'daily': {
      const items = dailyItems(o);
      start(items, 'quiz', items.length);
      break;
    }
    case 'notebook':
      Object.assign(o, blankSearch(), { scope: 'notebook', kind: s.type, libraryUnits: [...s.units] });
      route('library');
      break;
    case 'strategy':
      strategyMenu(o, b);
      break;
    case 'choose-strategy':
      s.strategy = val;
      close();
      save();
      render();
      break;
    case 'schedule':
      sheet(
        'テスト日',
        ui.examForm(o),
        btn('clear-date', '解除', 'secondary') + btn('save-date', '保存', 'primary'),
      );
      break;
    case 'clear-date':
    case 'save-date': {
      const date = $('#exam-date');
      if (act === 'save-date' && !date.reportValidity()) break;
      o.data.examDate = act === 'save-date' ? date.value : '';
      close();
      save();
      render();
      break;
    }
    case 'presets':
      sheet('出題範囲', ui.presets(o));
      break;
    case 'save-preset': {
      const name = $('#preset-name').value.trim();
      if (!name) {
        toast('範囲の名前を入力してください。');
        break;
      }
      if (o.data.presets.some((p) => p.name === name)) {
        toast('同じ名前が使われています。');
        break;
      }
      o.data.presets.unshift({ name, units: [...s.units] });
      await save();
      close();
      render();
      toast('出題範囲を保存しました。');
      break;
    }
    case 'delete-preset':
      confirm('保存した範囲を削除しますか？', esc(o.data.presets[+val].name), '削除する', () => {
        o.data.presets.splice(+val, 1);
        save();
        render();
        sheet('出題範囲', ui.presets(o));
      });
      break;
    case 'load-preset':
      changeUnits(val === 'prev' ? o.data.previousUnits : o.data.presets[+val].units);
      close();
      save();
      render();
      break;
    case 'type':
      s.type = val;
      save();
      render();
      break;
    case 'mode':
    case 'kind':
    case 'scope':
      filterMenu(o, b, act);
      break;
    case 'choose-mode':
      s.mode = val;
      close();
      save();
      render();
      break;
    case 'choose-kind':
    case 'choose-scope':
      o[act.slice(7)] = val;
      o.limit = 40;
      close();
      render();
      break;
    case 'units':
      units(o, o.prefs.unitView, b);
      break;
    case 'unit-toggle':
    case 'unit-all':
    case 'unit-view':
    case 'unit-search':
    case 'unit-range':
      editUnits(act, val);
      if (act === 'unit-view') {
        o.prefs.unitView = unitView();
        await write({ prefs: o.prefs });
      }
      break;
    case 'use-units': {
      const list = selectedUnits();
      if (o.view === 'library') {
        o.libraryUnits = list;
        o.limit = 40;
      } else {
        changeUnits(list);
        save();
      }
      close();
      render();
      break;
    }
    case 'minus':
    case 'plus': {
      const inp = b.closest('.counter').querySelector('input');
      counter(inp, Number(inp.value) + (act === 'minus' ? -1 : 1));
      if (inp.id === 'count') save();
      break;
    }
    case 'start':
      start(practicePlan(o).available, 'quiz', s.count, true);
      break;
    case 'newset': {
      const rows = q.strategy ? practicePlan(o).available : ui.poolOf(o);
      if (rows.length) start(rows, q.strategy ? q.style : 'quiz', s.count, !!q.strategy);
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
    case 'previous':
      stop();
      sheet('前の問題', ui.previous(o));
      break;
    case 'unsure': {
      const a = q.responses[q.index];
      a.unsure = !a.unsure;
      if (q.style !== 'mock') {
        const attempt = o.data.attempts.findLast((t) => t.id === a.id && t.time === a.time);
        if (attempt) attempt.unsure = a.unsure;
        recalc();
      }
      b.setAttribute('aria-pressed', a.unsure);
      toast(
        a.unsure
          ? q.style === 'mock'
            ? '採点後に苦手単語帳に追加します'
            : '苦手単語帳に追加しました'
          : '自信なしを解除しました',
      );
      save();
      break;
    }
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
      const items = initialAnswers(q)
        .filter((a) => act === 'repeat' || a.outcome !== 'correct')
        .map((a) => o.book.byId.get(a.id));
      start(items, q.style, items.length);
      break;
    }
    case 'practice-list': {
      const items = ui.searchItems(o);
      start(items, 'quiz', s.count);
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
      trail = [id];
      showDetail();
      break;
    case 'jump':
      if (!dialog.open || trail.at(-1) !== b.dataset.from) trail = [b.dataset.from];
      trail.push(id);
      showDetail();
      break;
    case 'back-detail':
      trail.pop();
      if (o.view === 'quiz' && trail.length === 1 && trail[0] === q.questions[q.index].id) close();
      else showDetail();
      break;
    case 'drill': {
      const { same, similar } = related(o.book, id);
      const rows = [o.book.byId.get(id), ...[...same, ...similar].map((y) => y.item)];
      stop();
      if (q && !q.finished && !o.data.returnQuiz) o.data.returnQuiz = q;
      o.data.quiz = makeSession(o.book, rows, rows.length, 'contrast', o.stats.records);
      o.data.quiz.drill = true;
      save();
      route('quiz', true);
      break;
    }
    case 'return-quiz':
      stop();
      o.data.quiz = o.data.returnQuiz;
      delete o.data.returnQuiz;
      save();
      route('quiz', true);
      break;
    case 'print':
      close();
      printRange(o.view === 'library' ? ui.searchItems(o) : scoped(o, 'all'));
      break;
    case 'remind':
      sheet(
        '学習リマインダー',
        '<label>毎日の学習時刻<input id="remind-time" type="time" value="19:00" required></label><p class="sub">通知付きの予定ファイルを保存します。カレンダーに読み込んで利用してください。</p>',
        btn('calendar', 'カレンダー用に保存', 'primary wide'),
      );
      break;
    case 'calendar':
      if ($('#remind-time').reportValidity()) calendar($('#remind-time').value);
      break;
    case 'sound-setting':
      o.prefs.sound = !o.prefs.sound;
      b.setAttribute('aria-checked', o.prefs.sound);
      if (o.prefs.sound) chime('correct');
      await write({ prefs: o.prefs });
      break;
    case 'size':
      o.prefs.size = val;
      theme();
      await write({ prefs: o.prefs });
      close();
      break;
    case 'clear':
      Object.assign(o, blankSearch());
      render();
      break;
    case 'more':
      o.limit += 40;
      refreshList();
      break;
    case 'measure':
      o.measure = val;
      render();
      break;
    case 'period':
      o.period = Number(val);
      render();
      break;
    case 'scope-list':
    case 'unit-list':
      Object.assign(o, blankSearch(), act === 'unit-list' ? { libraryUnits: [+val] } : { scope: val });
      route('library');
      break;
    case 'settings':
      settings(o, b);
      break;
    case 'about':
      sheet(
        '復習のしくみ',
        `<div class="about"><h3 class="section-label">今日の復習</h3><p>間違い・「わからない」・「自信なし」はすぐに復習できます。苦手単語帳には習得まで残ります。正解した日数に応じて1・3・7・14・30日後に復習します。4択で初見3秒以内の正解は3日後、8秒以上かかった正解や誤答直後の正解は翌日です。</p><h3 class="section-label">習得の目安</h3><p>2日以上にわたって3回連続で正解すると「習得済み」です。暗記カードの「覚えた」も正解として記録します。</p><h3 class="section-label">復習の範囲</h3><p>ホームの復習とお気に入りには、練習の教材種別・Unit・問題数が適用されます。苦手克服では「わからない」は3問、不正解は5問を挟んで一度だけ出し直します。残りが少ない場合は最後に出題します。</p></div>`,
      );
      break;
    case 'fold':
      toggleBranch(b);
      break;
    case 'theme':
      o.prefs.theme = val;
      theme();
      await write({ prefs: o.prefs });
      close();
      break;
    case 'books':
      books(o, b);
      break;
    case 'choose':
      await activate(val);
      await write({ active: val, fullCourseOffered: true });
      route('home');
      break;
    case 'backup':
      backup();
      break;
    case 'merge':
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
  if (el.dataset.note) {
    const notes = new Map(Object.entries(o.data.notes || {}));
    if (el.value) notes.set(el.dataset.note, el.value);
    else notes.delete(el.dataset.note);
    o.data.notes = Object.fromEntries(notes);
    save();
  }
  if (el.type === 'range') counter(el, Number(el.value));
  if (el.id === 'unit-query') searchUnits(el.value);
  if (el.id === 'search') {
    o.search = el.value;
    refreshList(true);
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target;
  if (el.id === 'count') save();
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
  if (
    e.key === 'Enter' &&
    q.responses[q.index] &&
    (!e.target.closest('button') || e.target.closest('[data-act=next]'))
  ) {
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
  const active = await read('active');
  let id = active || courseId;
  // Existing starters keep their records and unfinished practice on the starter shelf.
  // Respect an explicit course switch, custom books, and deep links to a live session.
  if (!(await read('fullCourseOffered')) && !['#quiz', '#result'].includes(location.hash)) {
    if (id === 'starter') id = courseId;
    await write({ active: id, fullCourseOffered: true });
  }
  await activate(id);
  route(location.hash.slice(1) || 'home', true);
  if (msg) toast(msg);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
installGlass();
let swipe;
app.addEventListener('pointerdown', (e) => {
  swipe = null;
  if (
    e.isPrimary &&
    o.view === 'quiz' &&
    o.data.quiz.responses[o.data.quiz.index] &&
    !e.target.closest('input,summary,textarea') &&
    e.clientX > 25
  )
    swipe = { x: e.clientX, y: e.clientY, at: e.timeStamp, id: e.pointerId };
});
app.addEventListener('pointercancel', () => (swipe = null));
app.addEventListener('pointerup', (e) => {
  if (swipe?.id !== e.pointerId) return;
  const d = swipe;
  swipe = null;
  if (o.view !== 'quiz' || e.timeStamp - d.at > 850 || Math.abs(e.clientY - d.y) > 55) return;
  if (d.x - e.clientX > 75) {
    e.preventDefault();
    next();
  } else if (e.clientX - d.x > 75) $('[data-act="previous"]')?.click();
});
boot().catch((e) => {
  app.innerHTML =
    '<div class="frame"><h2>起動できませんでした</h2><p>' +
    esc(e.message) +
    '</p><a href="./">もう一度試す</a></div>';
});
