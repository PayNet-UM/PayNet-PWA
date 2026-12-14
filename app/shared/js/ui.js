// Small UI toolkit: escaping, formatting, sheets, toasts, QR, camera scanning, confetti, files.
import { icon } from './icons.js';
export { icon };

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Only real uploaded image data may reach an src or href. Anything else, such as a script payload, is dropped.
export const safeImg = (s) => (typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '');
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const rm = (cents) => 'RM' + (Number(cents || 0) / 100).toFixed(2);
export const n = (x) => Number(x || 0).toLocaleString('en-MY');
const ms = (t) => (t == null ? null : typeof t === 'number' ? t : t.toMillis ? t.toMillis() : null);
export const fmtDate = (t, opts = { day: 'numeric', month: 'short' }) => { const m = ms(t); return m ? new Date(m).toLocaleDateString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', ...opts }) : '—'; };
export const fmtTime = (t) => { const m = ms(t); return m ? new Date(m).toLocaleTimeString('en-MY', { timeZone: 'Asia/Kuala_Lumpur', hour: 'numeric', minute: '2-digit' }) : '—'; };
export const fmtDateTime = (t) => (ms(t) ? `${fmtDate(t)}, ${fmtTime(t)}` : '—');
export function timeAgo(t) {
  const m = ms(t); if (!m) return 'just now';
  const s = Math.max(0, (Date.now() - m) / 1000);
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`; return fmtDate(t);
}
export const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const PALETTE = ['#258DCE', '#00A547', '#F4A019', '#0E1A2B', '#29B6F6', '#7A5AF8', '#D93A3F'];
export const colorFor = (s) => PALETTE[[...String(s)].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length];

export function errText(e) {
  const c = e && e.code;
  const map = {
    'permission-denied': 'That action isn’t allowed for your account. If you think it should be, ask the Admin team.',
    'auth/invalid-credential': 'Email or password is incorrect.', 'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account uses that email.', 'auth/email-already-in-use': 'An account already uses that email. Sign in instead.',
    'auth/weak-password': 'Use at least 6 characters for your password.', 'auth/invalid-email': 'Enter a valid email address.',
    'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.', 'auth/network-request-failed': 'No connection. Check your internet and try again.',
    unavailable: 'You’re offline. Reconnect and try again.', 'not-found': 'That record no longer exists.',
  };
  return map[c] || (e && e.message) || 'Something went wrong. Try again.';
}

// ------------------------------------------------------------- toast
let toastTimer;
export function toast(msg, bad = false) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  const ms = bad ? 6500 : 3600;
  el.textContent = msg; el.classList.toggle('bad', bad);
  // Errors get a short warning buzz on touch phones (Android; the dashboard on a desktop stays silent).
  if (bad) try { if (matchMedia('(pointer:coarse)').matches) navigator.vibrate?.([18, 40, 18]); } catch { /* not allowed */ }
  // Restart the time-left line (Klook / DoorDash toasts on Mobbin) for each new message.
  el.style.setProperty('--toast-ms', ms + 'ms'); el.classList.remove('show'); void el.offsetWidth; el.style.translate = ''; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  if (!el.dataset.swipe) { el.dataset.swipe = '1'; swipeToast(el); }
}
// Swipe a toast down (or sideways) to dismiss it early.
function swipeToast(el) {
  let y0 = null, x0 = 0, dy = 0, dx = 0;
  el.addEventListener('pointerdown', (e) => { y0 = e.clientY; x0 = e.clientX; dy = dx = 0; el.setPointerCapture?.(e.pointerId); el.classList.add('is-dragging'); });
  el.addEventListener('pointermove', (e) => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); dx = e.clientX - x0; el.style.translate = Math.abs(dx) > dy ? `${dx}px 0` : `0 ${dy}px`; });
  const end = () => { if (y0 === null) return; y0 = null; el.classList.remove('is-dragging');
    if (dy > 28 || Math.abs(dx) > 80) { clearTimeout(toastTimer); el.classList.remove('show'); setTimeout(() => { el.style.translate = ''; }, 220); } else el.style.translate = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

// Where the last tap happened, so sheets and earned points can start from it ("come from origin").
let lastTap = null;
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') document.addEventListener('pointerdown', (e) => {
  const el = e.target instanceof Element ? e.target.closest('button, a, [role=button], .oz-row, .oz-card, label, summary') || e.target : null;
  if (el) lastTap = { el, t: performance.now(), x: e.clientX, y: e.clientY };
}, true);
/** The rect of the element tapped in the last `ms` that is still on screen (or the tap point), else null. */
export function tapOrigin(ms = 8000) {
  if (!lastTap || performance.now() - lastTap.t > ms) return null;
  const { el, x, y } = lastTap;
  if (el.isConnected && !el.closest('dialog')) { const r = el.getBoundingClientRect(); if (r.width && r.height && r.bottom > 0 && r.top < innerHeight) return r; }
  return new DOMRect(x - 1, y - 1, 2, 2);
}
const motionOK = () => typeof Element.prototype.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhoneWidth = () => matchMedia('(max-width: 1023.98px)').matches;
// Phones: pull the sheet down by its top edge to dismiss (Apple Maps, Klook, DoorDash). Follows the finger with
// resistance upward; past 30 % of its height or a fast flick it closes, otherwise it springs back.
function dragToDismiss(d) {
  let y0 = null, t0 = 0, dy = 0, h = 0;
  d.addEventListener('pointerdown', (e) => {
    if (!isPhoneWidth() || !motionOK() || e.button > 0) return;
    const top = d.getBoundingClientRect().top; const body = $('.sheet-body', d);
    const onGrab = e.clientY - top < 56 && !e.target.closest('button, a, input, select, textarea, [data-close]');
    if (!onGrab) return;
    y0 = e.clientY; t0 = performance.now(); dy = 0; h = d.offsetHeight; body && (body.style.overflow = 'hidden');
    d.setPointerCapture?.(e.pointerId); d.classList.add('is-dragging');
  });
  d.addEventListener('pointermove', (e) => { if (y0 === null) return; const raw = e.clientY - y0; if (Math.abs(raw) > 4) d.dataset.dragged = '1'; dy = raw >= 0 ? raw : -Math.sqrt(-raw) * 2; d.style.translate = `0 ${dy}px`; });
  const end = (e) => {
    if (y0 === null) return; const v = dy / Math.max(1, performance.now() - t0); y0 = null;
    const body = $('.sheet-body', d); body && (body.style.overflow = ''); d.classList.remove('is-dragging');
    if (dy > h * .3 || (v > .8 && dy > 48)) {
      d.animate([{ translate: `0 ${dy}px` }, { translate: `0 ${h}px` }], { duration: 200, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' })
        .finished.then(() => { d.classList.add('no-exit'); closeSheet(); requestAnimationFrame(() => { d.getAnimations().forEach((a) => a.cancel()); d.style.translate = ''; setTimeout(() => d.classList.remove('no-exit'), 50); }); }, () => {});
    } else {
      d.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.25,1,.5,1)' });
      d.style.translate = '';
    }
  };
  d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
}

// ------------------------------------------------------------- sheet (modal)
let sheetCleanup = [];
export function sheet(html, { onClose, wide } = {}) {
  let d = $('#sheet');
  if (!d) {
    d = document.createElement('dialog'); d.id = 'sheet'; d.className = 'sheet';
    d.innerHTML = '<button class="close" aria-label="Close" data-close>' + icon('x') + '</button><div class="sheet-body"></div>';
    document.body.append(d);
    // Backdrop = a click outside the sheet's box (not a tap on its own padding, and not the end of a drag).
    d.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) return closeSheet();
      if (e.target !== d || d.dataset.dragged) { delete d.dataset.dragged; return; }
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeSheet();
    });
    d.addEventListener('close', () => { sheetCleanup.forEach((f) => { try { f(); } catch { /* */ } }); sheetCleanup = []; });
    d.insertAdjacentHTML('afterbegin', '<span class="sheet-grab" aria-hidden="true"></span>');
    dragToDismiss(d);
  }
  sheetCleanup.forEach((f) => { try { f(); } catch { /* */ } }); sheetCleanup = [];
  if (onClose) sheetCleanup.push(onClose);
  d.style.width = wide ? 'min(760px, 100vw)' : '';
  $('.sheet-body', d).innerHTML = html;
  // Web: the dialog grows out of the control that opened it and shrinks back toward it (Apple Maps, AllTrails).
  if (!d.open) {
    const from = !isPhoneWidth() && motionOK() && !/data-shared-poster/.test(html) ? tapOrigin(1500) : null;
    if (from) {
      const dx = (from.left + from.width / 2 - innerWidth / 2) * .35, dy = (from.top + from.height / 2 - innerHeight / 2) * .35;
      d.style.setProperty('--oz-sheet-from', `translate(${Math.round(dx)}px, ${Math.round(dy)}px) scale(.9)`);
    } else d.style.removeProperty('--oz-sheet-from');
    d.showModal();
  }
  $('.sheet-body', d).scrollTop = 0;
  return $('.sheet-body', d);
}
export const onSheetClose = (f) => sheetCleanup.push(f);
export function closeSheet() { const d = $('#sheet'); if (d && d.open) d.close(); }
export const sheetOpen = () => !!($('#sheet') && $('#sheet').open);
export function confirmSheet(title, body, okLabel = 'Confirm', danger = false) {
  return new Promise((resolve) => {
    let done = false;
    // +Onz confirm (design system, shared with Admin): question, one line, then two equal buttons.
    const el = sheet(`<div class="oz-fsheet"><h2 class="oz-fsheet-title">${esc(title)}</h2><p class="oz-fsheet-body">${body}</p><div class="oz-fsheet-actions">
      <button type="button" class="oz-btn oz-btn-ghost oz-btn-md" data-no>Cancel</button><button type="button" class="oz-btn ${danger ? 'oz-btn-destructive' : 'oz-btn-primary'} oz-btn-md" data-yes>${esc(okLabel)}</button></div></div>`,
    { onClose: () => { if (!done) resolve(false); } });
    $('[data-no]', el).onclick = () => { done = true; resolve(false); closeSheet(); };
    $('[data-yes]', el).onclick = () => { done = true; resolve(true); closeSheet(); };
  });
}

// busy-state wrapper for buttons/forms
export async function busy(btn, fn) {
  if (!btn) return fn();
  const label = btn.innerHTML,wasDisabled=btn.disabled,previousBusy=btn.getAttribute('aria-busy'); btn.disabled = true; btn.setAttribute('aria-busy','true');btn.innerHTML = '<span class="spin" aria-hidden="true"></span>' + label;
  try { return await fn(); } finally { btn.disabled = wasDisabled;btn.innerHTML = label;if(previousBusy===null)btn.removeAttribute('aria-busy');else btn.setAttribute('aria-busy',previousBusy); }
}

// ------------------------------------------------------------- count-up for points
export function countUp(el, to, dur = 700) {
  const from = Number(el.dataset.v ?? el.textContent.replace(/[^\d-]/g, '')) || 0;
  el.dataset.v = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = n(to); return; }
  const t0 = performance.now();
  const step = (t) => { const p = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - p, 3); el.textContent = n(Math.round(from + (to - from) * e)); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ------------------------------------------------------------- confetti (one celebratory moment: points earned)
// ------------------------------------------------------------- sound and vibration when points are earned
// A short coin chime made with Web Audio (no sound file to download) plus a buzz where the phone allows it.
// Android Chrome vibrates; iPhones don't let websites vibrate, and an iPhone on silent plays no sound.
const FX_KEY = 'kk-fx';
export const fxOn = () => { try { return localStorage.getItem(FX_KEY) !== 'off'; } catch { return true; } };
export const setFx = (on) => { try { localStorage.setItem(FX_KEY, on ? 'on' : 'off'); } catch { /* private mode */ } };
let audioCtx = null;
const AC = window.AudioContext || window.webkitAudioContext;
function unlockAudio() {
  if (!AC || audioCtx) return;
  try {
    audioCtx = new AC();
    const b = audioCtx.createBuffer(1, 1, 22050); const src = audioCtx.createBufferSource(); src.buffer = b; src.connect(audioCtx.destination); src.start(0);
  } catch { audioCtx = null; }
}
// Browsers only allow sound after the person has tapped the page, so the audio is unlocked on the first tap.
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, unlockAudio, { once: true, capture: true, passive: true }));
export function pointsFx(big = false) {
  if (!fxOn()) return;
  try { if (navigator.vibrate) navigator.vibrate(big ? [70, 50, 70, 50, 160] : [60, 40, 110]); } catch { /* not allowed */ }
  try {
    unlockAudio(); if (!audioCtx) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime + 0.02;
    const notes = big ? [988, 1319, 1568, 2093] : [1319, 1976];
    notes.forEach((f, i) => {
      const t = t0 + i * 0.085; const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + (i === notes.length - 1 ? 0.45 : 0.16));
      o.connect(g).connect(audioCtx.destination); o.start(t); o.stop(t + 0.5);
    });
  } catch { /* audio unavailable */ }
}

export function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; document.body.append(c);
  const ctx = c.getContext('2d'); const dpr = devicePixelRatio || 1;
  c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const colors = ['#00D669', '#29B6F6', '#258DCE', '#FFCA28', '#F4A019', '#00A547'];
  const parts = Array.from({ length: 140 }, () => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.45,
    vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 15 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4,
    col: colors[Math.floor(Math.random() * colors.length)] }));
  const t0 = performance.now();
  const frame = (t) => {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of parts) { p.vy += 0.42; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.col; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); }
    if (t - t0 < 2600) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------- QR rendering (QRCode.js, vendored)
export function renderQR(el, text, size = 260) {
  el.innerHTML = '';
  // eslint-disable-next-line no-undef
  new QRCode(el, { text, width: size, height: size, colorDark: '#0E1A2B', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
}

// ------------------------------------------------------------- camera QR scanning (jsQR, vendored, loaded on demand)
let jsqrLoading = null;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); }); }
export async function startScanner(videoEl, onCode, onStatus, { manualFallback = true } = {}) {
  if (!window.jsQR) { jsqrLoading = jsqrLoading || loadScript('vendor/jsQR.js'); await jsqrLoading; }
  if (!navigator.mediaDevices?.getUserMedia) { onStatus(manualFallback ? 'This browser can’t open the camera here. Type the code instead.' : 'Open the app in a camera-enabled browser to scan the merchant’s QR.', 'unsupported'); return () => {}; }
  let stream, raf, alive = true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 720 } }, audio: false });
  } catch (e) {
    const denied = e.name === 'NotAllowedError';
    onStatus(denied ? (manualFallback ? 'Camera permission is blocked. Allow it in your browser settings, or type the code instead.' : 'Allow camera access in your browser settings, then try again.') : (manualFallback ? 'No camera available. Type the code instead.' : 'No camera available. Use a device with a camera to scan the deal QR.'), denied ? 'denied' : 'unavailable');
    return () => {};
  }
  if (!alive) { stream.getTracks().forEach((t) => t.stop()); return () => {}; }
  videoEl.srcObject = stream; videoEl.setAttribute('playsinline', ''); videoEl.muted = true;
  await videoEl.play().catch(() => {});
  onStatus('Point the camera at the QR code.', 'ready');
  const canvas = document.createElement('canvas'); const cx = canvas.getContext('2d', { willReadFrequently: true });
  let last = 0, lastCode = '';
  const tick = (t) => {
    if (!alive) return;
    if (videoEl.readyState >= 2 && t - last > 200) {
      last = t; const w = Math.min(640, videoEl.videoWidth); const h = Math.round((videoEl.videoHeight * w) / videoEl.videoWidth);
      if (w && h) {
        canvas.width = w; canvas.height = h; cx.drawImage(videoEl, 0, 0, w, h);
        const r = window.jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'attemptBoth' });
        if (r && r.data && r.data !== lastCode) { lastCode = r.data; setTimeout(() => { lastCode = ''; }, 2500); onCode(r.data); }
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  const stop = () => { alive = false; cancelAnimationFrame(raf); stream && stream.getTracks().forEach((t) => t.stop()); videoEl.srcObject = null; };
  return stop;
}

// ------------------------------------------------------------- images: compress a QR photo to fit Firestore
export function compressImage(file, maxSide = 900, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = quality, out = c.toDataURL('image/jpeg', q);
      while (out.length > 600000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file isn’t an image we can read. Upload a JPG or PNG photo of the QR.')); };
    img.src = url;
  });
}

// ------------------------------------------------------------- files
// Spreadsheet apps run cells starting with these as formulas, so a leading apostrophe keeps them as text.
export const csvCell = (v) => { const s = String(v ?? ''); return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replaceAll('"', '""') + '"'; };
export function downloadCSV(name, rows) {
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
  downloadBlob(name, new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
}
export function downloadBlob(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
let excelLoading = null;
export async function loadExcel() { if (!window.ExcelJS) { excelLoading = excelLoading || loadScript('vendor/exceljs.min.js'); await excelLoading; } return window.ExcelJS; }
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

// ------------------------------------------------------------- charts
export function barChart(values, labels, { highlight = -1, fmt = (v) => v } = {}) {
  const max = Math.max(1, ...values);
  return `<div class="bars" role="img" aria-label="${esc(labels.map((l, i) => `${l}: ${fmt(values[i])}`).join(', '))}">${values.map((v, i) => `
    <div class="b ${i === highlight ? 'hi' : ''}"><div class="col" style="height:${Math.round((v / max) * 100)}%"></div>
    <span class="v">${v ? esc(fmt(v)) : ''}</span><small>${esc(labels[i])}</small></div>`).join('')}</div>`;
}

// PayNet-style rounded chevron outline, used as the one decorative motif.
export const chevron = (stroke = '#fff', w = 18, extra = '') => `<svg class="chev" ${extra} viewBox="0 0 300 300" fill="none" aria-hidden="true">
  <path d="M40 30 H170 Q190 30 203 46 L262 132 Q274 150 262 168 L203 254 Q190 270 170 270 H40" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>
  <path d="M10 70 H140 Q155 70 165 82 L208 140 Q216 150 208 160 L165 218 Q155 230 140 230 H10" stroke="${stroke}" stroke-width="${w * 0.6}" stroke-linecap="round" stroke-linejoin="round" opacity=".35"/></svg>`;

// Immediate feedback while the next route retrieves its data.
export function routeLoadingHTML(path=""){
  const route=path.split("/")[0];
  const label=route==="events"?"Events loading…":route==="rewards"?"Your campus rewards are on the way…":"A little more campus life, coming up…";
  return `<div class="route-loading" role="status">${icon("sparkles")}<p>${label}</p></div>`;
}
