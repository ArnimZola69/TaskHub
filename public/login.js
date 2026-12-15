'use strict';
(async () => {
  const { api, el } = Kaam;
  const $ = (id) => document.getElementById(id);
  const LAST = 'kaam_last_staff'; // only the staff id (no secret) to show "last time" first

  // Already logged in? Go straight to the right screen.
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (r.ok) { const me = await r.json(); location.replace(me.role === 'admin' ? '/admin.html' : '/staff.html'); return; }
  } catch {}

  function show(id) {
    for (const s of ['staff-pick', 'pin-pad', 'admin-login']) $(s).hidden = s !== id;
    const admin = id === 'admin-login';
    $('mode-staff').classList.toggle('on', !admin); $('mode-admin').classList.toggle('on', admin);
    $('mode-staff').setAttribute('aria-selected', String(!admin)); $('mode-admin').setAttribute('aria-selected', String(admin));
  }
  $('mode-staff').onclick = () => show(chosen ? 'pin-pad' : 'staff-pick');
  $('mode-admin').onclick = () => { show('admin-login'); document.querySelector('[name=username]').focus(); };

  // ---------- staff: pick name ----------
  let chosen = null; let pin = ''; let busy = false;
  let staff = [];
  let setupNeeded = false;
  try { ({ staff, setupNeeded } = await api('GET', '/api/login-staff')); } catch { $('staff-list').append(el('p', { class: 'msg bad' }, '⚠️ Server se connect nahi hua')); }
  if (setupNeeded) {
    // No admin yet: show only the first-time setup form.
    $('setup').hidden = false; $('seg').hidden = true;
    for (const s of ['staff-pick', 'pin-pad', 'admin-login']) $(s).hidden = true;
    $('setup-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const f = new FormData(ev.target); const btn = $('setup-submit'); const msg = $('setup-msg');
      if (f.get('password') !== f.get('password2')) { msg.textContent = '❌ Dono password alag hain'; return; }
      btn.disabled = true; btn.textContent = '⏳ ...'; msg.textContent = '';
      try {
        await api('POST', '/api/setup', { code: f.get('code'), username: f.get('username'), password: f.get('password') });
        location.replace('/admin.html');
      } catch (e) {
        msg.textContent = e.message === 'Wrong setup code' ? '❌ Setup code galat hai (server window dekho)' : '❌ ' + e.message;
        btn.disabled = false; btn.textContent = '✅ Admin banao';
      }
    };
    $('setup-form').querySelector('[name=code]').focus();
    return;
  }
  const lastId = Number(localStorage.getItem(LAST) || 0);
  staff.sort((a, b) => (b.id === lastId) - (a.id === lastId));
  $('staff-list').append(...staff.map((s) => el('button', {
    class: 'name-btn', cssColor: s.color, onclick: () => pick(s),
  }, s.id === lastId ? el('span', { class: 'last' }, '⭐ Pichhli baar') : null,
     el('span', { class: 'avatar', cssColor: s.color }, s.name.charAt(0).toUpperCase()), s.name)));
  if (!staff.length) $('staff-list').append(el('p', { class: 'muted' }, 'Abhi koi staff nahi hai. Admin login karke staff jodiye.'));

  function pick(s) {
    chosen = s; pin = ''; drawDots(); $('pin-msg').textContent = '';
    $('pin-name').textContent = s.name;
    $('pin-avatar').textContent = s.name.charAt(0).toUpperCase();
    $('pin-avatar').style.setProperty('--c', s.color);
    show('pin-pad');
  }
  $('pin-back').onclick = () => { chosen = null; show('staff-pick'); };

  // ---------- staff: PIN pad ----------
  function drawDots(bad) {
    const d = $('pin-dots');
    d.replaceChildren(...Array.from({ length: Math.max(4, pin.length) }, (_, i) => el('span', { class: i < pin.length ? 'dot on' : 'dot' })));
    d.classList.toggle('bad', !!bad);
  }
  async function tryLogin() {
    if (busy || pin.length < 4) return;
    busy = true;
    try {
      await api('POST', '/api/login', { staffId: chosen.id, pin });
      localStorage.setItem(LAST, String(chosen.id));
      location.replace('/staff.html');
    } catch (e) {
      drawDots(true);
      const d = $('pin-dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
      navigator.vibrate && navigator.vibrate([120, 60, 120]);
      $('pin-msg').textContent = e.message === 'Wrong login' ? '❌ Galat PIN. Phir se dabao.' : '⏳ ' + e.message;
      setTimeout(() => { pin = ''; drawDots(); }, 600);
    } finally { busy = false; }
  }
  function press(k) {
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'ok') return tryLogin();
    else if (pin.length < 6) pin += k;
    $('pin-msg').textContent = '';
    drawDots();
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  $('keypad').append(...keys.map((k) => el('button', {
    class: 'key' + (k === 'ok' ? ' ok' : k === 'del' ? ' del' : ''),
    'aria-label': k === 'ok' ? 'Login' : k === 'del' ? 'Delete' : k,
    onclick: () => press(k),
  }, k === 'ok' ? '➜' : k === 'del' ? '⌫' : k)));
  // Tablets with a keyboard can type the PIN too.
  document.addEventListener('keydown', (e) => {
    if ($('pin-pad').hidden) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') press('ok');
  });

  // ---------- admin ----------
  $('eye').onclick = () => {
    const p = $('password'); const showing = p.type === 'text';
    p.type = showing ? 'password' : 'text';
    $('eye').textContent = showing ? '👁' : '🙈';
    $('eye').setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  };
  $('admin-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target); const btn = $('admin-submit');
    btn.disabled = true; btn.textContent = '⏳ ...'; $('admin-msg').textContent = '';
    try {
      await api('POST', '/api/login', { username: f.get('username'), password: f.get('password') });
      location.replace('/admin.html');
    } catch (e) {
      $('admin-msg').textContent = e.message === 'Wrong login' ? '❌ Username ya password galat hai' : '⏳ ' + e.message;
      btn.disabled = false; btn.textContent = 'Login ➜';
    }
  };

  show('staff-pick');
})();
