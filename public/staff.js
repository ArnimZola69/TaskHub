'use strict';
(async () => {
  const { api, el, dueState, ORDER, dueText, speak, toast, modal, ic } = Kaam;
  Kaam.paintIcons();
  const $ = (id) => document.getElementById(id);
  const me = await api('GET', '/api/me');
  if (me.role === 'admin') { location.replace('/admin.html'); return; }
  $('me').textContent = me.name;
  $('me-avatar').textContent = me.name.charAt(0).toUpperCase();
  $('me-avatar').style.setProperty('--c', me.color);
  $('logout').onclick = async () => { if (await modal({ icon: 'logout', title: 'Logout karna hai?' })) Kaam.logout(); };

  const bell = $('bell');
  bell.hidden = Kaam.pushEnabled();
  bell.onclick = async () => {
    try { await Kaam.enablePush(); bell.hidden = true; toast('Alert chalu ho gaya', 'good'); } catch (e) { toast(e.message, 'bad'); }
  };
  if (Kaam.pushEnabled()) Kaam.enablePush().catch(() => {}); // refresh subscription quietly

  let data = { tasks: [], now: Date.now(), soonMs: 2 * 3600e3 };
  let clockOffset = 0;   // server time - phone time
  let playing = null;    // { id, audio, url, token }
  let filter = 'all';    // tap a colour chip to see only that colour

  async function load() {
    try {
      data = await api('GET', '/api/tasks');
      clockOffset = data.now - Date.now();
      render();
    } catch {}
  }

  function stopPlaying() {
    if (!playing) return;
    if (playing.audio) { playing.audio.pause(); URL.revokeObjectURL(playing.url); }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    playing = null;
    document.body.classList.remove('is-playing');
    document.querySelectorAll('.card.playing').forEach((c) => c.classList.remove('playing'));
  }

  // While a voice note or read-aloud plays, its task card is highlighted and
  // everything else is dimmed, so staff know which task the voice is about.
  function highlight(card, id) {
    document.body.classList.add('is-playing');
    card.classList.add('playing');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    playing = { id };
  }

  async function playVoice(task, card) {
    const wasMe = playing && playing.id === task.id && playing.audio;
    stopPlaying();
    if (wasMe) return;
    const res = await fetch(`/api/tasks/${task.id}/audio`, { credentials: 'same-origin' });
    if (!res.ok) { toast('Voice note nahi mila', 'bad'); return; }
    const url = URL.createObjectURL(await res.blob());
    const audio = new Audio(url);
    highlight(card, task.id);
    playing.audio = audio; playing.url = url;
    const bar = card.querySelector('.progress > span');
    audio.ontimeupdate = () => { if (audio.duration) bar.style.width = (100 * audio.currentTime / audio.duration) + '%'; };
    audio.onended = () => { bar.style.width = '0'; stopPlaying(); };
    audio.play().catch(stopPlaying);
  }

  function readAloud(task, card) {
    stopPlaying();
    highlight(card, task.id);
    const token = {}; playing.token = token;
    speak(task.textHi, () => { if (playing && playing.token === token) stopPlaying(); });
  }

  async function setStatus(task, status) {
    if (status === 'done' && !(await modal({ icon: task.icon, title: 'Ho gaya?' }))) return;
    try {
      await api('PATCH', `/api/tasks/${task.id}`, { status });
      navigator.vibrate && navigator.vibrate(80);
      toast(status === 'done' ? 'Shabaash! Kaam ho gaya' : 'Kaam shuru', 'good');
    } catch (e) { toast(e.message, 'bad'); }
    load();
  }

  function render() {
    const now = Date.now() + clockOffset;
    const all = data.tasks.map((t) => ({ t, s: dueState(t, now, data.soonMs) }))
      .sort((a, b) => ORDER[a.s.cls] - ORDER[b.s.cls] || a.t.dueAt - b.t.dueAt);

    const count = (c) => all.filter((x) => x.s.cls === c).length;
    const chip = (key, label) => el('button', {
      class: `chip ${key}${filter === key ? ' on' : ''}`, 'aria-pressed': String(filter === key),
      onclick: () => { filter = filter === key ? 'all' : key; stopPlaying(); render(); },
    }, label, key === 'all' ? null : el('span', { class: 'n' }, count(key)));
    $('alert-bar').replaceChildren(chip('all', 'Sab'), chip('late', 'Late'), chip('soon', 'Jaldi'), chip('today', 'Aaj'), chip('later', 'Baad'), chip('done', 'Ho gaya'));
    document.title = count('late') ? `(${count('late')} Late) Mera Kaam` : 'Mera Kaam';

    if (playing) return; // don't rebuild cards while something is playing
    const list = all.filter((x) => filter === 'all' || x.s.cls === filter);
    if (!list.length) {
      $('tasks').replaceChildren(el('p', { class: 'empty' }, ic('check'), filter === 'all' ? 'Koi kaam nahi' : 'Is rang ka koi kaam nahi'));
      return;
    }
    $('tasks').replaceChildren(...list.map(({ t, s }) => {
      const card = el('article', { class: `card ${s.cls}` });
      card.append(
        el('div', { class: 'card-head' },
          el('span', { class: 'icon-tile' }, t.icon),
          el('span', { class: 'due' }, el('span', { class: 'pill' }, s.label), t.status === 'done' ? null : el('small', {}, dueText(t, now)))),
        el('p', { class: 'task-text' }, t.textHi),
        el('div', { class: 'progress' }, el('span')),
        el('div', { class: 'actions' },
          t.hasAudio ? el('button', { class: 'btn primary', onclick: () => playVoice(t, card) }, ic('play'), 'Suno') : null,
          el('button', { class: 'btn', onclick: () => readAloud(t, card) }, ic('volume'), 'Padho'),
          t.status === 'todo' ? el('button', { class: 'btn', onclick: () => setStatus(t, 'doing') }, ic('start'), 'Shuru') : null,
          t.status !== 'done' ? el('button', { class: 'btn big ok', onclick: () => setStatus(t, 'done') }, ic('check'), 'Ho gaya') : null,
        ),
      );
      if (t.status === 'doing') card.querySelector('.due').append(el('div', { class: 'status-tag' }, ic('clock'), 'Chal raha hai'));
      return card;
    }));
  }

  load();
  setInterval(load, 30e3);                       // new tasks + colours refresh
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
