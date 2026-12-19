'use strict';
(async () => {
  const { api, el, ic } = Kaam;
  Kaam.paintIcons();
  const $ = (id) => document.getElementById(id);
  const LAST = 'kaam_last_phone'; // this device's last staff number, so they only type the PIN

  // Already logged in? Go straight to the right screen.
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (r.ok) { const me = await r.json(); location.replace(me.role === 'admin' ? '/admin.html' : '/staff.html'); return; }
  } catch {}

  const SECTIONS = ['staff-phone', 'pin-pad', 'admin-login'];
  function show(id) {
    for (const s of SECTIONS) { $(s).hidden = s !== id; if (s === id) { $(s).classList.remove('page-in'); void $(s).offsetWidth; $(s).classList.add('page-in'); } }
    const admin = id === 'admin-login';
    $('mode-staff').classList.toggle('on', !admin); $('mode-admin').classList.toggle('on', admin);
    $('mode-staff').setAttribute('aria-selected', String(!admin)); $('mode-admin').setAttribute('aria-selected', String(admin));
  }
  // Same rules as the server: 10-digit mobile, +91 / 0 allowed in front.
  function cleanPhone(v) {
    let d = String(v || '').replace(/[\s\-().]/g, '');
    if (d.startsWith('+91')) d = d.slice(3); else if (d.length === 12 && d.startsWith('91')) d = d.slice(2); else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) ? d : null;
  }
  const masked = (p) => `${p.slice(0, 2)}••• ••${p.slice(7)}`;

  // ---------- staff: phone, then PIN ----------
  let phone = null; let pin = ''; let busy = false;
  function toPin(p) {
    phone = p; pin = ''; drawDots(); $('pin-msg').textContent = '';
    $('pin-phone').replaceChildren(ic('user'), masked(p));
    show('pin-pad');
  }
  $('phone-form').onsubmit = (ev) => {
    ev.preventDefault();
    const p = cleanPhone($('staff-phone-input').value);
    if (!p) { $('phone-msg').textContent = 'Sahi 10 number ka mobile number daalo'; return; }
    $('phone-msg').textContent = ''; toPin(p);
  };
  $('pin-back').onclick = () => { try { localStorage.removeItem(LAST); } catch {} $('staff-phone-input').value = ''; show('staff-phone'); $('staff-phone-input').focus(); };

  function drawDots(bad) {
    const d = $('pin-dots');
    d.replaceChildren(...Array.from({ length: Math.max(6, pin.length) }, (_, i) => el('span', { class: i < pin.length ? 'dot on' : 'dot' })));
    d.classList.toggle('bad', !!bad);
  }
  async function tryLogin() {
    if (busy || pin.length < 4) return;
    busy = true;
    try {
      await api('POST', '/api/login', { phone, pin });
      try { localStorage.setItem(LAST, phone); } catch {}
      location.replace('/staff.html');
    } catch (e) {
      drawDots(true);
      const d = $('pin-dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake');
      navigator.vibrate && navigator.vibrate([120, 60, 120]);
      $('pin-msg').textContent = e.message === 'Wrong login' ? 'Number ya PIN galat hai. Phir se daalo.' : e.message;
      setTimeout(() => { pin = ''; drawDots(); }, 600);
    } finally { busy = false; }
  }
  function press(k) {
    if (k === 'del') pin = pin.slice(0, -1);
    else if (k === 'ok') return tryLogin();
    else if (pin.length < 6) pin += k;
    $('pin-msg').textContent = '';
    drawDots();
    if (pin.length === 6) tryLogin(); // 6-digit PINs log in by themselves
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  $('keypad').append(...keys.map((k) => el('button', {
    class: 'key' + (k === 'ok' ? ' ok' : k === 'del' ? ' del' : ''),
    'aria-label': k === 'ok' ? 'Login' : k === 'del' ? 'Delete' : k,
    onclick: () => press(k),
  }, k === 'ok' ? ic('next') : k === 'del' ? ic('backspace') : k)));
  document.addEventListener('keydown', (e) => {
    if ($('pin-pad').hidden) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') press('ok');
  });

  // ---------- admin ----------
  $('eye').append(ic('eye'));
  $('eye').onclick = () => {
    const p = $('password'); const showing = p.type === 'text';
    p.type = showing ? 'password' : 'text';
    $('eye').replaceChildren(ic(showing ? 'eye' : 'eyeoff'));
    $('eye').setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
  };
  $('admin-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target); const btn = $('admin-submit');
    const id = String(f.get('username') || '').trim();
    const p = cleanPhone(id);
    // Digits -> phone login. Letters -> username (only before a phone is added).
    const body = p ? { phone: p, password: f.get('password') } : /^\d/.test(id) ? null : { username: id, password: f.get('password') };
    if (!body) { $('admin-msg').textContent = 'Sahi 10 number ka mobile number daalo'; return; }
    btn.disabled = true; btn.textContent = 'Signing in…'; $('admin-msg').textContent = '';
    try {
      await api('POST', '/api/login', body);
      location.replace('/admin.html');
    } catch (e) {
      $('admin-msg').textContent = e.message === 'Wrong login' ? 'Phone number ya password galat hai' : e.message;
      btn.disabled = false; btn.textContent = 'Sign in';
    }
  };

  $('mode-staff').onclick = () => show(phone ? 'pin-pad' : 'staff-phone');
  $('mode-admin').onclick = () => { show('admin-login'); document.querySelector('[name=username]').focus(); };

  // This phone remembers its staff member: go straight to the PIN pad.
  let last = null; try { last = localStorage.getItem(LAST); } catch {}
  if (last && cleanPhone(last)) toPin(last); else show('staff-phone');
})();
