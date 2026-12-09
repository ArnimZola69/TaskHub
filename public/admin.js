'use strict';
(async () => {
  const { api, el, dueState, ORDER, dueText } = Kaam;
  const $ = (id) => document.getElementById(id);
  const me = await api('GET', '/api/me');
  if (me.role !== 'admin') { location.replace('/staff.html'); return; }
  $('logout').onclick = Kaam.logout;
  const bell = $('bell');
  bell.hidden = Kaam.pushEnabled();
  bell.onclick = async () => { try { await Kaam.enablePush(); bell.hidden = true; } catch (e) { alert(e.message); } };
  if (Kaam.pushEnabled()) Kaam.enablePush().catch(() => {});

  // ---------- tabs ----------
  let tab = 'new';
  document.querySelectorAll('.tab').forEach((b) => b.onclick = () => {
    tab = b.dataset.tab;
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === b));
    for (const t of ['new', 'list', 'staff']) $('tab-' + t).hidden = t !== tab;
    if (tab === 'list') loadTasks();
    if (tab === 'staff') loadStaff();
  });

  // ---------- staff ----------
  let staff = [];
  async function loadStaff() {
    staff = await api('GET', '/api/staff');
    const active = staff.filter((s) => s.active);
    // step 1 picker
    const picked = Number($('staff-choice').dataset.value || 0);
    $('staff-choice').replaceChildren(...active.map((s) => el('button', {
      type: 'button', class: 'name-btn' + (s.id === picked ? ' on' : ''), cssColor: s.color,
      onclick: (e) => { $('staff-choice').dataset.value = s.id; $('staff-choice').querySelectorAll('.name-btn').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); },
    }, el('span', { class: 'avatar' }, s.name.charAt(0).toUpperCase()), s.name)));
    if (!active.length) $('staff-choice').append(el('p', { class: 'msg' }, 'Pehle 👥 Staff tab mein staff jodiye.'));
    // filter
    const f = $('filter-staff'); const cur = f.value;
    f.replaceChildren(el('option', { value: '' }, 'Sab staff'), ...staff.map((s) => el('option', { value: s.id }, s.name)));
    f.value = cur;
    // staff table
    $('staff-table').replaceChildren(...staff.map((s) => el('div', { class: 'staff-row' + (s.active ? '' : ' off') },
      el('span', { class: 'avatar', cssColor: s.color }, s.name.charAt(0).toUpperCase()),
      el('b', {}, s.name), el('span', { class: 'muted' }, `${s.openTasks} kaam`),
      el('button', { class: 'btn', onclick: async () => {
        const p = prompt(`${s.name} ka naya PIN (4-6 number):`);
        if (!p) return;
        try { await api('PATCH', `/api/staff/${s.id}`, { pin: p }); alert('PIN badal gaya'); } catch (e) { alert(e.message); }
      } }, '🔑 PIN'),
      el('button', { class: 'btn', onclick: async () => {
        if (s.active && !confirm(`${s.name} ko band karein? Woh login nahi kar payega.`)) return;
        await api('PATCH', `/api/staff/${s.id}`, { active: !s.active }); loadStaff();
      } }, s.active ? '⛔ Band' : '✅ Chalu'),
    )));
  }
  $('staff-form').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      await api('POST', '/api/staff', { name: $('staff-name').value, pin: $('staff-pin').value });
      $('staff-name').value = ''; $('staff-pin').value = ''; $('staff-msg').textContent = '✅ Staff jud gaya';
      loadStaff();
    } catch (e) { $('staff-msg').textContent = '❌ ' + e.message; }
  };

  // ---------- new task ----------
  const ICONS = ['🧹', '🧽', '🍳', '🚚', '🛒', '📞', '💰', '🔧', '📦', '🧺', '🪴', '🗑️', '🚗', '📋'];
  let icon = '📋';
  function drawIcons() {
    $('icon-choice').replaceChildren(...ICONS.map((i) => el('button', { type: 'button', class: 'icon-btn' + (i === icon ? ' on' : ''), onclick: () => { icon = i; drawIcons(); } }, i)));
  }
  drawIcons();

  $('translate').onclick = async () => {
    const text = $('text-en').value.trim();
    if (!text) return;
    $('translate').disabled = true;
    try {
      const r = await api('POST', '/api/translate', { text });
      $('text-hi').value = r.text; icon = r.icon; drawIcons();
    } catch (e) { $('new-msg').textContent = '❌ ' + e.message; }
    $('translate').disabled = false;
  };

  const pad = (n) => String(n).padStart(2, '0');
  const toLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const quick = [
    ['1 ghanta', () => new Date(Date.now() + 3600e3)],
    ['3 ghante', () => new Date(Date.now() + 3 * 3600e3)],
    ['Aaj shaam 6', () => { const d = new Date(); d.setHours(18, 0, 0, 0); return d; }],
    ['Kal subah 10', () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d; }],
  ];
  $('due-quick').append(...quick.map(([label, fn]) => el('button', { type: 'button', class: 'btn', onclick: () => { $('due-at').value = toLocal(fn()); } }, label)));

  // Voice note recording (max 2 minutes).
  let recorder = null; let audioBlob = null; let recTimer = null;
  function pickMime() {
    for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }
  $('rec').onclick = async () => {
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { alert('Mic allow karein (HTTPS chahiye)'); return; }
    const chunks = [];
    const mimeType = pickMime();
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(recTimer); $('rec-time').textContent = '';
      audioBlob = new Blob(chunks, { type: (recorder.mimeType || 'audio/webm').split(';')[0] });
      $('rec-preview').src = URL.createObjectURL(audioBlob);
      $('rec-preview').hidden = false; $('rec-del').hidden = false;
      $('rec').textContent = '🎤 Dobara record';
    };
    recorder.start();
    const started = Date.now();
    $('rec').textContent = '⏹️ Stop';
    recTimer = setInterval(() => {
      const s = Math.round((Date.now() - started) / 1000);
      $('rec-time').textContent = `🔴 ${s}s`;
      if (s >= 120) recorder.stop();
    }, 500);
  };
  function clearRecording() {
    audioBlob = null; $('rec-preview').hidden = true; $('rec-del').hidden = true;
    $('rec-preview').removeAttribute('src'); $('rec').textContent = '🎤 Record';
  }
  $('rec-del').onclick = clearRecording;

  $('new-form').onsubmit = async (ev) => {
    ev.preventDefault();
    const msg = $('new-msg');
    const staffId = Number($('staff-choice').dataset.value || 0);
    if (!staffId) { msg.textContent = '❌ Staff chuniye (step 1)'; return; }
    if (!$('text-hi').value.trim()) $('text-hi').value = $('text-en').value.trim();
    const due = new Date($('due-at').value).getTime();
    if (!due) { msg.textContent = '❌ Time chuniye (step 3)'; return; }
    $('save').disabled = true;
    try {
      const task = await api('POST', '/api/tasks', { staffId, textEn: $('text-en').value, textHi: $('text-hi').value, icon, dueAt: due });
      if (audioBlob) await api('POST', `/api/tasks/${task.id}/audio`, audioBlob, audioBlob.type);
      msg.textContent = `✅ Kaam bhej diya: ${task.staffName}`;
      $('text-en').value = ''; $('text-hi').value = ''; $('due-at').value = ''; icon = '📋'; drawIcons(); clearRecording();
    } catch (e) { msg.textContent = '❌ ' + e.message; }
    $('save').disabled = false;
  };

  // ---------- task list ----------
  let data = { tasks: [], now: Date.now(), soonMs: 2 * 3600e3 };
  async function loadTasks() {
    try { data = await api('GET', '/api/tasks'); renderTasks(); } catch {}
  }
  $('filter-staff').onchange = renderTasks;
  let playingAudio = null;
  async function play(t, card) {
    if (playingAudio) { playingAudio.pause(); playingAudio = null; document.querySelectorAll('.card.playing').forEach((c) => c.classList.remove('playing')); return; }
    const r = await fetch(`/api/tasks/${t.id}/audio`, { credentials: 'same-origin' });
    if (!r.ok) return;
    const url = URL.createObjectURL(await r.blob());
    playingAudio = new Audio(url); card.classList.add('playing');
    playingAudio.onended = () => { card.classList.remove('playing'); URL.revokeObjectURL(url); playingAudio = null; };
    playingAudio.play();
  }
  function renderTasks() {
    const now = data.now;
    const all = data.tasks.map((t) => ({ t, s: dueState(t, now, data.soonMs) }));
    const lateCount = all.filter((x) => x.s.cls === 'late').length;
    $('late-badge').hidden = !lateCount; $('late-badge').textContent = lateCount;
    const fid = Number($('filter-staff').value || 0);
    const list = all.filter((x) => !fid || x.t.staffId === fid).sort((a, b) => ORDER[a.s.cls] - ORDER[b.s.cls] || a.t.dueAt - b.t.dueAt);
    const c = (k) => list.filter((x) => x.s.cls === k).length;
    $('alert-bar').replaceChildren(
      el('span', { class: 'chip late' }, `🔴 Late ${c('late')}`), el('span', { class: 'chip soon' }, `🟠 Jaldi ${c('soon')}`),
      el('span', { class: 'chip today' }, `🟡 Aaj ${c('today')}`), el('span', { class: 'chip later' }, `🟢 Baad ${c('later')}`),
      el('span', { class: 'chip done' }, `✅ ${c('done')}`));
    if (!list.length) { $('task-list').replaceChildren(el('p', { class: 'empty' }, 'Koi kaam nahi')); return; }
    $('task-list').replaceChildren(...list.map(({ t, s }) => {
      const card = el('article', { class: `card ${s.cls}` });
      card.append(
        el('div', { class: 'card-head' },
          el('span', { class: 'big-icon' }, t.icon),
          el('span', { class: 'who', cssColor: t.staffColor }, t.staffName),
          el('span', { class: 'due' }, `${s.emoji} ${s.label}`, el('small', {}, t.status === 'done' ? '' : dueText(t, now)))),
        el('p', { class: 'task-text' }, t.textHi),
        el('p', { class: 'muted' }, t.textEn),
        el('div', { class: 'actions' },
          t.hasAudio ? el('button', { class: 'btn', onclick: () => play(t, card) }, '▶️') : null,
          t.status === 'doing' ? el('span', { class: 'muted' }, '✋ Chal raha') : null,
          t.status !== 'done' ? el('button', { class: 'btn', onclick: async () => { await api('PATCH', `/api/tasks/${t.id}`, { dueAt: Math.max(t.dueAt, Date.now()) + 3600e3 }); loadTasks(); } }, '⏰ +1 ghanta') : null,
          t.status !== 'done' ? el('button', { class: 'btn ok', onclick: async () => { await api('PATCH', `/api/tasks/${t.id}`, { status: 'done' }); loadTasks(); } }, '✅') : null,
          el('button', { class: 'btn danger', onclick: async () => { if (confirm('Delete karein?')) { await api('DELETE', `/api/tasks/${t.id}`); loadTasks(); } } }, '🗑️'),
        ));
      return card;
    }));
  }

  await loadStaff();
  loadTasks();
  setInterval(() => { if (!playingAudio) loadTasks(); }, 30e3);
})();
