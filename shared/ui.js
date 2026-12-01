// Small helpers shared by both apps.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const rid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const SYMBOL = { EUR: '€', USD: '$', GBP: '£' };
export function eur(n) {
  const cur = (globalThis.GEWY_CONFIG && globalThis.GEWY_CONFIG.currency) || 'EUR';
  const v = Math.round((+n || 0) * 100) / 100;
  const s = Number.isInteger(v) ? String(v) : v.toFixed(2);
  return (SYMBOL[cur] || cur + ' ') + s;
}

export function ago(ts, lang = 'en') {
  if (!ts) return '';
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  const el = lang === 'el';
  if (s < 60) return el ? 'τώρα' : 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return el ? `${m} λ πριν` : `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return el ? `${h} ώ πριν` : `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 14) return el ? `${d} μ πριν` : `${d}d ago`;
  return new Date(ts).toLocaleDateString(el ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'short' });
}

export function toast(msg, ms = 2800) {
  let box = $('#toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  while (box.children.length >= 3) box.firstChild.remove(); // never stack more than 3
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 400);
}

// Bottom sheet. Returns { el, close }. Any element with [data-close] closes it.
// { page: true, from: element } opens it as a full page that grows out of the tapped card
// (and shrinks back into it on close) using the browser's View Transitions.
// Remember where the last tap happened, so a menu/sheet can grow out of the button that opened it.
let lastTap = null;
if (typeof document !== 'undefined') document.addEventListener('pointerdown', (e) => { lastTap = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
const canVT = () => !!document.startViewTransition && !(matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
export function sheet(html, { full = false, onClose, locked = false, page = false, from = null } = {}) {
  const back = document.createElement('div');
  back.className = 'sheet-back' + (page ? ' pg' : '');
  back.innerHTML = `<div class="sheet${full ? ' full' : ''}${page ? ' pgs' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  const hero = () => back.querySelector('[data-vt]');
  const attach = () => {
    document.body.appendChild(back);
    document.body.classList.add('noscroll');
  };
  const vt = page && canVT();
  const setOrigin = () => {
    const sh = back.firstElementChild;
    if (!sh || page || !lastTap || Date.now() - lastTap.t > 700) return;
    if (matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const w = sh.offsetWidth, h = sh.offsetHeight;
    const left = (innerWidth - w) / 2, top = innerHeight - h;
    sh.style.setProperty('--ox', Math.round(lastTap.x - left) + 'px');
    sh.style.setProperty('--oy', Math.round(lastTap.y - top) + 'px');
    sh.classList.add('pop');
  };
  if (vt) {
    if (from) from.style.viewTransitionName = 'pimg';
    const tr = document.startViewTransition(() => {
      if (from) from.style.viewTransitionName = '';
      attach();
      back.classList.add('in');
      const h = hero(); if (h) h.style.viewTransitionName = 'pimg';
    });
    tr.finished.finally(() => { const h = hero(); if (h) h.style.viewTransitionName = ''; });
  } else {
    attach();
    setOrigin();
    requestAnimationFrame(() => requestAnimationFrame(() => back.classList.add('in')));
  }
  let closed = false;
  const done = () => {
    back.remove();
    if (!$('.sheet-back')) document.body.classList.remove('noscroll');
    document.dispatchEvent(new CustomEvent('gewy:sheetclosed'));
  };
  const close = () => {
    if (closed) return;
    closed = true;
    if (vt) {
      const h = hero(); if (h) h.style.viewTransitionName = 'pimg';
      const tr = document.startViewTransition(() => {
        if (from && from.isConnected) from.style.viewTransitionName = 'pimg';
        done();
      });
      tr.finished.finally(() => { if (from) from.style.viewTransitionName = ''; });
    } else {
      back.classList.remove('in');
      setTimeout(done, 200);
    }
    onClose && onClose();
  };
  back.addEventListener('click', (e) => {
    if ((e.target === back && !locked) || e.target.closest('[data-close]')) close();
  });
  return { el: back.firstElementChild, close };
}

export function copy(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const t = document.createElement('textarea');
  t.value = text;
  document.body.appendChild(t);
  t.select();
  document.execCommand('copy');
  t.remove();
}

export const fmtDay = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const monthKey = (ts) => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

// Replace {amount} {amount_cents} {order} {currency} in a payment-link template.
export function fillPayLink(tpl, order) {
  const cur = (globalThis.GEWY_CONFIG && globalThis.GEWY_CONFIG.currency) || 'EUR';
  const amt = (Math.round(order.total * 100) / 100).toFixed(2);
  return String(tpl || '')
    .replaceAll('{amount}', amt)
    .replaceAll('{amount_cents}', String(Math.round(order.total * 100)))
    .replaceAll('{order}', encodeURIComponent(order.no || ''))
    .replaceAll('{currency}', cur);
}

// WhatsApp wants the country code. Greek numbers typed as 69xxxxxxxx or 2xxxxxxxxx get 30 in front.
export function waNumber(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  else if (d.length === 10 && /^[26]/.test(d)) d = '30' + d;
  return d;
}

// Light / dark switch. Dark is the default.
export const getTheme = () => { try { return localStorage.getItem('gewy:theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } };
export function setTheme(th) {
  try { localStorage.setItem('gewy:theme', th); } catch { /* ignore */ }
  document.documentElement.dataset.theme = th;
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', th === 'light' ? '#ffffff' : '#0e1116');
}
export const themeIcon = () => icon(getTheme() === 'light' ? 'moon' : 'sun');

// Inline line icons (no emoji, no extra requests).
const P = {
  bell: 'M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0',
  bellOff: 'M18 8a6 6 0 00-9.3-5M6 8c0 7-3 9-3 9h13M13.7 21a2 2 0 01-3.4 0M2 2l20 20',
  cart: 'M6 6h15l-1.5 9h-12zM6 6L5 3H2M9 20.5h.01M18 20.5h.01',
  user: 'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8',
  gear: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',
  sun: 'M12 16a4 4 0 100-8 4 4 0 000 8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  chat: 'M21 12a8 8 0 01-11.5 7.2L3 21l1.8-5.5A8 8 0 1121 12z',
  box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  pencil: 'M4 20h4L19 9l-4-4L4 16z',
  info: 'M12 21a9 9 0 100-18 9 9 0 000 18M12 11v5M12 8h.01',
  truck: 'M2 6h11v10H2zM13 10h5l3 3v3h-8zM6 19.5h.01M17 19.5h.01',
  euro: 'M18 6a7 7 0 100 12M4 10h9M4 14h9',
  users: 'M17 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9.5 11a4 4 0 100-8 4 4 0 000 8M22 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  back: 'M15 18l-6-6 6-6',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14M21 21l-5-5',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
};
export const icon = (n, s = 20) => `<svg class="ic" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
