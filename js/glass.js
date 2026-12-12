// The lens renders a second, clipped copy of the labels. No screenshot or
// DOM capture is required. A capsule distance field bends just its rim.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tracks = '.nav-track,.segments,.unit-layout';
const sheet = document.getElementById('sheet');
let pending,
  drag,
  hover,
  lite = false,
  consumed = false;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const hit = (e) => document.elementFromPoint(e.clientX, e.clientY);
const maps = new Map();
function refraction(w, h) {
  const key = w + 'x' + h;
  if (maps.has(key)) return maps.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const map = ctx.createImageData(w, h),
    r = h / 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x - clamp(x, r, w - r),
        dy = y - r,
        len = Math.hypot(dx, dy);
      const edge = clamp((len - r + 10) / 10, 0, 1) ** 2;
      const k = (y * w + x) * 4;
      map.data[k] = 128 - (125 * edge * dx) / r;
      map.data[k + 1] = 128 - (125 * edge * dy) / r;
      map.data[k + 3] = 255;
    }
  ctx.putImageData(map, 0, 0);
  const url = canvas.toDataURL();
  if (maps.size > 20) maps.clear();
  maps.set(key, url);
  return url;
}
function opticalLayer(d) {
  const { box, buttons, w, h, rect } = d;
  const lens = document.createElement('div');
  lens.className = 'lens';
  lens.setAttribute('aria-hidden', 'true');
  lens.inert = true;
  const map = !lite && !reduced.matches ? refraction(w, h) : null;
  if (map)
    lens.innerHTML = `<svg width="0" height="0" style="position:absolute"><defs>
    <filter id="bend" color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
      <feImage href="${map}" result="lens" preserveAspectRatio="none"/>
      <feDisplacementMap in="SourceGraphic" in2="lens" scale="18" xChannelSelector="R" yChannelSelector="G" result="outer"/>
      <feFlood flood-color="#ff855c" result="warm"/>
      <feComposite in="warm" in2="outer" operator="in" result="warmEdge"/>
      <feDisplacementMap in="SourceGraphic" in2="lens" scale="8" xChannelSelector="R" yChannelSelector="G" result="inner"/>
      <feFlood flood-color="#19cee7" result="cool"/>
      <feComposite in="cool" in2="inner" operator="in" result="coolEdge"/>
      <feDisplacementMap in="SourceGraphic" in2="lens" scale="13" xChannelSelector="R" yChannelSelector="G" result="body"/>
      <feMerge><feMergeNode in="coolEdge"/><feMergeNode in="warmEdge"/><feMergeNode in="body"/></feMerge>
    </filter></defs></svg>`;
  const surface = document.createElement('div');
  surface.className = 'optics';
  if (map) surface.style.filter = 'url(#bend)';
  const strip = document.createElement('div');
  strip.className = 'optical-strip';
  for (const b of buttons) {
    const a = b.getBoundingClientRect(),
      c = document.createElement('span'),
      st = getComputedStyle(b);
    c.innerHTML = b.innerHTML;
    Object.assign(c.style, {
      left: a.left - rect.left + 'px',
      width: a.width + 'px',
      fontSize: st.fontSize,
      fontWeight: '700',
      gap: st.gap,
      flexDirection: st.flexDirection,
    });
    const svg = c.querySelector('svg');
    if (svg) {
      const size = b.querySelector('svg').getBoundingClientRect();
      svg.style.width = size.width + 'px';
      svg.style.height = size.height + 'px';
    }
    strip.append(c);
  }
  surface.append(strip);
  lens.append(surface);
  Object.assign(lens.style, { width: w + 'px', height: h + 'px' });
  box.classList.add('sliding');
  box.append(lens);
  d.lens = lens;
  d.strip = strip;
}
function frame(now) {
  const d = drag;
  if (!d || !d.box.isConnected) return;
  d.raf = null;
  const elapsed = Math.max(8, now - d.last);
  if (elapsed > 34 && ++d.slow > 3) {
    lite = true;
    d.strip.parentNode.style.filter = 'none';
  }
  const speed = clamp((d.x - d.prev) / elapsed, -2, 2);
  d.last = now;
  d.prev = d.x;
  const goal = reduced.matches ? 0 : Math.abs(speed);
  d.stretch += (goal - d.stretch) * 0.43;
  const stretch = d.stretch;
  const x = d.x - d.w / 2;
  d.lens.style.transform = `translate3d(${x}px,-50%,0) scale(${1 + stretch * 0.105},${1 - stretch * 0.05})`;
  d.strip.style.transformOrigin = d.x + 'px center';
  d.strip.style.transform = `translate3d(${-x}px,0,0) scale(${reduced.matches ? 1 : 1.105})`;
  if (stretch > 0.015) d.raf = requestAnimationFrame(frame);
}
function move(e) {
  const d = drag;
  if (!d || d.id !== e.pointerId) return;
  d.x = clamp(e.clientX - d.rect.left, d.centers[0], d.centers.at(-1));
  d.i = d.centers.reduce((best, c, j) => (Math.abs(d.x - c) < Math.abs(d.x - d.centers[best]) ? j : best), 0);
  if (!d.raf) d.raf = requestAnimationFrame(frame);
}
function start(e) {
  if (!e.isPrimary || e.button !== 0) return;
  const box = e.target.closest(tracks);
  if (!box || drag || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const buttons = [...box.querySelectorAll(':scope > button,:scope > a')];
  const rect = box.getBoundingClientRect();
  const centers = buttons.map((b) => b.getBoundingClientRect().left - rect.left + b.offsetWidth / 2);
  const i = Math.max(
    0,
    buttons.findIndex((b) => b.matches('[aria-current],[aria-pressed=true]')),
  );
  drag = {
    box,
    buttons,
    id: e.pointerId,
    centers,
    rect,
    i,
    w: Math.round(buttons[i].offsetWidth + 6),
    h: Math.round(buttons[i].offsetHeight + (reduced.matches ? 0 : 12)),
    prev: centers[i],
    stretch: 0,
    last: performance.now(),
    slow: 0,
  };
  box.setPointerCapture(e.pointerId);
  opticalLayer(drag);
  move(e);
  cancelAnimationFrame(drag.raf);
  frame(performance.now());
  if (e.pointerType === 'mouse') e.preventDefault();
}
function finish(e, cancel = false) {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag;
  consumed = true;
  drag = null;
  cancelAnimationFrame(d.raf);
  d.box.classList.remove('sliding');
  d.lens.remove();
  const target = d.buttons[d.i];
  if (cancel || Math.abs(e.clientY - d.rect.top - d.rect.height / 2) > 80) return;
  pending = { cls: d.box.classList[0], x: d.x, at: performance.now() };
  target.click();
  if (d.box.isConnected && !target.matches('a:not([aria-current])')) refreshGlass();
}
export function refreshGlass() {
  if (!pending || performance.now() - pending.at > 350 || reduced.matches) return;
  for (const t of document.querySelectorAll('.' + pending.cls)) {
    const cur = t.querySelector('[aria-pressed=true],[aria-current]');
    if (!cur) continue;
    const delta = pending.x - (cur.offsetLeft + cur.offsetWidth / 2);
    cur.animate(
      [
        { transform: `translateX(${delta * 0.3}px) scale(1.13,1.23)` },
        { transform: 'scale(.97,.96)', offset: 0.64 },
        { transform: 'none' },
      ],
      { duration: 320, easing: 'ease-out' },
    );
  }
  pending = null;
}
function light(el, y) {
  const list = el.parentElement.closest('.pop-items'),
    r = el.getBoundingClientRect(),
    b = list.getBoundingClientRect();
  let glow = list.querySelector('.glow');
  if (!glow) {
    glow = document.createElement('div');
    glow.className = 'glow';
    list.append(glow);
  }
  const off = clamp((y - r.top - r.height / 2) * 0.25, -6, 6);
  glow.style.transform = `translate3d(${r.left - b.left}px,${r.top - b.top + list.scrollTop + off}px,0)`;
  glow.style.width = r.width + 'px';
  glow.style.height = r.height + 'px';
  glow.style.opacity = 1;
  sheet.style.setProperty('--shine', clamp(((y - b.top) / b.height) * 100, 0, 100) + '%');
}
function dim() {
  const glow = sheet.querySelector('.glow');
  if (glow) glow.style.opacity = 0;
  sheet.classList.remove('pressed');
  clearTimeout(hover?.timer);
  hover = null;
}
export function installGlass() {
  // A touch release can synthesize a second click on the page underneath
  // a dismissed menu. Suppress only that sequence, never a fresh tap or key.
  document.addEventListener(
    'pointerdown',
    () => {
      consumed = false;
    },
    true,
  );
  document.addEventListener(
    'click',
    (e) => {
      if (!consumed || !e.isTrusted || !e.detail) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      consumed = false;
    },
    true,
  );
  document.addEventListener('pointerdown', start);
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerup', (e) => finish(e));
  document.addEventListener('pointercancel', (e) => finish(e, true));
  document.addEventListener('dragstart', (e) => {
    if (e.target.closest(tracks)) e.preventDefault();
  });
  sheet.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.pop-row,.shortcut');
    if (!b || !e.isPrimary || e.button !== 0) return;
    const list = b.closest('.pop-items');
    hover = { id: e.pointerId, list, first: b, slide: list.classList.contains('slide-menu') };
    if (hover.slide) list.setPointerCapture(e.pointerId);
    sheet.classList.add('pressed');
    light(b, e.clientY);
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!hover && e.pointerType !== 'mouse') return;
    const el = hit(e)?.closest('.pop-row,.shortcut');
    if (el) light(el, e.clientY);
    if (hover?.slide && el !== hover.last) {
      clearTimeout(hover.timer);
      hover.last = el;
      if (el?.matches('[data-act=fold][aria-expanded=false]')) {
        hover.timer = setTimeout(() => {
          if (hover?.last !== el || !el.isConnected) return;
          hover.expanded = el;
          el.click();
        }, 320);
      }
    }
  });
  sheet.addEventListener('pointerleave', () => {
    if (!hover) dim();
  });
  sheet.addEventListener('pointercancel', dim);
  sheet.addEventListener('close', dim);
  sheet.addEventListener('pointerup', (e) => {
    if (hover?.id !== e.pointerId) return;
    const slide = hover.slide;
    const b = hit(e)?.closest('.pop-row,.shortcut');
    const expanded = hover.expanded;
    dim();
    if (slide) {
      consumed = true;
      if (b !== expanded) b?.click();
    }
  });
  const shrink = () => {
    if (scrollY > 50) document.documentElement.classList.add('compact');
    else if (scrollY < 15) document.documentElement.classList.remove('compact');
  };
  window.addEventListener('scroll', shrink, { passive: true });
  shrink();
}
