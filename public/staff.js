'use strict';
(async () => {
  const { api, el, dueState, ORDER, dueText, speak } = Kaam;
  const $ = (id) => document.getElementById(id);
  const me = await api('GET', '/api/me');
  if (me.role === 'admin') { location.replace('/admin.html'); return; }
  $('me').textContent = '👤 ' + me.name;
  $('logout').onclick = Kaam.logout;

  const bell = $('bell');
  bell.hidden = Kaam.pushEnabled();
  bell.onclick = async () => {
    try { await Kaam.enablePush(); bell.hidden = true; } catch (e) { alert(e.message); }
  };
  if (Kaam.pushEnabled()) Kaam.enablePush().catch(() => {}); // refresh subscription quietly

  let data = { tasks: [], now: Date.now(), soonMs: 2 * 3600e3 };
  let clockOffset = 0;   // server time - phone time
  let playing = null;    // { id, audio, url }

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
    speechSynthesis && speechSynthesis.cancel();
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
    if (!res.ok) return;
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

  function askDone(task) {
    return new Promise((resolve) => {
      $('confirm-icon').textContent = task.icon;
      $('confirm').hidden = false;
      $('confirm-yes').onclick = () => { $('confirm').hidden = true; resolve(true); };
      $('confirm-no').onclick = () => { $('confirm').hidden = true; resolve(false); };
    });
  }

  async function setStatus(task, status) {
    if (status === 'done' && !(await askDone(task))) return;
    try { await api('PATCH', `/api/tasks/${task.id}`, { status }); navigator.vibrate && navigator.vibrate(80); }
    catch (e) { alert(e.message); }
    load();
  }

  function render() {
    const now = Date.now() + clockOffset;
    const tasks = data.tasks.map((t) => ({ t, s: dueState(t, now, data.soonMs) }))
      .sort((a, b) => ORDER[a.s.cls] - ORDER[b.s.cls] || a.t.dueAt - b.t.dueAt);

    const count = (c) => tasks.filter((x) => x.s.cls === c).length;
    $('alert-bar').replaceChildren(
      el('span', { class: 'chip late' }, `🔴 ${count('late')}`),
      el('span', { class: 'chip soon' }, `🟠 ${count('soon')}`),
      el('span', { class: 'chip today' }, `🟡 ${count('today')}`),
      el('span', { class: 'chip later' }, `🟢 ${count('later')}`),
      el('span', { class: 'chip done' }, `✅ ${count('done')}`),
    );
    document.title = count('late') ? `🔴 ${count('late')} Late - Mera Kaam` : 'Mera Kaam';

    if (playing) return; // don't rebuild cards while something is playing
    if (!tasks.length) { $('tasks').replaceChildren(el('p', { class: 'empty' }, '😊 Koi kaam nahi')); return; }
    $('tasks').replaceChildren(...tasks.map(({ t, s }) => {
      const card = el('article', { class: `card ${s.cls}` });
      card.append(
        el('div', { class: 'card-head' },
          el('span', { class: 'big-icon' }, t.icon),
          el('span', { class: 'due' }, `${s.emoji} ${s.label}`, el('small', {}, t.status === 'done' ? '' : dueText(t, now)))),
        el('p', { class: 'task-text' }, t.textHi),
        el('div', { class: 'progress' }, el('span')),
        el('div', { class: 'actions' },
          t.hasAudio ? el('button', { class: 'btn big voice', onclick: () => playVoice(t, card) }, '▶️ Suno') : null,
          el('button', { class: 'btn big', onclick: () => readAloud(t, card) }, '🔊 Padho'),
          t.status === 'todo' ? el('button', { class: 'btn big', onclick: () => setStatus(t, 'doing') }, '✋ Shuru') : null,
          t.status !== 'done' ? el('button', { class: 'btn big ok', onclick: () => setStatus(t, 'done') }, '✅ Ho gaya') : null,
        ),
      );
      if (t.status === 'doing') card.append(el('div', { class: 'doing-tag' }, '✋ Chal raha hai'));
      return card;
    }));
  }

  load();
  setInterval(load, 30e3);                       // new tasks + colours refresh
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
})();
