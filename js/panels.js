import { formats, strategies, unitProgress } from './study.js';
import { icon as i } from './icons.js';
import { types, modes, folded } from './engine.js';
import { button as btn, ico, esc, fmt, searchItems, poolOf } from './ui.js';
import { makePicker, spanText } from './ranges.js';
import { courseId } from './course.js';

const dialog = document.querySelector('#sheet');
const find = (q) => dialog.querySelector(q);
let anchor, picker;
const coords = () =>
  window.visualViewport || { offsetLeft: 0, offsetTop: 0, width: innerWidth, height: innerHeight };
function place() {
  if (!dialog.open) return;
  const { width, height, offsetLeft, offsetTop } = coords();
  const pad = 12;
  dialog.style.setProperty('--usable', height - 2 * pad + 'px');
  const w = dialog.offsetWidth,
    h = dialog.offsetHeight;
  const left = offsetLeft + pad,
    right = offsetLeft + width - w - pad;
  const top = offsetTop + pad,
    bottom = offsetTop + height - h - pad;
  let x = (left + right) / 2,
    y = (top + bottom) / 2;
  if (dialog.classList.contains('pop') && anchor?.isConnected) {
    const r = anchor.getBoundingClientRect();
    x = r.left + r.width / 2 < offsetLeft + width / 2 ? r.left : r.right - w;
    const below = r.bottom + 7,
      above = r.top - h - 7;
    y =
      below <= bottom
        ? below
        : above >= top
          ? above
          : Math.abs(below - bottom) <= Math.abs(above - top)
            ? bottom
            : top;
    dialog.style.transformOrigin =
      (r.left + r.width / 2 < x + w / 2 ? 'left' : 'right') + ' ' + (y >= r.top ? 'top' : 'bottom');
  } else dialog.style.transformOrigin = 'center';
  dialog.style.left = Math.round(Math.max(left, Math.min(x, right))) + 'px';
  dialog.style.top = Math.round(Math.max(top, Math.min(y, bottom))) + 'px';
}
window.addEventListener('resize', place);
window.visualViewport?.addEventListener('resize', place);
window.visualViewport?.addEventListener('scroll', place);
new ResizeObserver(place).observe(dialog);

function show(title, markup, style, b) {
  if (!dialog.open) {
    anchor = b || document.activeElement;
    if (anchor?.matches('[aria-haspopup="dialog"]')) anchor.setAttribute('aria-expanded', 'true');
  }
  dialog.className = style;
  dialog.innerHTML = markup;
  dialog.removeAttribute('aria-labelledby');
  dialog.setAttribute('aria-label', title);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  place();
  if (dialog.classList.contains('pop')) {
    const rows = find('.pop-items');
    rows.classList.toggle('slide-menu', rows.scrollHeight <= rows.clientHeight + 1);
  }
  find('[data-focus]')?.focus({ preventScroll: true });
}
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  anchor?.removeAttribute('aria-expanded');
  anchor = null;
  picker = null;
});
export function panel(title, body, foot = '') {
  show(
    title,
    `<div class="row sheethead"><h2 data-focus tabindex="-1">${title}</h2>${ico('close', 'x', '閉じる')}</div>
    <div class="sheetbody">${body}</div><div role="status" class="message"></div>${foot ? '<div class="sheetfoot">' + foot + '</div>' : ''}`,
    'floating',
  );
}
const divider = '<hr>';
function menu(b, title, rows, extra = '') {
  show(
    title,
    `<div class="pop-items" tabindex="-1" data-focus>${rows}</div><div class="message" role="status"></div>`,
    'pop ' + extra,
    b,
  );
}
dialog.addEventListener('keydown', (e) => {
  if (!dialog.classList.contains('pop') || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const items = Array.from(dialog.querySelectorAll('button:not(:disabled)'));
  const idx = items.indexOf(document.activeElement);
  const start = e.key === 'Home' || (idx < 0 && e.key === 'ArrowDown');
  const end = e.key === 'End' || (idx < 0 && e.key === 'ArrowUp');
  items[
    start
      ? 0
      : end
        ? items.length - 1
        : (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
  ]?.focus();
});

function option(act, label, { val = '', active, icon, count, hint, more = false } = {}) {
  const radio = active !== undefined;
  return btn(
    act,
    `${radio ? '<span class="tick">' + (active ? i('check', 19) : '') + '</span>' : ''}
    ${icon ? i(icon, 20) : ''}<span class="caption">${esc(label)}${hint ? '<small>' + esc(hint) + '</small>' : ''}</span>
    ${count !== undefined ? '<small>' + fmt(count) + '問</small>' : ''}${more ? i('chevron-right', 15) : ''}`,
    'pop-row',
    `data-val="${esc(val)}" ${radio ? 'aria-pressed="' + active + '"' : ''}`,
  );
}
const studyIcons = {
  all: 'layers',
  due: 'rotate-ccw',
  review: 'circle-dashed',
  notebook: 'book-marked',
  favorite: 'bookmark',
  new: 'sparkles',
  unmastered: 'book-open',
  learning: 'pencil',
  mastered: 'graduation-cap',
};
export function filterMenu(o, b, which) {
  const choices = which === 'kind' ? types : which === 'scope' ? { ...modes, learning: '学習中' } : modes;
  const home = which === 'mode';
  const active = home ? o.data.settings.mode : o[which];
  const rows = Object.entries(choices)
    .map(([key, title]) => {
      const n = home
        ? poolOf(o, { ...o.data.settings, mode: key }).length
        : searchItems({ ...o, [which]: key }).length;
      return (
        (which !== 'kind' && ['due', 'new'].includes(key) ? divider : '') +
        option('choose-' + which, title, {
          active: key === active,
          val: key,
          count: n,
          icon: studyIcons[key] || { idiom: 'book-open', grammar: 'pencil' }[key],
        })
      );
    })
    .join('');
  menu(b, which === 'kind' ? '種類' : '学習状況', rows, 'filters-pop');
}

export function formatMenu(o, b) {
  const current = o.data.settings.format || 'quiz';
  menu(
    b,
    '問題形式',
    Object.entries(formats)
      .map(([val, [label, hint, icon]]) =>
        option('choose-format', label, { val, active: val === current, icon, hint }),
      )
      .join(''),
    'strategy-menu',
  );
}
export function strategyMenu(o, b) {
  const active = o.data.settings.strategy || 'lap';
  menu(
    b,
    '出題モード',
    Object.entries(strategies)
      .map(([val, [label, hint, icon]]) =>
        option('choose-strategy', label, { val, active: val === active, icon, hint }),
      )
      .join(''),
    'strategy-menu',
  );
}
export function books(o, b) {
  const all = [
    { id: courseId, name: '英熟語・英文法', info: 'Unit 1〜74  ·  1,084問' },
    { id: 'starter', name: 'スターター', info: 'Unit 1〜10  ·  100問' },
    ...o.catalog.filter((x) => x.id !== courseId),
  ];
  menu(
    b,
    '教材を選ぶ',
    all
      .map(({ id, name, info }) => option('choose', name, { val: id, active: id === o.id, hint: info }))
      .join('') +
      divider +
      option('import', '教材を追加', { icon: 'upload' }),
    'books-pop',
  );
}
function fold(label, icon, body) {
  return `<div class="branch">${option('fold', label, { icon, more: true }).replace('<button ', '<button aria-expanded="false" ')}<div class="folded" inert><div>${body}</div></div></div>`;
}
export function settings(o, b) {
  const themes = [
    ['system', '自動', 'monitor'],
    ['light', 'ライト', 'sun'],
    ['dark', 'ダーク', 'moon'],
  ];
  const sizes = [
    ['normal', '標準'],
    ['large', '大きめ'],
    ['xl', '特大'],
  ];
  const choice = (act, values, current) =>
    values.map(([val, label, icon]) => option(act, label, { val, icon, active: val === current })).join('');
  const quick = (act, icon, label) => btn(act, i(icon, 20) + '<span>' + label + '</span>', 'shortcut');
  menu(
    b,
    '設定',
    '<div class="shortcuts">' +
      quick('goal', 'target', '目標') +
      quick('remind', 'timer', '通知') +
      quick('print', 'download', '印刷・PDF') +
      '</div>' +
      divider +
      fold('外観', 'sun', choice('theme', themes, o.prefs.theme)) +
      fold('問題の文字サイズ', 'pencil', choice('size', sizes, o.prefs.size || 'normal')) +
      btn(
        'sound-setting',
        i('volume-2', 20) + '<span class="caption">解答の効果音</span><span class="switch"></span>',
        'pop-row',
        `role="switch" aria-checked="${!!o.prefs.sound}"`,
      ) +
      divider +
      option('books', '教材を選ぶ', { icon: 'book-marked', more: true }) +
      option('import', '教材を追加', { icon: 'upload' }) +
      option('about', '復習のしくみ', { icon: 'circle-help', more: true }) +
      divider +
      fold(
        '記録の移行・保存',
        'download',
        option('backup', '記録を書き出す', { icon: 'download' }) +
          option('merge', '別端末の記録を追加', { icon: 'plus' }) +
          option('restore', '記録を復元する', { icon: 'upload' }),
      ),
    'settings-pop',
  );
}

export function toggleBranch(trigger) {
  const open = trigger.getAttribute('aria-expanded') !== 'true';
  for (const el of dialog.querySelectorAll('.branch>button')) {
    const active = el === trigger && open;
    el.setAttribute('aria-expanded', active);
    el.nextElementSibling.inert = !active;
  }
  const list = find('.pop-items');
  list.classList.remove('slide-menu');
  setTimeout(() => {
    if (!trigger.isConnected) return;
    list.classList.toggle('slide-menu', list.scrollHeight <= list.clientHeight + 1);
    if (open && trigger.parentElement.getBoundingClientRect().bottom > list.getBoundingClientRect().bottom)
      list.scrollTop +=
        trigger.parentElement.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
  }, 320);
}
export function units(o, view = 'grid', trigger) {
  const library = o.view === 'library';
  const rows = [...o.book.units].sort((a, b) => a.unit - b.unit);
  const current = library ? o.libraryUnits : o.data.settings.units;
  const selection = makePicker(rows, current);
  const pool = library
    ? searchItems({ ...o, libraryUnits: [] })
    : poolOf(o, { ...o.data.settings, units: [] });
  const counts = new Map();
  for (const x of pool) counts.set(x.unit, (counts.get(x.unit) || 0) + 1);
  picker = {
    progress: unitProgress(o.book.items, o.stats.records),
    rows,
    selection,
    library,
    view,
    counts,
    range: false,
    last: null,
    query: '',
  };
  const gridButton = btn('unit-view', i('layout-grid', 19), '', 'data-val="grid" aria-label="番号で表示"');
  const listButton = btn('unit-view', i('list', 20), '', 'data-val="list" aria-label="タイトルで表示"');
  show(
    'Unitを選択',
    `<div class="unit-heading"><h2 data-focus tabindex="-1">Unitを選択</h2>
    <div class="unit-layout">${gridButton}${listButton}</div>${ico('close', 'x', '閉じる')}</div>
    <div class="unit-tools">
      ${btn('unit-all', 'すべて')}
      ${btn('unit-range', '範囲指定')}
      ${ico('unit-search', 'search', 'Unitを検索')}
    </div>
    <label class="unit-search" hidden>${i('search', 18)}<input type="search" id="unit-query" aria-label="Unitを検索" placeholder="番号・タイトルで検索" autocomplete="off"></label>
    <div class="legend"><span data-state="new">未学習</span><span data-state="learning">学習中</span><span data-state="review">要復習</span><span data-state="mastered">習得済み</span></div>
    <div class="unit-body"></div>
    <div class="unit-bottom"><div role="status" id="unit-summary"></div>${btn('use-units', '決定', 'primary')}</div>
    <div class="message" role="status"></div>`,
    'picker',
    trigger,
  );
  dialog.classList.toggle('many-units', rows.length > 35);
  drawUnits();
  enableSwipe(find('.unit-body'));
  place();
}
function drawUnits() {
  const { rows, view, query, counts } = picker;
  const box = find('.unit-body');
  const list = view === 'list' || !!query;
  box.className = 'unit-body ' + (list ? 'unit-list' : 'unit-grid');
  const search = folded(query);
  const visible = rows.filter(
    (r) =>
      !search ||
      (/^\d+$/.test(search)
        ? r.unit === Number(search)
        : folded('Unit ' + r.unit + ' ' + r.title).includes(search)),
  );
  box.innerHTML =
    visible
      .map(({ unit, title }) => {
        const u = picker.progress.get(unit) || { mastered: 0, total: 0, state: 'new' };
        const progress = '習得 ' + u.mastered + '/' + u.total;
        const label = list
          ? ''
          : `aria-label="Unit ${unit} ${esc(title)} ${counts.get(unit) || 0}問 ${progress}"`;
        const text = list
          ? `<span class="unit-num">${unit}</span> <span>${esc(title)}</span> <small>${counts.get(unit) || 0}問<br>${progress}</small>`
          : unit;
        return btn(
          'unit-toggle',
          text,
          'unit-cell',
          `data-state="${u.state}" data-val="${unit}" title="${esc(title)} · ${progress}" ${label}`,
        );
      })
      .join('') || '<p class="sub">該当するUnitがありません。</p>';
  box.scrollTop = 0;
  paintUnits();
  const target = picker.last || picker.selection.value()[0];
  if (!query && target)
    find(`[data-act="unit-toggle"][data-val="${target}"]`)?.scrollIntoView({ block: 'nearest' });
}
function paintUnits() {
  const { selection: s, rows, counts, range, last, view, query } = picker;
  const current = s.value(),
    all = !current.length,
    start = s.first;
  for (const key of ['grid', 'list'])
    find(`[data-act="unit-view"][data-val="${key}"]`).setAttribute(
      'aria-pressed',
      key === (query ? 'list' : view),
    );
  find('[data-act="unit-all"]').setAttribute('aria-pressed', all && !range);
  find('[data-act="unit-range"]').setAttribute('aria-pressed', range);
  find('[data-act="unit-search"]').setAttribute('aria-pressed', !find('.unit-search').hidden);
  for (const el of dialog.querySelectorAll('.unit-cell')) {
    const n = Number(el.dataset.val);
    el.setAttribute('aria-pressed', start !== null ? n === start : !all && s.selected.has(n));
  }
  const n = (all ? rows.map((u) => u.unit) : current).reduce((sum, num) => sum + (counts.get(num) || 0), 0);
  const label = all ? '全' + rows.length + ' Unit' : 'Unit ' + spanText(current);
  const single = current.length === 1 && picker.progress.get(current[0]);
  const title = single ? `習得 ${single.mastered}/${single.total}問` : '';
  const heading = range ? (start === null ? '最初の番号を選択' : 'Unit ' + start + ' からどこまで？') : label;
  const info = range
    ? '開始と終了の2か所をタップ'
    : fmt(n) +
      '問' +
      (title
        ? ' ・ ' + title
        : all
          ? view === 'list' || query
            ? ' ・ タップして選択'
            : ' ・ タップ・なぞって選択'
          : '');
  find('#unit-summary').innerHTML = `<b>${esc(heading)}</b><span>${esc(info)}</span>`;
  find('[data-act="use-units"]').disabled = range;
}
function clearQuery() {
  picker.query = '';
  find('#unit-query').value = '';
  find('.unit-search').hidden = true;
}
export function searchUnits(query) {
  picker.query = query;
  drawUnits();
}
export function editUnits(act, val) {
  const p = picker;
  switch (act) {
    case 'unit-all':
      p.range = false;
      p.last = null;
      p.selection.reset();
      clearQuery();
      drawUnits();
      return;
    case 'unit-range':
      p.range = !p.range;
      p.selection.cancelRange();
      break;
    case 'unit-search': {
      const label = find('.unit-search');
      if (label.hidden) {
        label.hidden = false;
        find('#unit-query').focus();
      } else {
        clearQuery();
        drawUnits();
      }
      break;
    }
    case 'unit-view':
      clearQuery();
      p.view = val;
      drawUnits();
      return;
    case 'unit-toggle':
      p.selection.toggle(+val, p.range);
      p.last = +val;
      if (p.range && p.selection.first === null) p.range = false;
      if (p.query) {
        find('#unit-query').blur();
        clearQuery();
        drawUnits();
        return;
      }
      break;
  }
  paintUnits();
}
export const selectedUnits = () => picker.selection.value();
export const unitView = () => picker.view;

// Native vertical scrolling remains available when the grid exceeds the viewport.
function enableSwipe(box) {
  let drag = null;
  let blockClick = false;
  const layout = () => box.classList.toggle('fits', box.scrollHeight <= box.clientHeight + 1);
  const observer = new ResizeObserver(layout);
  observer.observe(box);
  dialog.addEventListener('close', () => observer.disconnect(), { once: true });
  box.addEventListener('pointerdown', (e) => {
    blockClick = false;
    const cell = e.target.closest('.unit-cell');
    if (!cell || !box.classList.contains('unit-grid') || !e.isPrimary || e.button !== 0) return;
    drag = {
      from: +cell.dataset.val,
      pointer: e.pointerId,
      original: picker.selection.value(),
      start: picker.selection.first,
      range: picker.range,
    };
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('.unit-cell');
    if (!cell || !box.contains(cell)) return;
    const to = +cell.dataset.val;
    if (to === drag.to || (!drag.to && to === drag.from)) return;
    box.setPointerCapture(e.pointerId);
    drag.to = to;
    picker.range = false;
    picker.last = to;
    picker.selection.reset();
    picker.selection.toggle(drag.start ?? drag.from, true);
    picker.selection.toggle(to, true);
    paintUnits();
  });
  box.addEventListener('pointerup', (e) => {
    if (drag?.pointer !== e.pointerId) return;
    blockClick = !!drag.to;
    drag = null;
  });
  box.addEventListener('pointercancel', () => {
    if (drag?.to && picker) {
      picker.selection = makePicker(picker.rows, drag.original);
      picker.range = drag.range;
      if (drag.start !== null) picker.selection.toggle(drag.start, true);
      paintUnits();
    }
    drag = null;
  });
  box.addEventListener(
    'click',
    (e) => {
      if (blockClick && e.detail) {
        e.stopPropagation();
        blockClick = false;
      }
    },
    true,
  );
}
