'use strict';
(async () => {
  const { api, el, dueState, ORDER, dueText, toast, modal, form, ic, fmtPhone } = Kaam;
  Kaam.paintIcons();
  // Set a button's text without losing its icon.
  const label = (btn, text) => { const sp = btn.querySelector('span'); if (sp) sp.textContent = text; else btn.textContent = text; };
  const $ = (id) => document.getElementById(id);
  let me = await api('GET', '/api/me');
  if (me.role !== 'admin') { location.replace('/staff.html'); return; }
  const nice = (e) => ({
    'Wrong current password': 'Password galat hai',
    'Phone number already used': 'Yeh number pehle se kisi aur ka hai',
    'Phone must be a 10-digit mobile number': 'Sahi 10 number ka mobile number daalo',
    'PIN must be 6 digits': 'PIN 6 number ka hona chahiye',
    'PIN too easy to guess': 'PIN bahut aasaan hai (jaise 123456, 111111) — doosra chuno',
  }[e.message] || e.message);

  // ---------- first login: phone number + own password are required ----------
  while (me.needsSetup) {
    const fields = [];
    if (!me.phone) fields.push({ name: 'phone', label: 'Aapka mobile number (ab yahi aapka login ID hoga)', type: 'tel', maxlength: 16, placeholder: '98xxx xxxxx' });
    fields.push({ name: 'current', label: me.mustChange ? 'Abhi wala (temporary) password' : 'Aapka password', type: 'password' });
    if (me.mustChange) fields.push(
      { name: 'next', label: 'Naya password', type: 'password', autocomplete: 'new-password', hint: 'Kam se kam 10 akshar. Sirf aapko pata ho.' },
      { name: 'again', label: 'Naya password dobara', type: 'password', autocomplete: 'new-password' });
    await form({
      icon: 'lock', title: 'Account setup', ok: 'Save & continue', locked: true, fields,
      intro: 'Suraksha ke liye: aage se aap apne phone number aur apne password se login karenge.',
      submit: async (v) => {
        if (me.mustChange && v.next.length < 10) throw new Error('Naya password kam se kam 10 akshar ka ho');
        if (me.mustChange && v.next !== v.again) throw new Error('Dono naye password alag hain');
        try {
          if (!me.phone) await api('POST', '/api/account/phone', { current: v.current, phone: v.phone });
          if (me.mustChange) await api('POST', '/api/account/password', { current: v.current, next: v.next });
        } catch (e) { throw new Error(nice(e)); }
      },
    });
    me = await api('GET', '/api/me');
    toast('Account ready', 'good');
  }

  // ---------- header, account footer ----------
  const logoutAsk = async () => { if (await modal({ icon: 'logout', title: 'Logout karna hai?' })) Kaam.logout(); };
  $('logout').onclick = logoutAsk; $('logout2').onclick = logoutAsk;
  const bell = $('bell');
  bell.hidden = Kaam.pushEnabled();
  bell.onclick = async () => { try { await Kaam.enablePush(); bell.hidden = true; toast('Notifications on', 'good'); } catch (e) { toast(e.message, 'bad'); } };
  if (Kaam.pushEnabled()) Kaam.enablePush().catch(() => {});
  function drawMe() {
    $('me-avatar').textContent = me.name.charAt(0).toUpperCase();
    $('me-avatar').style.setProperty('--c', me.color);
    $('me-name').textContent = me.name;
    $('me-role').textContent = me.isOwner ? 'Main admin' : 'Admin';
  }
  drawMe();

  // ---------- data ----------
  let staff = []; let groups = []; let admins = [];
  let data = { tasks: [], now: Date.now(), soonMs: 2 * 3600e3 };
  let page = 'list';
  let currentGroup = 'all'; // 'all' | 'none' | group id — chosen in the menu
  const inGroup = (gid) => currentGroup === 'all' || (currentGroup === 'none' ? !gid : gid === currentGroup);
  let pickedStaff = 0;
  const avatar = (st) => el('span', { class: 'avatar', cssColor: st.color }, st.name.charAt(0).toUpperCase());
  const groupOptions = () => [{ value: '', label: '— Koi group nahi —' }, ...groups.map((g) => ({ value: g.id, label: g.name }))];
  const groupName = (key) => (key === 'none' ? 'Bina group' : (groups.find((g) => g.id === key) || {}).name || '');
  // Staff split into their groups (owner's order), then "no group"; optionally only one group.
  function sections(list, onlyCurrent) {
    const keep = (gid) => !onlyCurrent || inGroup(gid);
    const out = groups.filter((g) => keep(g.id)).map((g) => ({ group: g, people: list.filter((x) => x.groupId === g.id) }));
    if (keep(null)) out.push({ group: null, people: list.filter((x) => !x.groupId) });
    return out;
  }
  async function loadStaff() {
    ({ staff, groups } = await api('GET', '/api/staff'));
    if (currentGroup !== 'all' && currentGroup !== 'none' && !groups.some((g) => g.id === currentGroup)) currentGroup = 'all';
    drawPicker(); drawStaffPage(); drawGroupsPage(); drawFilter(); drawMenu();
  }

  // ---------- menu (left panel) ----------
  let expanded = {};
  try { expanded = JSON.parse(localStorage.getItem('kaam_menu') || '{}'); } catch {}
  const saveExpanded = () => { try { localStorage.setItem('kaam_menu', JSON.stringify(expanded)); } catch {} };
  const PAGES = {
    new: { sect: 'Tasks', title: 'Naya kaam', sub: 'Kaam do — 4 aasaan step' },
    list: { sect: 'Tasks', title: 'Sab kaam', sub: 'Rang = kitna jaldi' },
    staff: { sect: 'Team', title: 'Staff', sub: 'Phone number + PIN se login' },
    groups: { sect: 'Team', title: 'Groups', sub: 'Order, naam, delete' },
    admins: { sect: 'Team', title: 'Admins', sub: 'Sirf main admin' },
    account: { sect: 'Settings', title: 'Account', sub: 'Phone aur password' },
    theme: { sect: 'Settings', title: 'Theme', sub: 'App ka rang-roop' },
    notify: { sect: 'Settings', title: 'Notifications', sub: 'Is device par alerts' },
  };
  const isLate = (t) => dueState(t, data.now, data.soonMs).cls === 'late';
  function groupKids(pg) {
    const tasks = data.tasks || [];
    const openIn = (pred) => tasks.filter((t) => t.status !== 'done' && pred(t.groupId)).length;
    const lateIn = (pred) => tasks.filter((t) => pred(t.groupId) && isLate(t)).length;
    const staffIn = (pred) => staff.filter((st) => pred(st.groupId)).length;
    const n = (pred) => (pg === 'list' ? openIn(pred) : staffIn(pred));
    const kids = [{ key: 'all', lead: ic('users'), name: pg === 'list' ? 'Sab groups' : 'Sab staff', count: n(() => true), late: pg === 'list' ? lateIn(() => true) : 0 }];
    groups.forEach((g, i) => kids.push({ key: g.id, lead: String(i + 1), color: g.color, name: g.name, count: n((gid) => gid === g.id), late: pg === 'list' ? lateIn((gid) => gid === g.id) : 0 }));
    if (!groups.length || staff.some((st) => !st.groupId)) kids.push({ key: 'none', lead: '–', name: 'Bina group', count: n((gid) => !gid), late: pg === 'list' ? lateIn((gid) => !gid) : 0 });
    return kids;
  }
  function menuItem(it) {
    const active = page === it.page;
    const kids = it.kids;
    const open = kids && (expanded[it.page] !== undefined ? expanded[it.page] : active);
    const row = el('div', { class: 'menu-row' },
      el('button', { class: 'menu-item' + (active ? ' on' : ''), 'aria-current': active ? 'page' : null, onclick: () => go(it.page, 'all') },
        ic(it.icon), el('span', { class: 'side-name' }, it.name),
        it.badge ? el('span', { class: 'badge', title: 'Late' }, it.badge) : null,
        it.dot ? el('span', { class: 'alert-dot', title: it.dot }) : null,
        it.count != null ? el('span', { class: 'side-count' }, it.count) : null),
      kids ? el('button', { class: 'menu-exp' + (open ? ' open' : ''), 'aria-label': open ? 'Groups band karo' : 'Groups dikhao', 'aria-expanded': String(!!open),
        onclick: () => { expanded[it.page] = !open; saveExpanded(); drawMenu(); } }, ic('down')) : null);
    if (!kids) return row;
    return el('div', { class: 'menu-group' }, row, open ? el('div', { class: 'menu-kids' }, ...kids.map((k) => el('button', {
      class: 'side-item' + (active && currentGroup === k.key ? ' on' : ''), cssColor: k.color || null, onclick: () => go(it.page, k.key),
    }, el('span', { class: 'idx' }, k.lead), el('span', { class: 'side-name' }, k.name),
      k.late ? el('span', { class: 'badge', title: 'Late' }, k.late) : null, el('span', { class: 'side-count' }, k.count)))) : null);
  }
  function drawMenu() {
    const lateAll = (data.tasks || []).filter(isLate).length;
    const noPhone = staff.filter((st) => st.active && !st.phone).length;
    const MENU = [
      { id: 'tasks', title: 'Tasks', items: [
        { page: 'new', icon: 'plus', name: 'Naya kaam' },
        { page: 'list', icon: 'list', name: 'Sab kaam', badge: lateAll, kids: groupKids('list') }] },
      { id: 'team', title: 'Team', items: [
        { page: 'staff', icon: 'users', name: 'Staff', dot: noPhone ? `${noPhone} staff ka phone nahi` : null, kids: groupKids('staff') },
        { page: 'groups', icon: 'folder', name: 'Groups', count: groups.length },
        me.isOwner ? { page: 'admins', icon: 'lock', name: 'Admins' } : null].filter(Boolean) },
      { id: 'settings', title: 'Settings', items: [
        { page: 'account', icon: 'user', name: 'Account', dot: me.defaultPassword ? 'Default password' : null },
        { page: 'theme', icon: 'palette', name: 'Theme' },
        { page: 'notify', icon: 'bell', name: 'Notifications' }] },
    ];
    $('menu').replaceChildren(...MENU.map((sect) => {
      const open = expanded[sect.id] !== false;
      return el('div', { class: 'menu-sect' + (open ? ' open' : '') },
        el('button', { class: 'menu-sect-head', 'aria-expanded': String(open), onclick: () => { expanded[sect.id] = !open; saveExpanded(); drawMenu(); } },
          el('span', {}, sect.title), ic('down', 'chev')),
        open ? el('div', { class: 'menu-sect-body' }, ...sect.items.map(menuItem)) : null);
    }));
  }

  // Show/hide the panel: remembered on computers, slides in on phones.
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
  try { if (!narrow.matches && localStorage.getItem('kaam_side') === 'closed') setPanel(false); } catch {}
  $('side-toggle').setAttribute('aria-expanded', String(panelOpen()));
  $('fab').onclick = () => go('new');

  // ---------- page switching (with a soft slide-in) ----------
  function go(pg, group) {
    if (!PAGES[pg] || (pg === 'admins' && !me.isOwner)) pg = 'list';
    page = pg;
    if (group !== undefined) currentGroup = group;
    if (location.hash !== '#' + pg) location.hash = pg;
    document.querySelectorAll('[data-page]').forEach((s) => {
      const on = s.dataset.page === pg; s.hidden = !on;
      if (on) { s.classList.remove('page-in'); void s.offsetWidth; s.classList.add('page-in'); }
    });
    const P = PAGES[pg];
    const gName = (pg === 'list' || pg === 'staff') && currentGroup !== 'all' ? groupName(currentGroup) : '';
    $('page-title').textContent = gName ? `${P.title} · ${gName}` : P.title;
    $('page-sub').textContent = P.sub;
    $('crumb').replaceChildren(el('span', { class: 'muted' }, P.sect), ic('next'), el('span', {}, P.title), ...(gName ? [ic('next'), el('span', {}, gName)] : []));
    document.title = `${P.title} · TaskHub`;
    $('fab').hidden = pg === 'new';
    if (pg === 'list') { $('filter-staff').value = ''; drawFilter(); loadTasks(); }
    if (pg === 'staff' || pg === 'groups' || pg === 'new') loadStaff();
    if (pg === 'admins') loadAdmins();
    if (pg === 'account') drawAccount();
    if (pg === 'theme') drawThemes();
    if (pg === 'notify') drawNotify();
    drawMenu();
    if (narrow.matches) setPanel(false);
    window.scrollTo({ top: 0 });
  }
  window.addEventListener('hashchange', () => { const p = location.hash.slice(1); if (PAGES[p] && p !== page) go(p); });

  // ---------- Team › Staff ----------
  function drawPicker() {
    const active = staff.filter((x) => x.active);
    const parts = [];
    for (const { group, people } of sections(active, false)) {
      if (!people.length) continue;
      if (groups.length) parts.push(el('div', { class: 'picker-head' }, el('span', { class: 'dot', cssColor: group ? group.color : '#6b7394' }), group ? group.name : 'Bina group'));
      parts.push(...people.map((st) => el('button', {
        type: 'button', class: 'name-btn' + (st.id === pickedStaff ? ' on' : ''), cssColor: st.color,
        onclick: () => { pickedStaff = st.id; drawPicker(); },
      }, avatar(st), st.name)));
    }
    if (!active.length) parts.push(el('button', { type: 'button', class: 'btn', onclick: () => go('staff') }, 'Pehle staff jodo'));
    $('staff-choice').replaceChildren(...parts);
    $('ok-1').hidden = !pickedStaff;
  }

  function drawStaffPage() {
    const noPhone = staff.filter((st) => st.active && !st.phone);
    $('no-phone-warn').hidden = !noPhone.length;
    $('no-phone-text').textContent = `${noPhone.map((x) => x.name).join(', ')} — phone number nahi hai, isliye login nahi kar payenge. Edit karke phone number jodo.`;
    const parts = [];
    let i = 0;
    for (const { group, people } of sections(staff, true)) {
      if (!people.length && currentGroup === 'all') continue;
      parts.push(el('div', { class: 'section' },
        el('div', { class: 'section-head' }, el('span', { class: 'dot', cssColor: group ? group.color : '#6b7394' }),
          group ? group.name : 'Bina group', el('span', { class: 'count' }, `(${people.length})`)),
        ...people.map((st) => {
          const row = el('div', { class: 'staff-row stagger' + (st.active ? '' : ' off'), role: 'button', tabindex: '0', onclick: () => editStaff(st), onkeydown: (e) => { if (e.key === 'Enter') editStaff(st); } },
            avatar(st),
            el('span', { class: 'info' }, el('b', {}, st.name), el('br'),
              el('span', { class: 'muted' }, st.phone ? fmtPhone(st.phone) : '', st.active ? ` · ${st.openTasks} kaam baaki` : ' · Band hai')),
            st.phone ? null : el('span', { class: 'tag warn' }, 'Phone nahi'),
            el('span', { class: 'btn' }, ic('edit'), 'Edit'));
          row.style.setProperty('--i', i++);
          return row;
        }),
        people.length ? null : el('p', { class: 'muted' }, 'Is group mein abhi koi nahi.')));
    }
    if (!parts.length) parts.push(el('p', { class: 'empty' }, ic('users'), 'Abhi koi staff nahi. "Staff jodo" dabao.'));
    $('staff-sections').replaceChildren(...parts);
  }

  $('add-staff').onclick = async () => {
    const done = await form({
      icon: 'user', title: 'Naya staff', ok: 'Add staff',
      fields: [
        { name: 'name', label: 'Naam', maxlength: 40, placeholder: 'jaise: Ramesh' },
        { name: 'phone', label: 'Mobile number (login ID)', type: 'tel', maxlength: 16, placeholder: '98xxx xxxxx' },
        { name: 'pin', label: 'PIN (6 number)', type: 'pin', maxlength: 6, hint: 'Staff ko batao. Jaise 123456 ya 111111 jaisa aasaan PIN nahi chalega.' },
        { name: 'groupId', label: 'Group', type: 'select', options: groupOptions(), value: typeof currentGroup === 'number' ? currentGroup : '' },
      ],
      submit: async (v) => { try { await api('POST', '/api/staff', { name: v.name, phone: v.phone, pin: v.pin, groupId: v.groupId || null }); } catch (e) { throw new Error(nice(e)); } },
    });
    if (done) { toast('Staff added', 'good'); loadStaff(); }
  };

  async function editStaff(st) {
    const done = await form({
      icon: 'edit', title: st.name,
      fields: [
        { name: 'name', label: 'Naam', value: st.name, maxlength: 40 },
        { name: 'phone', label: 'Mobile number (login ID)', type: 'tel', value: st.phone || '', maxlength: 16, placeholder: '98xxx xxxxx' },
        { name: 'groupId', label: 'Group', type: 'select', options: groupOptions(), value: st.groupId || '' },
        { name: 'pin', label: 'Naya PIN (khaali chhodo to same rahega)', type: 'pin', maxlength: 6, placeholder: '6 number' },
        { name: 'active', label: 'Chalu hai (login kar sakta hai)', type: 'toggle', value: !!st.active },
      ],
      submit: async (v) => {
        const patch = {};
        if (v.name !== st.name) patch.name = v.name;
        if (v.phone.replace(/\D/g, '').slice(-10) !== (st.phone || '')) patch.phone = v.phone;
        if (String(v.groupId) !== String(st.groupId || '')) patch.groupId = v.groupId || null;
        if (v.pin) patch.pin = v.pin;
        if (v.active !== !!st.active) patch.active = v.active;
        if (Object.keys(patch).length) { try { await api('PATCH', `/api/staff/${st.id}`, patch); } catch (e) { throw new Error(nice(e)); } }
      },
    });
    if (done) { toast('Saved', 'good'); loadStaff(); }
  }

  // ---------- Team › Groups ----------
  function drawGroupsPage() {
    $('group-list').replaceChildren(...(groups.length ? groups.map((g, i) => {
      const n = staff.filter((st) => st.groupId === g.id).length;
      const row = el('div', { class: 'list-row stagger', cssColor: g.color },
        el('span', { class: 'idx' }, String(i + 1)),
        el('span', { class: 'info' }, el('b', {}, g.name), el('br'), el('span', { class: 'muted' }, `${n} staff`)),
        el('button', { class: 'btn icon', 'aria-label': 'Move up', title: 'Upar', disabled: i === 0, onclick: () => moveGroup(g, 'up') }, ic('up')),
        el('button', { class: 'btn icon', 'aria-label': 'Move down', title: 'Neeche', disabled: i === groups.length - 1, onclick: () => moveGroup(g, 'down') }, ic('down')),
        el('button', { class: 'btn', onclick: () => editGroup(g) }, ic('edit'), 'Rename'),
        el('button', { class: 'btn icon danger', 'aria-label': 'Delete group', title: 'Delete', onclick: () => deleteGroup(g, n) }, ic('trash')));
      row.style.setProperty('--i', i);
      return row;
    }) : [el('p', { class: 'empty' }, ic('folder'), 'Abhi koi group nahi. "Naya group" dabao.')]));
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
  async function moveGroup(g, dir) {
    try { await api('PATCH', `/api/groups/${g.id}`, { move: dir }); } catch (e) { toast(e.message, 'bad'); }
    loadStaff();
  }

  // ---------- Team › Admins (main admin only) ----------
  // Suggests a strong temporary password (no look-alike letters).
  function tempPassword() {
    const A = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const r = crypto.getRandomValues(new Uint8Array(12));
    const s = Array.from(r, (x) => A[x % A.length]).join('');
    return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
  }
  async function loadAdmins() {
    if (!me.isOwner) return;
    try { admins = await api('GET', '/api/admins'); } catch (e) { toast(e.message, 'bad'); return; }
    $('admin-list').replaceChildren(...admins.map((a, i) => {
      const self = a.id === me.id;
      const row = el('div', { class: 'list-row stagger' + (a.active ? '' : ' off') },
        el('span', { class: 'avatar' }, a.name.charAt(0).toUpperCase()),
        el('span', { class: 'info' }, el('b', {}, a.name), el('br'), el('span', { class: 'muted' }, a.phone ? fmtPhone(a.phone) : 'Phone nahi')),
        a.isOwner ? el('span', { class: 'tag' }, 'Main admin') : null,
        self ? el('span', { class: 'tag' }, 'Aap') : null,
        a.mustChange ? el('span', { class: 'tag warn' }, 'Pehli login baaki') : null,
        a.active ? null : el('span', { class: 'tag' }, 'Band'),
        self || a.isOwner ? el('button', { class: 'btn', onclick: () => go('account') }, ic('user'), 'Account') : el('button', { class: 'btn', onclick: () => editAdmin(a) }, ic('edit'), 'Edit'),
        self || a.isOwner ? null : el('button', { class: 'btn', onclick: () => resetAdmin(a) }, ic('key'), 'Reset password'));
      row.style.setProperty('--i', i);
      return row;
    }));
  }
  $('add-admin').onclick = async () => {
    const temp = tempPassword();
    const done = await form({
      icon: 'lock', title: 'Naya admin', ok: 'Add admin',
      fields: [
        { name: 'name', label: 'Naam', maxlength: 40 },
        { name: 'phone', label: 'Mobile number (login ID)', type: 'tel', maxlength: 16, placeholder: '98xxx xxxxx' },
        { name: 'password', label: 'Temporary password', value: temp, hint: 'Yeh password unhe batao. Pehli login par woh apna naya password banayenge.' },
      ],
      submit: async (v) => { try { await api('POST', '/api/admins', v); } catch (e) { throw new Error(nice(e)); } },
    });
    if (done) { toast('Admin added', 'good'); loadAdmins(); }
  };
  async function editAdmin(a) {
    const done = await form({
      icon: 'edit', title: a.name,
      fields: [
        { name: 'name', label: 'Naam', value: a.name, maxlength: 40 },
        { name: 'phone', label: 'Mobile number (login ID)', type: 'tel', value: a.phone || '', maxlength: 16 },
        { name: 'active', label: 'Chalu hai (login kar sakta hai)', type: 'toggle', value: a.active },
      ],
      submit: async (v) => {
        const patch = {};
        if (v.name !== a.name) patch.name = v.name;
        if (v.phone.replace(/\D/g, '').slice(-10) !== (a.phone || '')) patch.phone = v.phone;
        if (v.active !== a.active) patch.active = v.active;
        if (Object.keys(patch).length) { try { await api('PATCH', `/api/admins/${a.id}`, patch); } catch (e) { throw new Error(nice(e)); } }
      },
    });
    if (done) { toast('Saved', 'good'); loadAdmins(); }
  }
  async function resetAdmin(a) {
    const done = await form({
      icon: 'key', title: `${a.name} ka password reset`, ok: 'Reset',
      intro: 'Woh har device se logout ho jayenge aur agli login par naya password banayenge.',
      fields: [{ name: 'password', label: 'Temporary password', value: tempPassword(), hint: 'Yeh password unhe batao.' }],
      submit: async (v) => { try { await api('PATCH', `/api/admins/${a.id}`, { password: v.password }); } catch (e) { throw new Error(nice(e)); } },
    });
    if (done) { toast('Password reset', 'good'); loadAdmins(); }
  }

  // ---------- Settings › Account ----------
  async function drawAccount() {
    me = await api('GET', '/api/me'); drawMe();
    $('acc-name').textContent = me.name;
    $('acc-phone').textContent = me.phone ? fmtPhone(me.phone) : 'Nahi joda';
    $('acc-role').textContent = me.isOwner ? 'Main admin' : 'Admin';
    $('default-warn').hidden = !me.defaultPassword;
    drawMenu();
  }
  $('change-phone').onclick = async () => {
    const done = await form({
      icon: 'user', title: 'Phone number badlo', ok: 'Save',
      intro: 'Naya number hi aapka login ID ban jayega.',
      fields: [
        { name: 'phone', label: 'Naya mobile number', type: 'tel', maxlength: 16, placeholder: '98xxx xxxxx' },
        { name: 'current', label: 'Aapka password', type: 'password' },
      ],
      submit: async (v) => { try { await api('POST', '/api/account/phone', { current: v.current, phone: v.phone }); } catch (e) { throw new Error(nice(e)); } },
    });
    if (done) { toast('Phone number changed', 'good'); drawAccount(); }
  };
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
        try { await api('POST', '/api/account/password', { current: v.current, next: v.next }); } catch (e) { throw new Error(nice(e)); }
      },
    });
    if (done) { toast('Password changed. Other devices signed out.', 'good'); drawAccount(); }
  };

  // ---------- Settings › Theme (live preview of each theme) ----------
  function drawThemes() {
    const cur = Kaam.currentTheme();
    $('theme-grid').replaceChildren(...Kaam.THEMES.map((t, i) => {
      const card = el('button', {
        type: 'button', class: 'theme-opt stagger' + (t.id === cur ? ' on' : ''), 'aria-pressed': String(t.id === cur),
        onclick: () => { Kaam.setTheme(t.id); drawThemes(); toast(`Theme: ${t.name}`, 'good'); },
      },
      el('span', { class: 'tp', 'data-theme': t.id },
        el('span', { class: 'tp-side' }, el('i'), el('i'), el('i')),
        el('span', { class: 'tp-main' },
          el('span', { class: 'tp-card late' }, el('i'), el('b')),
          el('span', { class: 'tp-card later' }, el('i'), el('b')),
          el('span', { class: 'tp-btn' }))),
      el('span', { class: 'tp-name' }, el('b', {}, t.name), t.id === cur ? ic('check') : null), el('small', {}, t.desc));
      card.style.setProperty('--i', i);
      return card;
    }));
  }

  // ---------- Settings › Notifications ----------
  function drawNotify() {
    $('push-state').textContent = Kaam.pushEnabled() ? 'Is device par chalu hai' : 'Is device par band hai';
    $('push-on').hidden = Kaam.pushEnabled();
  }
  $('push-on').onclick = async () => { try { await Kaam.enablePush(); toast('Notifications on', 'good'); bell.hidden = true; } catch (e) { toast(e.message, 'bad'); } drawNotify(); };

  // Task-list filter: one person inside the group chosen in the menu.
  function drawFilter() {
    const f = $('filter-staff'); const cur = f.value;
    f.replaceChildren(el('option', { value: '' }, 'Sab staff'),
      ...staff.filter((st) => inGroup(st.groupId)).map((st) => el('option', { value: `s:${st.id}` }, st.name)));
    f.value = [...f.options].some((o) => o.value === cur) ? cur : '';
  }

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
    try { data = await api('GET', '/api/tasks'); renderTasks(); drawMenu(); } catch {}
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
    $('task-list').replaceChildren(...list.map(({ t, s }, i) => {
      const card = el('article', { class: `card ${s.cls} stagger` });
      card.style.setProperty('--i', i);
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
  await loadTasks();
  const start = location.hash.slice(1);
  go(PAGES[start] ? start : 'list');
  setInterval(() => { if (!playingAudio) loadTasks(); }, 30e3);
})();
