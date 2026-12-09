'use strict';
(async () => {
  const { api, el } = Kaam;
  const $ = (id) => document.getElementById(id);
  const show = (id) => { for (const s of ['staff-pick', 'pin-pad', 'admin-login']) $(s).hidden = s !== id; $('admin-link').hidden = id !== 'staff-pick'; };

  // Already logged in? Go straight to the right screen.
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (r.ok) { const me = await r.json(); location.replace(me.role === 'admin' ? '/admin.html' : '/staff.html'); return; }
  } catch {}

  let chosen = null; let pin = '';
  const staff = await api('GET', '/api/login-staff');
  $('staff-list').append(...staff.map((s) => el('button', {
    class: 'name-btn', cssColor: s.color,
    onclick: () => { chosen = s; pin = ''; $('pin-name').textContent = s.name; drawDots(); $('pin-msg').textContent = ''; show('pin-pad'); },
  }, el('span', { class: 'avatar' }, s.name.charAt(0).toUpperCase()), s.name)));
  if (!staff.length) $('staff-list').append(el('p', { class: 'msg' }, 'Abhi koi staff nahi hai. Admin login karke staff jodiye.'));

  function drawDots() {
    $('pin-dots').replaceChildren(...Array.from({ length: Math.max(4, pin.length) }, (_, i) => i).map((i) => el('span', { class: i < pin.length ? 'dot on' : 'dot' })));
  }
  async function tryLogin() {
    try {
      await api('POST', '/api/login', { staffId: chosen.id, pin });
      location.replace('/staff.html');
    } catch (e) {
      pin = ''; drawDots();
      $('pin-msg').textContent = e.message === 'Wrong login' ? '❌ Galat PIN. Phir se dabao.' : '⏳ ' + e.message;
      navigator.vibrate && navigator.vibrate(300);
    }
  }
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✔'];
  $('keypad').append(...keys.map((k) => el('button', {
    class: 'key' + (k === '✔' ? ' ok' : ''),
    onclick: () => {
      if (k === '⌫') pin = pin.slice(0, -1);
      else if (k === '✔') { if (pin.length >= 4) tryLogin(); return; }
      else if (pin.length < 6) pin += k;
      drawDots();
    },
  }, k)));

  $('pin-back').onclick = () => show('staff-pick');
  $('admin-back').onclick = () => show('staff-pick');
  $('admin-link').onclick = () => show('admin-login');
  $('admin-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    try {
      await api('POST', '/api/login', { username: f.get('username'), password: f.get('password') });
      location.replace('/admin.html');
    } catch (e) { $('admin-msg').textContent = e.message; }
  };
  show('staff-pick');
})();
