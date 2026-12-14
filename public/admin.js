'use strict';
(async () => {
  const { api, el, dueState, ORDER, dueText, toast, modal } = Kaam;
  const $ = (id) => document.getElementById(id);
  const me = await api('GET', '/api/me');
  if (me.role !== 'admin') { location.replace('/staff.html'); return; }
  $('logout').onclick = async () => { if (await modal({ icon: '🚪', title: 'Logout karna hai?' })) Kaam.logout(); };
  const bell = $('bell');
  bell.hidden = Kaam.pushEnabled();
  bell.onclick = async () => { try { await Kaam.enablePush(); bell.hidden = true; toast('🔔 Alert chalu ho gaya', 'good'); } catch (e) { toast('⚠️ ' + e.message, 'bad'); } };
  if (Kaam.pushEnabled()) Kaam.enablePush().catch(() => {});

  // ---------- tabs ----------
  function openTab(tab) {
    document.querySelectorAll('.tab').forEach((x) => { x.classList.toggle('on', x.dataset.tab === tab); x.setAttribute('aria-selected', String(x.dataset.tab === tab)); });
    for (const t of ['new', 'list', 'staff']) $('tab-' + t).hidden = t !== tab;
    if (tab === 'list') loadTasks();
    if (tab === 'staff') loadStaff();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.tab').forEach((b) => b.onclick = () => openTab(b.dataset.tab));

  // ---------- staff ----------
  let staff = [];
  let pickedStaff = 0;
  async function loadStaff() {
    staff = await api('GET', '/api/staff');
    const active = staff.filter((s) => s.active);
    // step 1 picker
    $('staff-choice').replaceChildren(...active.map((s) => el('button', {
      type: 'button', class: 'name-btn' + (s.id === pickedStaff ? ' on' : ''), cssColor: s.color, 'data-id': s.id,
      onclick: () => { pickedStaff = s.id; loadStaffPicker(); },
    }, el('span', { class: 'avatar', cssColor: s.color }, s.name.charAt(0).toUpperCase()), s.name)));
    if (!active.length) $('staff-choice').append(el('button', { type: 'button', class: 'btn', onclick: () => openTab('staff') }, '👥 Pehle staff jodo'));
    $('ok-1').hidden = !pickedStaff;
    // filter
    const f = $('filter-staff'); const cur = f.value;
    f.replaceChildren(el('option', { value: '' }, '👥 Sab staff'), ...staff.map((s) => el('option', { value: s.id }, s.name)));
    f.value = cur;
    // staff list
    $('staff-table').replaceChildren(...staff.map((s) => el('div', { class: 'staff-row' + (s.active ? '' : ' off') },
      el('span', { class: 'avatar', cssColor: s.color }, s.name.charAt(0).toUpperCase()),
      el('span', { class: 'info' }, el('b', {}, s.name), el('br'), el('span', { class: 'muted' }, s.active ? `${s.openTasks} kaam baaki` : '⛔ Band hai')),
      el('button', { class: 'btn', onclick: async () => {
        const p = await modal({ icon: '🔑', title: `${s.name} ka naya PIN`, ok: '✅ Badlo', cancel: '❌ Rehne do', input: { inputmode: 'numeric', placeholder: '4-6 number', maxlength: 6 } });
        if (!p) return;
        try { await api('PATCH', `/api/staff/${s.id}`, { pin: p }); toast('🔑 PIN badal gaya', 'good'); } catch (e) { toast('⚠️ ' + e.message, 'bad'); }
      } }, '🔑 PIN'),
      el('button', { class: s.active ? 'btn danger' : 'btn ok', onclick: async () => {
        if (s.active && !(await modal({ icon: '⛔', title: `${s.name} ko band karein?`, okClass: 'danger' }))) return;
        try { await api('PATCH', `/api/staff/${s.id}`, { active: !s.active }); toast(s.active ? '⛔ Band kar diya' : '✅ Chalu kar diya', 'good'); } catch (e) { toast('⚠️ ' + e.message, 'bad'); }
        loadStaff();
      } }, s.active ? '⛔ Band' : '✅ Chalu'),
    )));
  }
  function loadStaffPicker() {
    $('staff-choice').querySelectorAll('.name-btn').forEach((b) => b.classList.toggle('on', Number(b.dataset.id) === pickedStaff));
    $('ok-1').hidden = !pickedStaff;
  }
  $('staff-form').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      await api('POST', '/api/staff', { name: $('staff-name').value, pin: $('staff-pin').value });
      toast(`✅ ${$('staff-name').value} jud gaya`, 'good');
      $('staff-name').value = ''; $('staff-pin').value = '';
      loadStaff();
    } catch (e) { toast('⚠️ ' + e.message, 'bad'); }
  };

  // ---------- new task ----------
  const ICONS = ['🧹', '🧽', '🍳', '🚚', '🛒', '📞', '💰', '🔧', '📦', '🧺', '🪴', '🗑️', '🚗', '📋'];
  let icon = '📋';
  function drawIcons() {
    $('icon-choice').replaceChildren(...ICONS.map((i) => el('button', { type: 'button', class: 'icon-pick' + (i === icon ? ' on' : ''), 'aria-pressed': String(i === icon), onclick: () => { icon = i; drawIcons(); } }, i)));
  }
  drawIcons();
  const textOk = () => { $('ok-2').hidden = !($('text-hi').value.trim() || $('text-en').value.trim()); };
  $('text-en').oninput = textOk; $('text-hi').oninput = textOk;

  $('translate').onclick = async () => {
    const text = $('text-en').value.trim();
    if (!text) { toast('✏️ Pehle kaam likho', 'bad'); $('text-en').focus(); return; }
    const btn = $('translate'); btn.disabled = true; btn.textContent = '⏳ Bana rahe hain...';
    try {
      const r = await api('POST', '/api/translate', { text });
      $('text-hi').value = r.text; icon = r.icon; drawIcons(); textOk();
    } catch (e) { toast('⚠️ ' + e.message, 'bad'); }
    btn.disabled = false; btn.textContent = '✨ Simple Hinglish banao';
  };

  const pad = (n) => String(n).padStart(2, '0');
  const toLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const quick = [
    ['⏱️ 1 ghanta', () => new Date(Date.now() + 3600e3)],
    ['⏱️ 3 ghante', () => new Date(Date.now() + 3 * 3600e3)],
    ['🌆 Aaj shaam 6', () => { const d = new Date(); d.setHours(18, 0, 0, 0); return d; }],
    ['🌅 Kal subah 10', () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d; }],
  ];
  let quickPicked = -1;
  function drawQuick() {
    $('due-quick').replaceChildren(...quick.map(([label, fn], i) => el('button', {
      type: 'button', class: 'btn' + (i === quickPicked ? ' on' : ''),
      onclick: () => { quickPicked = i; $('due-at').value = toLocal(fn()); drawQuick(); showWhen(); },
    }, label)));
  }
  function showWhen() {
    const t = new Date($('due-at').value).getTime();
    $('when').textContent = t ? `🗓️ ${new Date(t).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}` : '';
    $('ok-3').hidden = !t;
  }
  $('due-at').oninput = () => { quickPicked = -1; drawQuick(); showWhen(); };
  drawQuick();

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
    catch { toast('🎤 Mic allow karo (HTTPS chahiye)', 'bad'); return; }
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
      $('rec').classList.remove('rec-on'); $('rec').textContent = '🎤 Dobara';
    };
    recorder.start();
    const started = Date.now();
    $('rec').classList.add('rec-on'); $('rec').textContent = '⏹️ Stop';
    recTimer = setInterval(() => {
      const s = Math.round((Date.now() - started) / 1000);
      $('rec-time').textContent = `🔴 ${s}s / 120s`;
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
    if (!pickedStaff) { toast('1️⃣ Staff chuno', 'bad'); $('staff-choice').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!$('text-en').value.trim()) { toast('2️⃣ Kaam likho', 'bad'); $('text-en').focus(); return; }
    if (!$('text-hi').value.trim()) $('text-hi').value = $('text-en').value.trim();
    const due = new Date($('due-at').value).getTime();
    if (!due) { toast('3️⃣ Time chuno', 'bad'); $('due-quick').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const btn = $('save'); btn.disabled = true; btn.textContent = '⏳ Bhej rahe hain...';
    try {
      const task = await api('POST', '/api/tasks', { staffId: pickedStaff, textEn: $('text-en').value, textHi: $('text-hi').value, icon, dueAt: due });
      if (audioBlob) await api('POST', `/api/tasks/${task.id}/audio`, audioBlob, audioBlob.type);
      toast(`✅ ${task.staffName} ko kaam bhej diya`, 'good');
      $('text-en').value = ''; $('text-hi').value = ''; $('due-at').value = ''; icon = '📋'; quickPicked = -1;
      drawIcons(); drawQuick(); showWhen(); textOk(); clearRecording();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { toast('⚠️ ' + e.message, 'bad'); }
    btn.disabled = false; btn.textContent = '🚀 Kaam bhejo';
  };

  // ---------- task list ----------
  let data = { tasks: [], now: Date.now(), soonMs: 2 * 3600e3 };
  let filter = 'all';
  async function loadTasks() {
    try { data = await api('GET', '/api/tasks'); renderTasks(); } catch {}
  }
  $('filter-staff').onchange = renderTasks;
  let playingAudio = null;
  async function play(t, card) {
    if (playingAudio) { playingAudio.pause(); playingAudio = null; document.querySelectorAll('.card.playing').forEach((c) => c.classList.remove('playing')); return; }
    const r = await fetch(`/api/tasks/${t.id}/audio`, { credentials: 'same-origin' });
    if (!r.ok) { toast('⚠️ Voice note nahi mila', 'bad'); return; }
    const url = URL.createObjectURL(await r.blob());
    playingAudio = new Audio(url); card.classList.add('playing');
    playingAudio.onended = () => { card.classList.remove('playing'); URL.revokeObjectURL(url); playingAudio = null; };
    playingAudio.play();
  }
  async function act(fn, msg) {
    try { await fn(); toast(msg, 'good'); } catch (e) { toast('⚠️ ' + e.message, 'bad'); }
    loadTasks();
  }
  function renderTasks() {
    const now = data.now;
    const all = data.tasks.map((t) => ({ t, s: dueState(t, now, data.soonMs) }));
    const lateCount = all.filter((x) => x.s.cls === 'late').length;
    $('late-badge').hidden = !lateCount; $('late-badge').textContent = lateCount;
    const fid = Number($('filter-staff').value || 0);
    const mine = all.filter((x) => !fid || x.t.staffId === fid);
    const c = (k) => mine.filter((x) => x.s.cls === k).length;
    const chip = (key, label) => el('button', {
      class: `chip ${key}${filter === key ? ' on' : ''}`, 'aria-pressed': String(filter === key),
      onclick: () => { filter = filter === key ? 'all' : key; renderTasks(); },
    }, label, key === 'all' ? null : el('span', { class: 'n' }, c(key)));
    $('alert-bar').replaceChildren(chip('all', '📋 Sab'), chip('late', '🔴 Late'), chip('soon', '🟠 Jaldi'), chip('today', '🟡 Aaj'), chip('later', '🟢 Baad'), chip('done', '✅'));
    const list = mine.filter((x) => filter === 'all' || x.s.cls === filter)
      .sort((a, b) => ORDER[a.s.cls] - ORDER[b.s.cls] || a.t.dueAt - b.t.dueAt);
    if (!list.length) { $('task-list').replaceChildren(el('p', { class: 'empty' }, el('b', {}, '📭'), 'Koi kaam nahi')); return; }
    $('task-list').replaceChildren(...list.map(({ t, s }) => {
      const card = el('article', { class: `card ${s.cls}` });
      card.append(
        el('div', { class: 'card-head' },
          el('span', { class: 'icon-tile' }, t.icon),
          el('span', {}, el('span', { class: 'who', cssColor: t.staffColor }, t.staffName)),
          el('span', { class: 'due' }, el('span', { class: 'pill' }, `${s.emoji} ${s.label}`), t.status === 'done' ? null : el('small', {}, dueText(t, now)))),
        el('p', { class: 'task-text' }, t.textHi),
        el('p', { class: 'sub-text' }, t.textEn),
        el('div', { class: 'actions' },
          t.hasAudio ? el('button', { class: 'btn', 'aria-label': 'Play', onclick: () => play(t, card) }, '▶️') : null,
          t.status !== 'done' ? el('button', { class: 'btn', onclick: () => act(() => api('PATCH', `/api/tasks/${t.id}`, { dueAt: Math.max(t.dueAt, Date.now()) + 3600e3 }), '⏰ 1 ghanta badha diya') }, '⏰ +1 ghanta') : null,
          t.status !== 'done' ? el('button', { class: 'btn ok', onclick: () => act(() => api('PATCH', `/api/tasks/${t.id}`, { status: 'done' }), '✅ Done') }, '✅ Done') : null,
          el('button', { class: 'btn danger', 'aria-label': 'Delete', onclick: async () => {
            if (await modal({ icon: '🗑️', title: 'Delete karein?', okClass: 'danger' })) act(() => api('DELETE', `/api/tasks/${t.id}`), '🗑️ Delete ho gaya');
          } }, '🗑️'),
        ));
      if (t.status === 'doing') card.append(el('div', { class: 'status-tag' }, '✋ Chal raha'));
      return card;
    }));
  }

  await loadStaff();
  loadTasks();
  setInterval(() => { if (!playingAudio) loadTasks(); }, 30e3);
})();
