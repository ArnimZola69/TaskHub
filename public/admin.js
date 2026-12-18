'use strict';
(async () => {
  const { api, el, dueState, ORDER, dueText, toast, modal, form, ic } = Kaam;
  Kaam.paintIcons();
  // Set a button's text without losing its icon.
  const label = (btn, text) => { const sp = btn.querySelector('span'); if (sp) sp.textContent = text; else btn.textContent = text; };
  const $ = (id) => document.getElementById(id);
  const me = await api('GET', '/api/me');
  if (me.role !== 'admin') { location.replace('/staff.html'); return; }
  $('logout').onclick = async () => { if (await modal({ icon: 'logout', title: 'Logout karna hai?' })) Kaam.logout(); };
  const bell = $('bell');
  bell.hidden = Kaam.pushEnabled();
  bell.onclick = async () => { try { await Kaam.enablePush(); bell.hidden = true; toast('Notifications on', 'good'); } catch (e) { toast(e.message, 'bad'); } };
  if (Kaam.pushEnabled()) Kaam.enablePush().catch(() => {});

  // ---------- tabs ----------
  function openTab(tab) {
    document.querySelectorAll('.tab').forEach((x) => { x.classList.toggle('on', x.dataset.tab === tab); x.setAttribute('aria-selected', String(x.dataset.tab === tab)); });
    for (const t of ['new', 'list', 'staff', 'settings']) $('tab-' + t).hidden = t !== tab;
    if (tab === 'list') loadTasks();
    if (tab === 'staff') loadStaff();
    if (tab === 'settings') loadSettings();
    window.scrollTo({ top: 0 });
  }
  document.querySelectorAll('.tab').forEach((b) => b.onclick = () => openTab(b.dataset.tab));

  // ---------- staff & groups (sections) ----------
  let staff = []; let groups = [];
  let data = { tasks: [], now: Date.now(), soonMs: 2 * 3600e3 };
  let pickedStaff = 0;
  const avatar = (st) => el('span', { class: 'avatar', cssColor: st.color }, st.name.charAt(0).toUpperCase());
  const groupOptions = () => [{ value: '', label: '— Koi group nahi —' }, ...groups.map((g) => ({ value: g.id, label: g.name }))];
  // Group chosen in the left panel: 'all', 'none' (no group) or a group id.
  let currentGroup = 'all';
  const inGroup = (gid) => currentGroup === 'all' || (currentGroup === 'none' ? !gid : gid === currentGroup);
  // Groups in the owner's order, then "no group", limited to the chosen group.
  // Only sections that have someone (or all groups when wanted).
  function sections(list, { showEmpty = false } = {}) {
    const out = groups.map((g) => ({ group: g, people: list.filter((x) => x.groupId === g.id) }));
    out.push({ group: null, people: list.filter((x) => !x.groupId) });
    return out.filter((sct) => inGroup(sct.group ? sct.group.id : null))
      .filter((sct) => sct.people.length || (showEmpty && sct.group));
  }

  async function loadStaff() {
    ({ staff, groups } = await api('GET', '/api/staff'));
    if (currentGroup !== 'all' && currentGroup !== 'none' && !groups.some((g) => g.id === currentGroup)) currentGroup = 'all';
    drawPicker(); drawStaffTab(); drawFilter(); drawSidebar();
  }

  // Step 1 of "Naya Kaam": staff under their group headings.
  function drawPicker() {
    const active = staff.filter((x) => x.active);
    const parts = [];
    for (const { group, people } of sections(active)) {
      if (groups.length) parts.push(el('div', { class: 'picker-head' }, el('span', { class: 'dot', cssColor: group ? group.color : '#6b7394' }), group ? group.name : 'Bina group'));
      parts.push(...people.map((st) => el('button', {
        type: 'button', class: 'name-btn' + (st.id === pickedStaff ? ' on' : ''), cssColor: st.color,
        onclick: () => { pickedStaff = st.id; drawPicker(); },
      }, avatar(st), st.name)));
    }
    if (!active.length) parts.push(el('button', { type: 'button', class: 'btn', onclick: () => openTab('staff') }, 'Pehle staff jodo'));
    $('staff-choice').replaceChildren(...parts);
    $('ok-1').hidden = !pickedStaff;
  }

  function drawStaffTab() {
    const parts = [];
    for (const { group, people } of sections(staff, { showEmpty: true })) {
      parts.push(el('div', { class: 'section' },
        el('div', { class: 'section-head' },
          el('span', { class: 'dot', cssColor: group ? group.color : '#6b7394' }),
          group ? group.name : 'Bina group', el('span', { class: 'count' }, `(${people.length})`),
          el('span', { class: 'spacer' }),
          group ? el('button', { class: 'btn icon', 'aria-label': 'Move up', title: 'Upar', onclick: () => moveGroup(group, 'up') }, ic('up')) : null,
          group ? el('button', { class: 'btn icon', 'aria-label': 'Move down', title: 'Neeche', onclick: () => moveGroup(group, 'down') }, ic('down')) : null,
          group ? el('button', { class: 'btn', onclick: () => editGroup(group) }, ic('edit'), 'Rename') : null,
          group ? el('button', { class: 'btn icon danger', 'aria-label': 'Delete group', title: 'Delete group', onclick: () => deleteGroup(group, people.length) }, ic('trash')) : null),
        ...people.map((st) => el('div', { class: 'staff-row' + (st.active ? '' : ' off'), role: 'button', tabindex: '0', onclick: () => editStaff(st), onkeydown: (e) => { if (e.key === 'Enter') editStaff(st); } },
          avatar(st),
          el('span', { class: 'info' }, el('b', {}, st.name), el('br'), el('span', { class: 'muted' }, st.active ? `${st.openTasks} kaam baaki` : 'Band hai (login nahi)')),
          el('span', { class: 'btn' }, ic('edit'), 'Edit'))),
        people.length ? null : el('p', { class: 'muted' }, 'Is group mein abhi koi nahi. Staff ko Edit karke yahan daalo.')));
    }
    if (!staff.length) parts.push(el('p', { class: 'empty' }, ic('users'), 'Abhi koi staff nahi. "Staff jodo" dabao.'));
    $('staff-sections').replaceChildren(...parts);
  }

  $('add-staff').onclick = async () => {
    const done = await form({
      icon: 'user', title: 'Naya staff', ok: 'Add staff',
      fields: [
        { name: 'name', label: 'Naam', maxlength: 40, placeholder: 'jaise: Ramesh' },
        { name: 'pin', label: 'PIN (4-6 number)', type: 'pin', maxlength: 6, hint: 'Staff yahi PIN daal ke login karega' },
        { name: 'groupId', label: 'Group', type: 'select', options: groupOptions(), value: '' },
      ],
      submit: (v) => api('POST', '/api/staff', { name: v.name, pin: v.pin, groupId: v.groupId || null }),
    });
    if (done) { toast('Staff added', 'good'); loadStaff(); }
  };

  async function editStaff(st) {
    const done = await form({
      icon: 'edit', title: st.name,
      fields: [
        { name: 'name', label: 'Naam', value: st.name, maxlength: 40 },
        { name: 'groupId', label: 'Group', type: 'select', options: groupOptions(), value: st.groupId || '' },
        { name: 'pin', label: 'Naya PIN (khaali chhodo to same rahega)', type: 'pin', maxlength: 6, placeholder: '4-6 number' },
        { name: 'active', label: 'Chalu hai (login kar sakta hai)', type: 'toggle', value: !!st.active },
      ],
      submit: async (v) => {
        const patch = {};
        if (v.name !== st.name) patch.name = v.name;
        if (String(v.groupId) !== String(st.groupId || '')) patch.groupId = v.groupId || null;
        if (v.pin) patch.pin = v.pin;
        if (v.active !== !!st.active) patch.active = v.active;
        if (Object.keys(patch).length) await api('PATCH', `/api/staff/${st.id}`, patch);
      },
    });
    if (done) { toast('Saved', 'good'); loadStaff(); }
  }

  $('add-group').onclick = async () => {
    const done = await form({
      icon: 'folder', title: 'Naya group', ok: 'Create',
      fields: [{ name: 'name', label: 'Group ka naam', maxlength: 30, placeholder: 'jaise: Kitchen, Delivery, Safai' }],
      submit: (v) => api('POST', '/api/groups', { name: v.name }),
    });
    if (done) { toast('Group created', 'good'); loadStaff(); }
  };
  async function editGroup(g) {
    const done = await form({
      icon: 'edit', title: 'Rename group',
      fields: [{ name: 'name', label: 'Naam', value: g.name, maxlength: 30 }],
      submit: (v) => api('PATCH', `/api/groups/${g.id}`, { name: v.name }),
    });
    if (done) { toast('Group renamed', 'good'); loadStaff(); }
  }
  async function deleteGroup(g, n) {
    if (!(await modal({ icon: 'trash', ok: 'Delete', cancel: 'Cancel', title: `"${g.name}" group delete karein?${n ? ` ${n} staff "Bina group" mein chale jayenge.` : ''}`, okClass: 'danger' }))) return;
    try { await api('DELETE', `/api/groups/${g.id}`); toast('Group deleted', 'good'); } catch (e) { toast(e.message, 'bad'); }
    loadStaff();
  }

  // Task-list filter: a whole group or one person.
  function drawFilter() {
    const f = $('filter-staff'); const cur = f.value;
    // Group comes from the left panel; this list picks one person inside it.
    f.replaceChildren(el('option', { value: '' }, 'Sab staff'),
      ...staff.filter((st) => inGroup(st.groupId)).map((st) => el('option', { value: `s:${st.id}` }, st.name)));
    f.value = [...f.options].some((o) => o.value === cur) ? cur : '';
  }

  async function moveGroup(g, dir) {
    try { await api('PATCH', `/api/groups/${g.id}`, { move: dir }); } catch (e) { toast(e.message, 'bad'); }
    loadStaff();
  }

  // ---------- left groups panel ----------
  const narrow = window.matchMedia('(max-width: 899px)');
  function setPanel(open) {
    if (narrow.matches) { document.body.classList.toggle('side-open', open); $('side-backdrop').hidden = !open; }
    else { document.body.classList.toggle('side-closed', !open); try { localStorage.setItem('kaam_side', open ? 'open' : 'closed'); } catch {} }
    $('side-toggle').setAttribute('aria-expanded', String(open));
  }
  const panelOpen = () => (narrow.matches ? document.body.classList.contains('side-open') : !document.body.classList.contains('side-closed'));
  $('side-toggle').onclick = () => setPanel(!panelOpen());
  $('side-close').onclick = () => setPanel(false);
  $('side-backdrop').onclick = () => setPanel(false);
  $('side-add-group').onclick = () => $('add-group').onclick();
  try { if (!narrow.matches && localStorage.getItem('kaam_side') === 'closed') setPanel(false); } catch {}
  $('side-toggle').setAttribute('aria-expanded', String(panelOpen()));

  function selectGroup(key) {
    currentGroup = key;
    $('filter-staff').value = '';
    drawPicker(); drawStaffTab(); drawFilter(); renderTasks();
    const g = groups.find((x) => x.id === key);
    $('scope').hidden = key === 'all';
    $('scope-name').textContent = key === 'none' ? 'Bina group' : g ? g.name : '';
    $('scope').querySelector('.dot').style.setProperty('--c', g ? g.color : '#6b7394');
    if (narrow.matches) setPanel(false);
  }
  $('scope-clear').onclick = () => selectGroup('all');

  function drawSidebar() {
    const tasks = data.tasks || [];
    const lateIn = (pred) => tasks.filter((t) => pred(t.groupId) && dueState(t, data.now, data.soonMs).cls === 'late').length;
    const item = (key, lead, name, count, late, color) => el('button', {
      class: 'side-item' + (currentGroup === key ? ' on' : ''), cssColor: color, 'aria-current': currentGroup === key ? 'true' : null,
      onclick: () => selectGroup(key),
    }, el('span', { class: 'idx' }, lead), el('span', { class: 'side-name' }, name),
      late ? el('span', { class: 'badge', title: 'Late' }, late) : null, el('span', { class: 'side-count' }, count));
    const ungrouped = staff.filter((st) => !st.groupId).length;
    $('group-nav').replaceChildren(...[
      item('all', ic('users'), 'Sab groups', staff.length, lateIn(() => true), null),
      ...groups.map((g, i) => item(g.id, String(i + 1), g.name, staff.filter((st) => st.groupId === g.id).length, lateIn((gid) => gid === g.id), g.color)),
      ungrouped || !groups.length ? item('none', '–', 'Bina group', ungrouped, lateIn((gid) => !gid), null) : null,
      groups.length ? null : el('p', { class: 'muted side-hint' }, 'Abhi koi group nahi. Kitchen, Delivery jaise groups banao.')].filter(Boolean));
  }

  // ---------- settings ----------
  let me2 = me;
  async function loadSettings() {
    me2 = await api('GET', '/api/me');
    $('my-username').textContent = me2.username || me2.name;
    $('default-warn').hidden = !me2.defaultPassword;
    $('settings-dot').hidden = !me2.defaultPassword;
    $('push-state').textContent = Kaam.pushEnabled() ? 'Is device par chalu hai' : 'Is device par band hai';
    drawThemes();
    $('push-on').hidden = Kaam.pushEnabled();
  }
  $('change-pass').onclick = async () => {
    const done = await form({
      icon: 'key', title: 'Password badlo', ok: 'Change password',
      fields: [
        { name: 'current', label: 'Abhi wala password', type: 'password' },
        { name: 'next', label: 'Naya password', type: 'password', autocomplete: 'new-password', hint: 'Kam se kam 10 akshar' },
        { name: 'again', label: 'Naya password dobara', type: 'password', autocomplete: 'new-password' },
      ],
      submit: async (v) => {
        if (v.next.length < 10) throw new Error('Naya password kam se kam 10 akshar ka ho');
        if (v.next !== v.again) throw new Error('Dono naye password alag hain');
        try { await api('POST', '/api/account/password', { current: v.current, next: v.next }); }
        catch (e) { throw new Error(e.message === 'Wrong current password' ? 'Abhi wala password galat hai' : e.message); }
      },
    });
    if (done) { toast('Password changed. Other devices signed out.', 'good'); loadSettings(); }
  };
  $('push-on').onclick = async () => { try { await Kaam.enablePush(); toast('Notifications on', 'good'); bell.hidden = true; } catch (e) { toast(e.message, 'bad'); } loadSettings(); };
  // Theme picker: applies instantly, saved on this device.
  function drawThemes() {
    const cur = Kaam.currentTheme();
    $('theme-grid').replaceChildren(...Kaam.THEMES.map((t) => el('button', {
      type: 'button', class: 'theme-opt' + (t.id === cur ? ' on' : ''), 'aria-pressed': String(t.id === cur),
      onclick: () => { Kaam.setTheme(t.id); drawThemes(); },
    }, el('span', { class: 'sw' }, ...t.sw.map((c) => el('span', { cssColor: c }))), el('b', {}, t.name), el('small', {}, t.desc))));
  }
  $('goto-staff').onclick = () => openTab('staff');
  $('logout2').onclick = $('logout').onclick;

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
    if (!text) { toast('Pehle kaam likho', 'bad'); $('text-en').focus(); return; }
    const btn = $('translate'); btn.disabled = true; label(btn, 'Bana rahe hain…');
    try {
      const r = await api('POST', '/api/translate', { text });
      $('text-hi').value = r.text; icon = r.icon; drawIcons(); textOk();
    } catch (e) { toast(e.message, 'bad'); }
    btn.disabled = false; label(btn, 'Simple Hinglish banao');
  };

  const pad = (n) => String(n).padStart(2, '0');
  const toLocal = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const quick = [
    ['1 ghanta', () => new Date(Date.now() + 3600e3)],
    ['3 ghante', () => new Date(Date.now() + 3 * 3600e3)],
    ['Aaj shaam 6', () => { const d = new Date(); d.setHours(18, 0, 0, 0); return d; }],
    ['Kal subah 10', () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return d; }],
  ];
  let quickPicked = -1;
  function drawQuick() {
    $('due-quick').replaceChildren(...quick.map(([lbl, fn], i) => el('button', {
      type: 'button', class: 'btn' + (i === quickPicked ? ' on' : ''),
      onclick: () => { quickPicked = i; $('due-at').value = toLocal(fn()); drawQuick(); showWhen(); },
    }, ic('clock'), lbl)));
  }
  function showWhen() {
    const t = new Date($('due-at').value).getTime();
    $('when').replaceChildren(...(t ? [ic('calendar'), new Date(t).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })] : []));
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
    catch { toast('Mic allow karo (HTTPS chahiye)', 'bad'); return; }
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
      $('rec').classList.remove('rec-on'); $('rec').replaceChildren(ic('mic'), el('span', {}, 'Dobara record'));
    };
    recorder.start();
    const started = Date.now();
    $('rec').classList.add('rec-on'); $('rec').replaceChildren(ic('stop'), el('span', {}, 'Stop'));
    recTimer = setInterval(() => {
      const s = Math.round((Date.now() - started) / 1000);
      $('rec-time').textContent = `Recording ${s}s / 120s`;
      if (s >= 120) recorder.stop();
    }, 500);
  };
  function clearRecording() {
    audioBlob = null; $('rec-preview').hidden = true; $('rec-del').hidden = true;
    $('rec-preview').removeAttribute('src'); $('rec').replaceChildren(ic('mic'), el('span', {}, 'Record'));
  }
  $('rec-del').onclick = clearRecording;

  $('new-form').onsubmit = async (ev) => {
    ev.preventDefault();
    if (!pickedStaff) { toast('Step 1: staff chuno', 'bad'); $('staff-choice').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (!$('text-en').value.trim()) { toast('Step 2: kaam likho', 'bad'); $('text-en').focus(); return; }
    if (!$('text-hi').value.trim()) $('text-hi').value = $('text-en').value.trim();
    const due = new Date($('due-at').value).getTime();
    if (!due) { toast('Step 3: time chuno', 'bad'); $('due-quick').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const btn = $('save'); btn.disabled = true; label(btn, 'Bhej rahe hain…');
    try {
      const task = await api('POST', '/api/tasks', { staffId: pickedStaff, textEn: $('text-en').value, textHi: $('text-hi').value, icon, dueAt: due });
      if (audioBlob) await api('POST', `/api/tasks/${task.id}/audio`, audioBlob, audioBlob.type);
      toast(`Task sent to ${task.staffName}`, 'good');
      $('text-en').value = ''; $('text-hi').value = ''; $('due-at').value = ''; icon = '📋'; quickPicked = -1;
      drawIcons(); drawQuick(); showWhen(); textOk(); clearRecording();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { toast(e.message, 'bad'); }
    btn.disabled = false; label(btn, 'Kaam bhejo');
  };

  // ---------- task list ----------
  let filter = 'all';
  async function loadTasks() {
    try { data = await api('GET', '/api/tasks'); renderTasks(); } catch {}
  }
  $('filter-staff').onchange = renderTasks;
  let playingAudio = null;
  async function play(t, card) {
    if (playingAudio) { playingAudio.pause(); playingAudio = null; document.querySelectorAll('.card.playing').forEach((c) => c.classList.remove('playing')); return; }
    const r = await fetch(`/api/tasks/${t.id}/audio`, { credentials: 'same-origin' });
    if (!r.ok) { toast('Voice note nahi mila', 'bad'); return; }
    const url = URL.createObjectURL(await r.blob());
    playingAudio = new Audio(url); card.classList.add('playing');
    playingAudio.onended = () => { card.classList.remove('playing'); URL.revokeObjectURL(url); playingAudio = null; };
    playingAudio.play();
  }
  async function act(fn, msg) {
    try { await fn(); toast(msg, 'good'); } catch (e) { toast(e.message, 'bad'); }
    loadTasks();
  }
  function renderTasks() {
    const now = data.now;
    const all = data.tasks.map((t) => ({ t, s: dueState(t, now, data.soonMs) }));
    const lateCount = all.filter((x) => x.s.cls === 'late').length;
    $('late-badge').hidden = !lateCount; $('late-badge').textContent = lateCount;
    drawSidebar();
    const fid = Number(($('filter-staff').value || ':').split(':')[1] || 0);
    const mine = all.filter((x) => inGroup(x.t.groupId) && (!fid || x.t.staffId === fid));
    const c = (k) => mine.filter((x) => x.s.cls === k).length;
    const chip = (key, lbl) => el('button', {
      class: `chip ${key}${filter === key ? ' on' : ''}`, 'aria-pressed': String(filter === key),
      onclick: () => { filter = filter === key ? 'all' : key; renderTasks(); },
    }, lbl, key === 'all' ? null : el('span', { class: 'n' }, c(key)));
    $('alert-bar').replaceChildren(chip('all', 'Sab'), chip('late', 'Late'), chip('soon', 'Jaldi'), chip('today', 'Aaj'), chip('later', 'Baad mein'), chip('done', 'Done'));
    const list = mine.filter((x) => filter === 'all' || x.s.cls === filter)
      .sort((a, b) => ORDER[a.s.cls] - ORDER[b.s.cls] || a.t.dueAt - b.t.dueAt);
    if (!list.length) { $('task-list').replaceChildren(el('p', { class: 'empty' }, ic('list'), 'Koi kaam nahi')); return; }
    $('task-list').replaceChildren(...list.map(({ t, s }) => {
      const card = el('article', { class: `card ${s.cls}` });
      card.append(
        el('div', { class: 'card-head' },
          el('span', { class: 'icon-tile' }, t.icon),
          el('span', {}, el('span', { class: 'who', cssColor: t.staffColor }, t.staffName)),
          el('span', { class: 'due' }, el('span', { class: 'pill' }, s.label), t.status === 'done' ? null : el('small', {}, dueText(t, now)))),
        el('p', { class: 'task-text' }, t.textHi),
        el('p', { class: 'sub-text' }, t.textEn),
        el('div', { class: 'actions' },
          t.hasAudio ? el('button', { class: 'btn icon', 'aria-label': 'Play voice note', title: 'Play voice note', onclick: () => play(t, card) }, ic('play')) : null,
          t.status !== 'done' ? el('button', { class: 'btn', onclick: () => act(() => api('PATCH', `/api/tasks/${t.id}`, { dueAt: Math.max(t.dueAt, Date.now()) + 3600e3 }), 'Due time +1 hour') }, ic('clock'), '+1 ghanta') : null,
          t.status !== 'done' ? el('button', { class: 'btn ok', onclick: () => act(() => api('PATCH', `/api/tasks/${t.id}`, { status: 'done' }), 'Marked done') }, ic('check'), 'Done') : null,
          el('button', { class: 'btn icon danger', 'aria-label': 'Delete', title: 'Delete', onclick: async () => {
            if (await modal({ icon: 'trash', title: 'Task delete karein?', ok: 'Delete', cancel: 'Cancel', okClass: 'danger' })) act(() => api('DELETE', `/api/tasks/${t.id}`), 'Task deleted');
          } }, ic('trash')),
        ));
      if (t.status === 'doing') card.querySelector('.due').append(el('div', { class: 'status-tag' }, ic('clock'), 'Chal raha'));
      return card;
    }));
  }

  await loadStaff();
  loadTasks();
  if (me.role === 'admin') api('GET', '/api/me').then((m) => { $('settings-dot').hidden = !m.defaultPassword; }).catch(() => {});
  setInterval(() => { if (!playingAudio) loadTasks(); }, 30e3);
})();
