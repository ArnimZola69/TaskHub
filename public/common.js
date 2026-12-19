'use strict';
// Shared browser helpers for all screens.
const Kaam = (() => {
  // ---------- line icons (24x24, drawn with stroke) ----------
  const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const ICONS = {
    plus: ['M12 5v14M5 12h14'],
    list: ['M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01'],
    users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', circ(9, 7, 4), 'M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75'],
    user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', circ(12, 7, 4)],
    settings: ['M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6'],
    bell: ['M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'],
    logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5M21 12H9'],
    play: ['M7 4l13 8-13 8z'],
    volume: ['M11 5L6 9H2v6h4l5 4z', 'M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14'],
    check: ['M20 6L9 17l-5-5'],
    start: [circ(12, 12, 10), 'M10 8l6 4-6 4z'],
    clock: [circ(12, 12, 10), 'M12 6v6l4 2'],
    trash: ['M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6'],
    edit: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z'],
    folder: ['M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z'],
    key: [circ(7.5, 15.5, 4.5), 'M10.7 12.3L21 2M16 7l3 3M19 4l2 2'],
    mic: ['M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z', 'M19 10v2a7 7 0 0 1-14 0v-2M12 19v3'],
    stop: ['M6 6h12v12H6z'],
    send: ['M22 2L11 13', 'M22 2l-7 20-4-9-9-4z'],
    translate: ['M4 5h8M8 3v2M5.5 5c.5 3 3 6 6.5 7.5M10.5 5c-.5 3-3 6-6.5 7.5', 'M13 21l4-9 4 9M14.5 18h5'],
    back: ['M19 12H5M12 19l-7-7 7-7'],
    next: ['M5 12h14M12 5l7 7-7 7'],
    eye: ['M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z', circ(12, 12, 3)],
    eyeoff: ['M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22'],
    backspace: ['M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z', 'M18 9l-6 6M12 9l6 6'],
    x: ['M18 6L6 18M6 6l12 12'],
    alert: ['M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z', 'M12 9v4M12 17h.01'],
    palette: [circ(12, 12, 10), circ(8, 10, 1), circ(12, 7.5, 1), circ(16, 10, 1), 'M12 22a3 3 0 0 1 0-6h2a3 3 0 0 0 3-3'],
    lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
    calendar: ['M3 5h18v16H3zM16 3v4M8 3v4M3 10h18'],
    // TaskHub mark: a central check (the task) linked to four team members (the hub).
    logo: [circ(12, 12, 5), 'M9.6 12.2l1.7 1.7 3.2-3.5', 'M8.46 8.46L5.8 5.8M15.54 8.46l2.66-2.66M8.46 15.54L5.8 18.2M15.54 15.54l2.66 2.66',
      circ(4.6, 4.6, 1.7), circ(19.4, 4.6, 1.7), circ(4.6, 19.4, 1.7), circ(19.4, 19.4, 1.7)],
    sidebar: ['M3 4h18v16H3z', 'M9 4v16'],
    up: ['M18 15l-6-6-6 6'],
    down: ['M6 9l6 6 6-6'],
  };
  const SVG = 'http://www.w3.org/2000/svg';
  function ic(name, cls = '') {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', `ic ${cls}`.trim()); svg.setAttribute('aria-hidden', 'true');
    for (const d of ICONS[name] || []) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); svg.append(p); }
    if (name === 'play' || name === 'stop') svg.classList.add('filled');
    return svg;
  }
  // Replace <i data-ic="name"></i> placeholders in the HTML with icons.
  function paintIcons(root = document) { root.querySelectorAll('i[data-ic]').forEach((i) => i.replaceWith(ic(i.dataset.ic, i.className))); }

  // ---------- themes (saved per device) ----------
  const THEMES = [
    { id: 'graphite', name: 'Graphite', desc: 'Dark, neutral' },
    { id: 'midnight', name: 'Midnight Teal', desc: 'Deep night, teal' },
    { id: 'gold', name: 'Obsidian Gold', desc: 'Black and gold' },
    { id: 'plum', name: 'Royal Plum', desc: 'Dark violet' },
    { id: 'emerald', name: 'Emerald', desc: 'Deep green' },
    { id: 'nord', name: 'Nord', desc: 'Cool slate' },
    { id: 'paper', name: 'Paper', desc: 'Light, crisp' },
    { id: 'latte', name: 'Latte', desc: 'Light, warm' },
  ];
  const RENAMED = { onyx: 'gold', sand: 'latte' };
  function setTheme(id) {
    id = RENAMED[id] || id;
    if (!THEMES.some((t) => t.id === id)) id = 'graphite';
    document.documentElement.setAttribute('data-theme', id);
    try { localStorage.setItem('kaam_theme', id); } catch {}
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0e1013');
  }
  const currentTheme = () => document.documentElement.getAttribute('data-theme') || 'graphite';

  async function api(method, url, body, rawType) {
    const opts = { method, headers: { 'X-Kaam': '1' }, credentials: 'same-origin' };
    if (rawType) { opts.headers['Content-Type'] = rawType; opts.body = body; }
    else if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    const res = await fetch(url, opts);
    if (res.status === 401 && !url.includes('/login')) { location.href = '/'; throw new Error('login'); }
    const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    if (!res.ok) throw new Error((data && data.error) || 'Error');
    return data;
  }

  // Colour code for a task. Same rules on staff and admin screens.
  //  red = late, orange = due within 2 h, yellow = due today, green = later, grey = done
  function dueState(task, now, soonMs) {
    if (task.status === 'done') return { cls: 'done', label: 'Ho gaya' };
    const left = task.dueAt - now;
    if (left <= 0) return { cls: 'late', label: 'Late' };
    if (left <= soonMs) return { cls: 'soon', label: 'Jaldi' };
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    if (task.dueAt <= end.getTime()) return { cls: 'today', label: 'Aaj' };
    return { cls: 'later', label: 'Baad mein' };
  }
  const ORDER = { late: 0, soon: 1, today: 2, later: 3, done: 4 };

  // "2 ghante baaki", "45 min late"
  function dueText(task, now) {
    const diff = task.dueAt - now;
    const abs = Math.abs(diff);
    const mins = Math.round(abs / 60e3);
    let t;
    if (mins < 60) t = `${mins} min`;
    else if (mins < 48 * 60) t = `${Math.round(mins / 60)} ghante`;
    else t = `${Math.round(mins / 1440)} din`;
    const clock = new Date(task.dueAt).toLocaleString('en-IN', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    return diff < 0 ? `${t} late · ${clock}` : `${t} baaki · ${clock}`;
  }

  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k === 'cssColor') e.style.setProperty('--c', /^#[0-9a-f]{6}$/i.test(v) ? v : '#607d8b'); // CSSOM: allowed by CSP
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null) e.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    return e;
  }

  // Read text aloud with a Hindi voice if the phone has one.
  function speak(text, onEnd) {
    if (!('speechSynthesis' in window)) { onEnd && onEnd(); return null; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => x.lang === 'hi-IN') || voices.find((x) => x.lang === 'en-IN');
    if (v) u.voice = v;
    u.lang = v ? v.lang : 'hi-IN';
    u.rate = 0.85;
    u.onend = u.onerror = () => onEnd && onEnd();
    speechSynthesis.speak(u);
    return u;
  }

  async function enablePush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error('Is phone par notification nahi chalega (HTTPS aur Chrome chahiye)');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notification allow nahi kiya');
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const { key } = await api('GET', '/api/push/key');
    const raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await api('POST', '/api/push/subscribe', sub.toJSON());
  }
  function pushEnabled() {
    return 'Notification' in window && Notification.permission === 'granted';
  }

  // Small message at the bottom instead of browser alert boxes.
  let toastTimer = null;
  function toast(text, kind = '') {
    let t = document.getElementById('toast');
    if (!t) { t = el('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
    t.textContent = text; t.className = `toast show ${kind}`;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, 2600);
  }

  // Big in-app question box. Resolves true/false, or the typed value / null with input.
  // icon: an icon name (see ICONS) or a task emoji.
  const modalIcon = (icon, tone) => (icon ? el('div', { class: `modal-icon ${tone || ''}` }, ICONS[icon] ? ic(icon) : icon) : null);
  function modal({ icon = '', title, ok = 'Haan', cancel = 'Nahi', okClass = 'ok', input = null }) {
    return new Promise((resolve) => {
      const field = input ? el('input', { inputmode: input.inputmode || 'text', placeholder: input.placeholder || '', maxlength: input.maxlength || 100, autocomplete: 'off' }) : null;
      const close = (v) => { closeBox(box); document.removeEventListener('keydown', onKey); resolve(v); };
      const yes = () => close(field ? (field.value.trim() || null) : true);
      const onKey = (e) => { if (e.key === 'Escape') close(field ? null : false); if (e.key === 'Enter' && field) yes(); };
      const box = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === box) close(field ? null : false); } },
        el('div', { class: 'modal-box' },
          modalIcon(icon, okClass === 'danger' ? 'danger' : ''),
          el('p', { class: 'modal-q' }, title),
          field,
          el('div', { class: 'row' },
            el('button', { class: `btn big ${okClass}`, onclick: yes }, ok),
            el('button', { class: 'btn big', onclick: () => close(field ? null : false) }, cancel))));
      document.body.append(box);
      document.addEventListener('keydown', onKey);
      (field || box.querySelector('button')).focus();
    });
  }

  // Pop-up form. fields: [{ name, label, type: text|password|pin|select|toggle,
  // value, options: [{ value, label }], placeholder, maxlength, hint }].
  // submit(values) may throw: the error is shown inside the box and it stays open.
  // Resolves true when submit succeeded, false when cancelled.
  // Fade the pop-up out, then remove it.
  function closeBox(box) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return box.remove();
    box.classList.add('closing'); setTimeout(() => box.remove(), 160);
  }
  // locked: no Cancel, no closing by tapping outside or Escape (used for required setup).
  function form({ icon = '', title, intro = '', fields, ok = 'Save', cancel = 'Cancel', submit, locked = false }) {
    return new Promise((resolve) => {
      const inputs = {};
      const rows = fields.map((f) => {
        let input;
        if (f.type === 'select') {
          input = el('select', { name: f.name }, ...f.options.map((o) => el('option', { value: o.value }, o.label)));
          input.value = f.value == null ? '' : String(f.value);
        } else if (f.type === 'toggle') {
          input = el('input', { type: 'checkbox', name: f.name, class: 'switch' });
          input.checked = !!f.value;
          inputs[f.name] = input;
          return el('label', { class: 'toggle-row' }, el('span', {}, f.label), input);
        } else {
          input = el('input', {
            name: f.name, type: f.type === 'password' ? 'password' : f.type === 'tel' ? 'tel' : 'text',
            inputmode: f.type === 'pin' || f.type === 'tel' ? 'numeric' : null, maxlength: f.maxlength || 200,
            placeholder: f.placeholder || '', autocomplete: f.type === 'password' ? (f.autocomplete || 'current-password') : 'off',
          });
          input.value = f.value == null ? '' : String(f.value);
        }
        inputs[f.name] = input;
        return el('label', { class: 'field' }, f.label, input, f.hint ? el('span', { class: 'hint' }, f.hint) : null);
      });
      const msg = el('p', { class: 'msg bad', role: 'alert' });
      const okBtn = el('button', { type: 'submit', class: 'btn big primary' }, ok);
      const close = (v) => { closeBox(box); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape' && !locked) close(false); };
      const formEl = el('form', { class: 'form', novalidate: true, onsubmit: async (ev) => {
        ev.preventDefault();
        const values = {};
        for (const [k, i] of Object.entries(inputs)) values[k] = i.type === 'checkbox' ? i.checked : i.value.trim();
        okBtn.disabled = true; msg.textContent = '';
        try { await submit(values); close(true); }
        catch (e) { msg.textContent = e.message; okBtn.disabled = false; }
      } }, ...rows, msg,
        el('div', { class: 'row' }, okBtn, locked ? null : el('button', { type: 'button', class: 'btn big', onclick: () => close(false) }, cancel)));
      const box = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', onclick: (e) => { if (e.target === box && !locked) close(false); } },
        el('div', { class: 'modal-box wide' },
          el('div', { class: 'modal-title' }, modalIcon(icon), el('p', { class: 'modal-q' }, title)),
          intro ? el('p', { class: 'muted modal-intro' }, intro) : null, formEl));
      document.body.append(box);
      document.addEventListener('keydown', onKey);
      const first = formEl.querySelector('input:not([type=checkbox]), select');
      if (first) first.focus();
    });
  }

  // Soft ripple where a button is tapped.
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('.btn, .key, .chip, .name-btn, .theme-opt, .side-item, .menu-item');
    if (!b || b.disabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = b.getBoundingClientRect(); const size = Math.max(r.width, r.height);
    const dot = el('span', { class: 'ripple' });
    dot.style.width = dot.style.height = size + 'px';
    dot.style.left = (e.clientX - r.left - size / 2) + 'px'; dot.style.top = (e.clientY - r.top - size / 2) + 'px';
    b.append(dot); setTimeout(() => dot.remove(), 520);
  }, { passive: true });

  // "9811122233" -> "98111 22233"
  const fmtPhone = (p) => (p && /^\d{10}$/.test(p) ? `${p.slice(0, 5)} ${p.slice(5)}` : p || '');

  async function logout() { try { await api('POST', '/api/logout'); } finally { location.href = '/'; } }

  return { api, dueState, ORDER, dueText, el, speak, enablePush, pushEnabled, logout, toast, modal, form, ic, paintIcons, THEMES, setTheme, currentTheme, fmtPhone };
})();
