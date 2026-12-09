'use strict';
// Shared browser helpers for all screens.
const Kaam = (() => {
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
    if (task.status === 'done') return { cls: 'done', emoji: '✅', label: 'Ho gaya' };
    const left = task.dueAt - now;
    if (left <= 0) return { cls: 'late', emoji: '🔴', label: 'Late' };
    if (left <= soonMs) return { cls: 'soon', emoji: '🟠', label: 'Jaldi' };
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    if (task.dueAt <= end.getTime()) return { cls: 'today', emoji: '🟡', label: 'Aaj' };
    return { cls: 'later', emoji: '🟢', label: 'Baad mein' };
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

  async function logout() { try { await api('POST', '/api/logout'); } finally { location.href = '/'; } }

  return { api, dueState, ORDER, dueText, el, speak, enablePush, pushEnabled, logout };
})();
