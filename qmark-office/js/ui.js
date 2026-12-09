/* الواجهة: التنقل، اللوحات، البطاقات، الإعدادات */
(function (global) {
  'use strict';
  var QM = global.QM, store = QM.store, office = QM.office3d;

  var ui = {
    view: 'office',
    role: 'owner',
    memberId: null,
    mode: '3d',
    filterDept: '',
    filterPerson: ''
  };

  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var STATUS = {
    new: { label: 'جديدة', cls: 'st-new', next: 'doing' },
    doing: { label: 'قيد التنفيذ', cls: 'st-doing', next: 'review' },
    review: { label: 'بانتظار المراجعة', cls: 'st-review', next: 'done' },
    done: { label: 'مكتملة', cls: 'st-done', next: null }
  };
  var ORDER = ['new', 'doing', 'review', 'done'];
  var AVAIL = { available: 'متاح', busy: 'مشغول', away: 'بعيد' };
  var KIND = { human: 'موظف حقيقي', display: 'شخصية عرض تجريبية', ai: 'مساعد AI' };
  var STAGE = { new: 'جديد', contacted: 'تم التواصل', proposal: 'عرض سعر', negotiation: 'تفاوض', won: 'فاز', lost: 'خسر' };
  var GOAL = { delivery: 'متابعة التسليم', team: 'تنظيم الفريق', sales: 'إدارة المبيعات' };

  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function parseISO(iso) {
    if (!iso) return null;
    var p = String(iso).slice(0, 10).split('-');
    if (p.length !== 3) return null;
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function fmtDate(iso) {
    var d = parseISO(iso);
    if (!d) return '—';
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function fmtDateFull(iso) {
    var d = parseISO(iso);
    if (!d) return '—';
    return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function daysBetween(iso) {
    var d = parseISO(iso);
    if (!d) return null;
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 86400000);
  }
  function dueLabel(iso, status) {
    if (!iso) return { text: 'بدون موعد', tone: '' };
    var diff = daysBetween(iso);
    if (status === 'done') return { text: fmtDate(iso), tone: '' };
    if (diff < 0) return { text: 'متأخر ' + Math.abs(diff) + ' يوم', tone: 'late' };
    if (diff === 0) return { text: 'اليوم', tone: 'today' };
    if (diff === 1) return { text: 'بكرة', tone: 'soon' };
    return { text: 'بعد ' + diff + ' يوم', tone: 'soon' };
  }
  function timeAgo(isoStamp) {
    if (!isoStamp) return '—';
    var d = new Date(isoStamp);
    if (isNaN(d)) return '—';
    var mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return 'من ' + mins + ' دقيقة';
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return 'من ' + hrs + ' ساعة';
    return 'من ' + Math.round(hrs / 24) + ' يوم';
  }
  function initials(name) {
    var parts = String(name || '؟').trim().split(/\s+/);
    return parts.length > 1 ? (parts[0][0] + parts[1][0]) : parts[0].slice(0, 2);
  }
  function deptOf(p) { return store.dept(p && p.deptId) || { name: '—', color: '#5b6b67' }; }
  function personName(id) { var p = store.person(id); return p ? p.name : 'غير مُسند'; }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function taskChip(t) {
    var d = dueLabel(t.due, t.status);
    var cls = d.tone === 'late' ? 'st-late' : (d.tone === 'today' ? 'st-doing' : '');
    return '<span class="chip ' + cls + '">' + esc(d.text) + '</span>';
  }
  function statusChip(s) {
    var m = STATUS[s] || STATUS.new;
    return '<span class="chip ' + m.cls + '">' + m.label + '</span>';
  }
  function demoChip(p) { return p.isDemo ? '<span class="chip demo">بيانات تجريبية</span>' : ''; }
  function ownerChip(p) { return p.isOwner ? '<span class="chip owner">المالك</span>' : ''; }

  /* ================= الهيدر ================= */
  function renderHeader() {
    var s = store.state, c = s.company;
    $('#brandName').textContent = c.name || 'المقر';
    $('#brandSector').textContent = c.sector || '';
    var mark = $('#brandMark');
    if (c.brand && c.brand.logo) {
      mark.innerHTML = '<img alt="شعار" src="' + esc(c.brand.logo) + '">';
    } else {
      mark.textContent = (c.nameEn || 'Q').slice(0, 1).toUpperCase();
    }
    var root = document.documentElement;
    if (c.brand && c.brand.primary) root.style.setProperty('--green', c.brand.primary);
    if (c.brand && c.brand.accent) {
      root.style.setProperty('--gold', c.brand.accent);
      root.style.setProperty('--gold-soft', lighten(c.brand.accent, 0.35));
    }
    $('#navLeads').hidden = (c.goals || []).indexOf('sales') === -1;
    $('#navSettings').hidden = ui.role !== 'owner';
    $('#modeToggle').textContent = ui.mode === '3d' ? 'عرض 2D' : 'عرض 3D';
    $('#modeToggle').classList.remove('is-on');
    var member = store.person(ui.actorId);
    $('#roleToggle').textContent = ui.role === 'owner' ? 'المالك' : ('فريق: ' + (member ? member.name : '—'));
    $('#roleToggle').classList.toggle('is-on', ui.role !== 'owner');
    Array.prototype.forEach.call($('#nav').querySelectorAll('.nav-btn'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-view') === ui.view);
    });
    document.title = c.name + ' — المقر الافتراضي';
  }
  function lighten(hexColor, amt) {
    var h = String(hexColor).replace('#', '');
    if (h.length !== 6) return hexColor;
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    r = Math.min(255, Math.round(r + (255 - r) * amt));
    g = Math.min(255, Math.round(g + (255 - g) * amt));
    b = Math.min(255, Math.round(b + (255 - b) * amt));
    return '#' + [r, g, b].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  /* ================= التنقل ================= */
  function showView(v) {
    ui.view = v;
    $('#panelBoard').hidden = v !== 'tasks';
    $('#panelToday').hidden = v !== 'today';
    $('#panelLeads').hidden = v !== 'leads';
    $('#panelSettings').hidden = v !== 'settings';
    if (v === 'office') {
      if (ui.mode === '3d') {
        $('#sceneWrap').hidden = false;
        $('#view2d').hidden = true;
        if (office.ready) office.pause(false);
      } else {
        $('#sceneWrap').hidden = true;
        $('#view2d').hidden = false;
      }
    } else {
      $('#sceneWrap').hidden = true;
      $('#view2d').hidden = true;
      if (office.ready) office.pause(true);
    }
    renderHeader();
    renderView();
  }

  function renderView() {
    if (ui.view === 'office') renderOffice();
    else if (ui.view === 'tasks') renderBoard();
    else if (ui.view === 'today') renderToday();
    else if (ui.view === 'leads') renderLeads();
    else if (ui.view === 'settings') renderSettings();
  }

  function ensure3d() {
    if (office.ready) return true;
    var ok = office.init($('#scene'), {
      onPerson: function (id) { openPerson(id); },
      onDept: function (id) { openDept(id); },
      onBoard: function () { showView('tasks'); },
      onMeeting: function () { showView('today'); },
      onReception: function () { toast('الاستقبال: كل الطلبات بتمر من هنا. اضغط على قسم أو شخص.'); }
    });
    if (!ok) {
      $('#sceneFallback').hidden = false;
      $('#sceneFallback').innerHTML = '<div class="card" style="max-width:420px"><h3>المتصفح مش بيدعم WebGL</h3><p class="sub">العرض ثلاثي الأبعاد مش هيشتغل على الجهاز ده. العرض 2D فيه نفس الوظائف كلها.</p><button type="button" class="btn btn-primary" data-action="toggle-mode">افتح العرض 2D</button></div>';
      ui.mode = '2d';
      return false;
    }
    return true;
  }

  function renderOffice() {
    renderMap();
    if (ui.mode === '2d') { render2D(); return; }
    if (!ensure3d()) { $('#sceneWrap').hidden = true; $('#view2d').hidden = false; render2D(); return; }
    office.build(store.state);
    office.resize();
  }

  function renderMap() {
    var s = store.state;
    var open = s.tasks.filter(function (t) { return t.status !== 'done'; });
    var html = '<h4>خريطة المقر</h4>';
    s.departments.forEach(function (d) {
      var n = open.filter(function (t) { return t.deptId === d.id; }).length;
      html += '<button type="button" class="map-item" data-action="focus-dept" data-id="' + d.id + '">' +
        '<span class="map-dot" style="background:' + esc(d.color) + '"></span>' +
        '<span>' + esc(d.name) + '</span><span class="map-count">' + n + '</span></button>';
    });
    html += '<button type="button" class="map-item" data-action="focus-zone" data-zone="meeting">' +
      '<span class="map-dot" style="background:#1F6F63"></span><span>غرفة الاجتماعات</span></button>';
    html += '<button type="button" class="map-item" data-action="focus-zone" data-zone="board">' +
      '<span class="map-dot" style="background:#B88A2E"></span><span>لوحة المهام</span>' +
      '<span class="map-count">' + open.length + '</span></button>';
    $('#mapList').innerHTML = html;
  }

  function render2D() {
    var s = store.state;
    var html = '<div class="wrap">' +
      '<div class="panel-head"><h2>المقر — عرض 2D</h2>' +
      '<span class="sub">' + esc(s.company.name) + ' · ' + esc(s.company.sector) + '</span>' +
      '<span class="spacer"></span>' +
      '<button type="button" class="btn" data-action="view" data-view="today">لوحة اليوم</button>' +
      '<button type="button" class="btn btn-primary" data-action="view" data-view="tasks">لوحة المهام</button></div>' +
      '<div class="grid grid-3">';
    s.departments.forEach(function (d) {
      var people = store.peopleOf(d.id);
      var tasks = store.tasksOf(d.id);
      var open = tasks.filter(function (t) { return t.status !== 'done'; });
      var counts = { new: 0, doing: 0, review: 0, done: 0 };
      tasks.forEach(function (t) { if (counts[t.status] !== undefined) counts[t.status]++; });
      html += '<div class="card dept-card" data-action="open-dept" data-id="' + d.id + '">' +
        '<div class="top"><span class="dot" style="background:' + esc(d.color) + '"></span>' +
        '<strong>' + esc(d.name) + '</strong>' +
        '<span class="chip">' + open.length + ' مفتوحة</span></div>' +
        '<div class="sub">' + esc(d.purpose || '') + '</div>' +
        '<div class="people">' + (people.length ? people.map(function (p) {
          return '<span class="person-chip" data-action="open-person" data-id="' + p.id + '">' +
            '<span class="avatar-xs" style="background:' + esc(d.color) + '">' + esc(initials(p.name)) + '</span>' +
            esc(p.name) + '</span>';
        }).join('') : '<span class="sub">مفيش أعضاء</span>') + '</div>' +
        '<div class="dept-stats">' +
        '<span class="chip st-new">جديدة ' + counts['new'] + '</span>' +
        '<span class="chip st-doing">تنفيذ ' + counts['doing'] + '</span>' +
        '<span class="chip st-review">مراجعة ' + counts['review'] + '</span>' +
        '<span class="chip st-done">مكتملة ' + counts['done'] + '</span></div>' +
        '</div>';
    });
    html += '</div></div>';
    $('#view2d').innerHTML = html;
  }

  QM.ui = ui;
  ui.helpers = { esc: esc, fmtDate: fmtDate, fmtDateFull: fmtDateFull, dueLabel: dueLabel, timeAgo: timeAgo, initials: initials, toast: toast, STATUS: STATUS, ORDER: ORDER, AVAIL: AVAIL, KIND: KIND, STAGE: STAGE, GOAL: GOAL, deptOf: deptOf, personName: personName, statusChip: statusChip, taskChip: taskChip, demoChip: demoChip, ownerChip: ownerChip };
  ui.showView = showView;
  ui.renderView = renderView;
  ui.renderHeader = renderHeader;
  ui.renderMap = renderMap;

  /* ================= الصلاحيات ================= */
  function visibleTasks() {
    var all = store.state.tasks.slice();
    if (ui.role === 'owner') return all;
    var me = store.person(ui.actorId);
    if (!me) return [];
    if (ui.role === 'manager') {
      var teamIds = store.state.people.filter(function (p) {
        return p.deptId === me.deptId || p.managerId === me.id;
      }).map(function (p) { return p.id; });
      return all.filter(function (t) {
        return t.deptId === me.deptId || teamIds.indexOf(t.ownerId) !== -1;
      });
    }
    return all.filter(function (t) { return t.ownerId === me.id; });
  }
  function canEdit() { return ui.role === 'owner' || ui.role === 'manager'; }
  function canDeleteTask() { return ui.role === 'owner'; }
  function typeLabel(t) { return ({ marketing: 'تسويقية', admin: 'إدارية', ops: 'تشغيلية' })[t] || 'تشغيلية'; }
  function typeCls(t) { return 'ty-' + (t || 'ops'); }

  /* ================= لوحة المهام ================= */
  function renderBoard() {
    var tasks = visibleTasks();
    if (ui.filterDept) tasks = tasks.filter(function (t) { return t.deptId === ui.filterDept; });
    if (ui.filterPerson) tasks = tasks.filter(function (t) { return t.ownerId === ui.filterPerson; });
    if (ui.filterType) tasks = tasks.filter(function (t) { return (t.type || 'ops') === ui.filterType; });

    var types = [
      { id: '', label: 'كل الأنواع' },
      { id: 'ops', label: 'تشغيلية' },
      { id: 'admin', label: 'إدارية' },
      { id: 'marketing', label: 'تسويقية' }
    ];
    var html = '<div class="wrap"><div class="panel-head">' +
      '<h2>لوحة المهام</h2><span class="sub">' + tasks.length + ' مهمة في العرض</span>' +
      '<span class="spacer"></span>' +
      (canEdit() ? '<button type="button" class="btn btn-primary" data-action="new-task">+ مهمة جديدة</button>' : '') +
      '</div>';

    html += '<div class="filterbar">';
    types.forEach(function (t) {
      html += '<button type="button" class="chip-btn' + (ui.filterType === t.id ? ' is-on' : '') + '" data-action="filter-type" data-type="' + t.id + '">' + t.label + '</button>';
    });
    html += '<select class="mini-select" data-change="filter-dept"><option value="">كل الأقسام</option>';
    store.state.departments.forEach(function (d) {
      html += '<option value="' + d.id + '"' + (ui.filterDept === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>';
    });
    html += '</select>';
    html += '<select class="mini-select" data-change="filter-person"><option value="">كل الأعضاء</option>';
    store.state.people.forEach(function (p) {
      html += '<option value="' + p.id + '"' + (ui.filterPerson === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    });
    html += '</select></div>';

    html += '<div class="board" id="board">';
    ORDER.forEach(function (st) {
      var col = tasks.filter(function (t) { return t.status === st; });
      html += '<div class="col" data-status="' + st + '">' +
        '<div class="col-head">' + statusChip(st) + '<span class="n">' + col.length + '</span></div>';
      if (!col.length) html += '<div class="empty">مفيش مهام هنا</div>';
      col.forEach(function (t) {
        var p = store.person(t.ownerId), d = store.dept(t.deptId);
        html += '<article class="task-card" draggable="' + (canEdit() ? 'true' : 'false') + '" data-task-id="' + t.id + '" data-action="open-task" data-id="' + t.id + '">' +
          '<div class="t">' + esc(t.title) + '</div>' +
          '<div class="meta">' +
          '<span class="chip ' + typeCls(t.type) + '">' + typeLabel(t.type) + '</span>' +
          (t.project ? '<span>' + esc(t.project) + '</span>' : '') +
          taskChip(t) +
          (t.needsOwnerDecision ? '<span class="chip st-late">قرار المالك</span>' : '') +
          '</div>' +
          '<div class="meta" style="margin-top:6px">' +
          '<span class="avatar-xs" style="background:' + esc(d ? d.color : '#5b6b67') + '">' + esc(initials(p ? p.name : '؟')) + '</span>' +
          '<span>' + esc(p ? p.name : 'غير مُسند') + ' · ' + esc(d ? d.name : '—') + '</span></div>' +
          (canEdit() ? '<div class="acts">' + ORDER.filter(function (x) { return x !== st; }).map(function (x) {
            return '<button type="button" class="btn btn-sm" data-action="set-status" data-id="' + t.id + '" data-status="' + x + '">→ ' + STATUS[x].label + '</button>';
          }).join('') + '</div>' : '') +
          '</article>';
      });
      html += '</div>';
    });
    html += '</div></div>';
    $('#panelBoard').innerHTML = html;
    bindBoardDnd();
  }

  function bindBoardDnd() {
    var board = $('#board');
    if (!board) return;
    var dragId = null;
    board.addEventListener('dragstart', function (e) {
      var card = e.target.closest('.task-card');
      if (!card) return;
      dragId = card.getAttribute('data-task-id');
      card.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragId); } catch (err) {}
    });
    board.addEventListener('dragend', function (e) {
      var card = e.target.closest('.task-card');
      if (card) card.classList.remove('dragging');
    });
    board.addEventListener('dragover', function (e) {
      var col = e.target.closest('.col');
      if (!col) return;
      e.preventDefault();
      Array.prototype.forEach.call(board.querySelectorAll('.col'), function (c) { c.classList.remove('drag-over'); });
      col.classList.add('drag-over');
    });
    board.addEventListener('dragleave', function (e) {
      var col = e.target.closest('.col');
      if (col) col.classList.remove('drag-over');
    });
    board.addEventListener('drop', function (e) {
      var col = e.target.closest('.col');
      if (!col) return;
      e.preventDefault();
      var id = dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
      col.classList.remove('drag-over');
      if (id) {
        store.setStatus(id, col.getAttribute('data-status'));
        toast('تم نقل المهمة');
      }
    });
  }

  /* ================= لوحة اليوم ================= */
  function renderToday() {
    var all = visibleTasks();
    var today = store.todayISO();
    var late = [], dueToday = [], decisions = [];
    all.forEach(function (t) {
      if (t.status === 'done') return;
      if (t.due && t.due < today) late.push(t);
      if (t.due === today) dueToday.push(t);
      if (t.needsOwnerDecision) decisions.push(t);
    });
    function taskRow(t) {
      var p = store.person(t.ownerId), d = store.dept(t.deptId);
      return '<div class="row" data-action="open-task" data-id="' + t.id + '">' +
        '<span class="avatar-xs" style="background:' + esc(d ? d.color : '#5b6b67') + '">' + esc(initials(p ? p.name : '؟')) + '</span>' +
        '<span class="grow"><strong>' + esc(t.title) + '</strong><span>' + esc(t.project || 'بدون مشروع') + ' · ' + esc(d ? d.name : '—') + ' · ' + esc(p ? p.name : 'غير مُسند') + '</span></span>' +
        taskChip(t) + statusChip(t.status) + '</div>';
    }
    var html = '<div class="wrap"><div class="panel-head"><h2>لوحة اليوم</h2>' +
      '<span class="sub">' + fmtDateFull(today) + '</span><span class="spacer"></span>' +
      '<button type="button" class="btn" data-action="view" data-view="tasks">كل المهام</button></div>';

    html += '<div class="grid grid-3">' +
      '<div class="card"><h3>متأخر <span class="chip st-late">' + late.length + '</span></h3>' +
      (late.length ? late.map(taskRow).join('') : '<div class="empty">مفيش حاجة متأخرة</div>') + '</div>' +
      '<div class="card"><h3>المطلوب اليوم <span class="chip st-doing">' + dueToday.length + '</span></h3>' +
      (dueToday.length ? dueToday.map(taskRow).join('') : '<div class="empty">مفيش حاجة مستحقة اليوم</div>') + '</div>' +
      '<div class="card"><h3>مستني قرار المالك <span class="chip st-review">' + decisions.length + '</span></h3>' +
      (decisions.length ? decisions.map(taskRow).join('') : '<div class="empty">مفيش قرارات معلّقة</div>') + '</div>' +
      '</div>';

    var recent = store.state.activity.slice(0, 8);
    html += '<div class="card" style="margin-top:14px"><h3>آخر الحركة</h3>' +
      (recent.length ? recent.map(function (a) {
        return '<div class="row"><span class="grow"><strong>' + esc(a.text) + '</strong><span>' + timeAgo(a.at) + '</span></span></div>';
      }).join('') : '<div class="empty">لسه مفيش حركة</div>') + '</div>';
    html += '</div>';
    $('#panelToday').innerHTML = html;
  }

  /* ================= العملاء المحتملون ================= */
  function renderLeads() {
    var leads = store.state.leads.slice().sort(function (a, b) {
      return String(a.nextActionDate || 'z').localeCompare(String(b.nextActionDate || 'z'));
    });
    var html = '<div class="wrap"><div class="panel-head"><h2>العملاء المحتملون</h2>' +
      '<span class="sub">' + leads.length + ' عميل</span><span class="spacer"></span>' +
      (canEdit() ? '<button type="button" class="btn btn-primary" data-action="new-lead">+ عميل محتمل</button>' : '') +
      '</div>';
    if (!leads.length) {
      html += '<div class="card"><div class="empty">مفيش عملاء محتملين مسجلين. ضيف أول واحد.</div></div>';
    } else {
      html += '<div class="card">';
      leads.forEach(function (l) {
        var nd = l.nextActionDate ? dueLabel(l.nextActionDate, 'doing') : { text: '—', tone: '' };
        html += '<div class="row" data-action="edit-lead" data-id="' + l.id + '">' +
          '<span class="grow"><strong>' + esc(l.name) + '</strong><span>' +
          esc(l.nextAction || 'مفيش إجراء تالي') + (l.lastContact ? ' · آخر تواصل ' + fmtDate(l.lastContact) : '') + '</span></span>' +
          '<span class="chip">' + (STAGE[l.stage] || l.stage) + '</span>' +
          '<span class="chip ' + (nd.tone === 'late' ? 'st-late' : '') + '">' + esc(nd.text) + '</span>' +
          '</div>';
      });
      html += '</div>';
    }
    html += '</div>';
    $('#panelLeads').innerHTML = html;
  }

  /* ================= الإعدادات ================= */
  function renderSettings() {
    var s = store.state, c = s.company;
    var owner = ui.role !== 'owner';
    if (owner) {
      $('#panelSettings').innerHTML = '<div class="wrap"><div class="card"><h3>الإعدادات للمالك فقط</h3><p class="sub">انت شغال بوضع ' + (ui.role === 'manager' ? 'مدير' : 'عضو') + '. رجّع وضع المالك من الزرار فوق.</p></div></div>';
      return;
    }
    var html = '<div class="wrap"><div class="panel-head"><h2>الإعدادات</h2>' +
      '<span class="sub">كل القيم دي قابلة للتعديل وبتتحفظ على الجهاز</span></div>';

    /* --- الشركة --- */
    html += '<div class="card"><h3>بيانات الشركة</h3><form data-form="company">' +
      '<div class="field-row">' +
      '<div class="field"><label>اسم الشركة</label><input type="text" name="name" value="' + esc(c.name) + '" required></div>' +
      '<div class="field"><label>الاسم بالإنجليزي / حرف اللوجو</label><input type="text" name="nameEn" value="' + esc(c.nameEn || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label>المجال والخدمات</label><input type="text" name="sector" value="' + esc(c.sector) + '"></div>' +
      '<div class="field"><label>الخدمات (كل خدمة في سطر)</label><textarea name="services">' + esc((c.services || []).join('\n')) + '</textarea></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>نوع المستخدمين</label><select name="usersType">' +
      ['solo:أنا وحدي', 'team:فريق', 'team_clients:فريق وعملاء'].map(function (o) {
        var v = o.split(':');
        return '<option value="' + v[0] + '"' + (c.usersType === v[0] ? ' selected' : '') + '>' + v[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>اللغة</label><input type="text" value="عربي (RTL)" disabled></div>' +
      '</div>' +
      '<div class="field"><label>أهداف المقر (اختار اللي ينطبق)</label>' +
      Object.keys(GOAL).map(function (g) {
        return '<label class="check"><input type="checkbox" name="goal_' + g + '"' + ((c.goals || []).indexOf(g) !== -1 ? ' checked' : '') + '> ' + GOAL[g] + '</label>';
      }).join('') +
      '<div class="help">هدف «إدارة المبيعات» بيشغّل شاشة العملاء المحتملين.</div></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>اللون الأساسي</label><input type="color" name="primary" value="' + esc((c.brand && c.brand.primary) || '#14524B') + '"></div>' +
      '<div class="field"><label>لون التمييز</label><input type="color" name="accent" value="' + esc((c.brand && c.brand.accent) || '#B88A2E') + '"></div>' +
      '</div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">حفظ بيانات الشركة</button></div>' +
      '</form>' +
      '<div class="section-title">الشعار</div>' +
      '<div class="inline-actions">' +
      '<label class="btn" style="display:inline-flex;align-items:center;gap:6px">ارفع شعار (PNG/JPG)<input type="file" accept="image/*" data-change="logo" hidden></label>' +
      ((c.brand && c.brand.logo) ? '<button type="button" class="btn btn-danger" data-action="clear-logo">امسح الشعار</button>' : '<span class="sub">مفيش شعار مرفوع — بنستخدم حرف Q</span>') +
      '</div></div>';

    /* --- الأقسام --- */
    html += '<div class="card"><div class="panel-head" style="margin-bottom:8px"><h3>الأقسام والوحدات</h3><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="new-dept">+ قسم</button></div>';
    s.departments.forEach(function (d) {
      var mgr = store.person(d.managerId);
      html += '<div class="row">' +
        '<span class="map-dot" style="background:' + esc(d.color) + ';width:12px;height:12px"></span>' +
        '<span class="grow"><strong>' + esc(d.name) + '</strong><span>' + esc(d.unit || 'بدون وحدة') + ' · المدير: ' + esc(mgr ? mgr.name : 'غير محدد') + ' · ' + store.peopleOf(d.id).length + ' عضو</span></span>' +
        '<button type="button" class="btn btn-sm" data-action="edit-dept" data-id="' + d.id + '">تعديل</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-action="delete-dept" data-id="' + d.id + '">حذف</button>' +
        '</div>';
    });
    html += '</div>';

    /* --- الفريق --- */
    html += '<div class="card"><div class="panel-head" style="margin-bottom:8px"><h3>الفريق</h3><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="new-person">+ عضو</button></div>';
    s.people.forEach(function (p) {
      var d = store.dept(p.deptId), mgr = store.person(p.managerId);
      html += '<div class="row">' +
        '<span class="avatar-xs" style="background:' + esc(d ? d.color : '#5b6b67') + '">' + esc(initials(p.name)) + '</span>' +
        '<span class="grow"><strong>' + esc(p.name) + '</strong><span>' + esc(p.title || '—') + ' · ' + esc(d ? d.name : '—') + ' · مديره: ' + esc(mgr ? mgr.name : '—') + '</span></span>' +
        ownerChip(p) + demoChip(p) +
        '<button type="button" class="btn btn-sm" data-action="edit-person" data-id="' + p.id + '">تعديل</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-action="delete-person" data-id="' + p.id + '">حذف</button>' +
        '</div>';
    });
    html += '</div>';

    /* --- الصلاحيات --- */
    html += '<div class="card"><h3>الصلاحيات</h3>' +
      '<p class="sub">المالك يشوف كل حاجة ويعدّل الإعدادات. المدير يشوف قسمه وفريقه. العضو يشوف شغله هو بس.</p>' +
      '<div class="field"><label>معاينة التطبيق كـ</label><select data-change="role">' +
      '<option value="owner"' + (ui.role === 'owner' ? ' selected' : '') + '>المالك (كل الصلاحيات)</option>' +
      s.people.filter(function (p) { return p.level === 'manager'; }).map(function (p) {
        return '<option value="manager:' + p.id + '"' + (ui.role === 'manager' && ui.actorId === p.id ? ' selected' : '') + '>مدير — ' + esc(p.name) + '</option>';
      }).join('') +
      s.people.filter(function (p) { return p.level !== 'owner' && p.level !== 'manager'; }).map(function (p) {
        return '<option value="member:' + p.id + '"' + (ui.role === 'member' && ui.actorId === p.id ? ' selected' : '') + '>عضو — ' + esc(p.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="row disabled-row"><span class="grow"><strong>بوابة العميل</strong><span>العميل يشوف مشروعه ومخرجاته فقط</span></span>' +
      '<span class="chip">' + (s.settings.clientPortal ? 'مفعّلة' : 'معطّلة') + '</span>' +
      '<button type="button" class="btn btn-sm" data-action="toggle-portal">' + (s.settings.clientPortal ? 'إيقاف' : 'تفعيل') + '</button></div>' +
      '<div class="help">بوابة العميل محتاجة تسجيل دخول وربط خارجي، فالتفعيل هنا بيسجل الاختيار بس — مفيش حساب عميل بيتعمل تلقائيًا.</div>' +
      '</div>';

    /* --- التكاملات --- */
    html += '<div class="card"><h3>التكاملات</h3><p class="sub">كل التكاملات دي مش متصلة، ومفيش أي إرسال أو تغيير خارجي بيحصل من التطبيق.</p>' +
      ['تقويم جوجل — مواعيد التفتيش والتدريب', 'جوجل درايف — أرشيف التقارير', 'نظام كيو مارك الرقمي — سحب تقارير الجودة', 'واتساب — تنبيهات العملاء'].map(function (t) {
        return '<div class="row disabled-row"><span class="grow"><strong>' + esc(t) + '</strong></span><span class="chip">غير متصل</span>' +
          '<button type="button" class="btn btn-sm" disabled>ربط</button></div>';
      }).join('') + '</div>';

    /* --- البيانات --- */
    var cloudLabel = store.cloudStatus === 'connected' ? 'متصل بـ Firestore (مزامنة لحظية).'
      : store.cloudStatus === 'connecting' ? 'جاري الاتصال بـ Firestore...'
      : store.cloudStatus === 'error' ? ('تعذر المزامنة مع Firestore: ' + esc(store.cloudError))
      : 'وضع محلي فقط (localStorage).';
    html += '<div class="card"><h3>البيانات</h3><p class="sub">البيانات محفوظة في المتصفح على الجهاز ده. ' +
      (store.persistOk ? 'الحفظ المحلي شغال.' : 'الحفظ المحلي مش شغال: ' + esc(store.persistError)) +
      ' · السحابة: ' + cloudLabel + '</p>' +
      '<div class="inline-actions">' +
      '<button type="button" class="btn" data-action="export-json">تصدير نسخة (JSON)</button>' +
      '<label class="btn" style="display:inline-flex;align-items:center;gap:6px">استيراد نسخة<input type="file" accept="application/json,.json" data-change="import" hidden></label>' +
      '<button type="button" class="btn btn-danger" data-action="reset-demo">إرجاع البيانات التجريبية</button>' +
      '</div></div>';

    html += '</div>';
    $('#panelSettings').innerHTML = html;
  }

  /* ================= الدرج والبطاقات ================= */
  var drawerRef = null;

  function openDrawer(title, html, ref) {
    drawerRef = ref || null;
    $('#drawerTitle').textContent = title;
    $('#drawerBody').innerHTML = html;
    $('#drawer').hidden = false;
    $('#scrim').hidden = false;
    $('#drawerBody').scrollTop = 0;
  }
  function closeDrawer() {
    $('#drawer').hidden = true;
    $('#scrim').hidden = true;
    drawerRef = null;
    if (office.ready) office.setSelected(null);
  }
  function refreshDrawer() {
    if (!drawerRef) return;
    if (drawerRef.type === 'person') openPerson(drawerRef.id);
    else if (drawerRef.type === 'dept') openDept(drawerRef.id);
    else if (drawerRef.type === 'task') openTask(drawerRef.id);
    else if (drawerRef.type === 'role') openRoleMenu();
    else if (drawerRef.type === 'person-form') openPersonForm(drawerRef.id);
    else if (drawerRef.type === 'task-form') openTaskForm(drawerRef.id, drawerRef.preset);
    else if (drawerRef.type === 'dept-form') openDeptForm(drawerRef.id);
    else if (drawerRef.type === 'lead-form') openLeadForm(drawerRef.id);
    else if (drawerRef.type === 'handoff') openHandoff(drawerRef.id);
  }

  function levelLabel(l) { return ({ owner: 'مالك', manager: 'مدير', member: 'عضو' })[l] || 'عضو'; }

  function openPerson(id) {
    var p = store.person(id);
    if (!p) { closeDrawer(); return; }
    var d = store.dept(p.deptId), mgr = store.person(p.managerId);
    var tasks = store.tasksOfPerson(id);
    var openTasks = tasks.filter(function (t) { return t.status !== 'done'; });
    var doneCount = tasks.length - openTasks.length;
    if (office.ready) office.setSelected(id);
    var html = '<div style="display:flex;gap:12px;align-items:center;margin-bottom:12px">' +
      '<span class="avatar-xs" style="width:52px;height:52px;font-size:18px;background:' + esc(d ? d.color : '#5b6b67') + '">' + esc(initials(p.name)) + '</span>' +
      '<div><div style="font-size:17px;font-weight:700">' + esc(p.name) + '</div>' +
      '<div class="sub">' + esc(p.title || '—') + ' · ' + esc(d ? d.name : '—') + '</div>' +
      '<div style="margin-top:5px;display:flex;gap:5px;flex-wrap:wrap">' + ownerChip(p) + demoChip(p) +
      '<span class="chip">' + levelLabel(p.level) + '</span>' +
      '<span class="avail ' + esc(p.availability) + '"><i></i>' + (AVAIL[p.availability] || 'متاح') + '</span></div></div></div>';

    html += '<dl class="kv">' +
      '<dt>الوحدة/النظام</dt><dd>' + esc(p.unit || (d && d.unit) || '—') + '</dd>' +
      '<dt>المدير</dt><dd>' + esc(mgr ? mgr.name : (p.isOwner ? '—' : 'غير محدد')) + '</dd>' +
      '<dt>الصلاحية</dt><dd>' + levelLabel(p.level) + ' — ' + (p.level === 'owner' ? 'يشوف ويعدّل كل حاجة' : p.level === 'manager' ? 'يشوف قسمه وفريقه' : 'يشوف مهامه هو بس') + '</dd>' +
      '<dt>نوع الحساب</dt><dd>' + (KIND[p.kind] || KIND.display) + '</dd>' +
      '<dt>آخر تحديث</dt><dd>' + timeAgo(p.updatedAt) + '</dd>' +
      '</dl>';

    if (p.responsibilities) html += '<div class="section-title">المسؤوليات</div><p class="sub" style="margin:0">' + esc(p.responsibilities) + '</p>';
    if (p.deliverables) html += '<div class="section-title">التسليمات</div><p class="sub" style="margin:0">' + esc(p.deliverables) + '</p>';

    html += '<div class="section-title">المهام الحالية (' + openTasks.length + ' مفتوحة · ' + doneCount + ' مكتملة)</div>';
    if (!openTasks.length) html += '<div class="empty">مفيش مهام مفتوحة</div>';
    openTasks.forEach(function (t) {
      html += '<div class="row" data-action="open-task" data-id="' + t.id + '">' +
        '<span class="grow"><strong>' + esc(t.title) + '</strong><span>' + typeLabel(t.type) + ' · ' + esc(t.project || 'بدون مشروع') + '</span></span>' +
        statusChip(t.status) + taskChip(t) + '</div>';
    });

    html += '<div class="section-title">التوفر (يدوي)</div>' +
      '<div class="field"><select data-change="availability" data-id="' + p.id + '">' +
      Object.keys(AVAIL).map(function (k) {
        return '<option value="' + k + '"' + (p.availability === k ? ' selected' : '') + '>' + AVAIL[k] + '</option>';
      }).join('') + '</select><div class="help">مفيش مصدر حقيقي لحالة التوفر، فبتتضبط يدوي.</div></div>';

    html += '<div class="form-actions">' +
      (canEdit() ? '<button type="button" class="btn btn-primary" data-action="assign-task" data-id="' + p.id + '">+ إسناد مهمة</button>' : '') +
      '<button type="button" class="btn" data-action="edit-person" data-id="' + p.id + '">تعديل البيانات</button>' +
      '</div>';
    openDrawer('بطاقة ' + p.name, html, { type: 'person', id: id });
  }

  function openDept(id) {
    var d = store.dept(id);
    if (!d) { closeDrawer(); return; }
    var mgr = store.person(d.managerId);
    var people = store.peopleOf(id);
    var tasks = store.tasksOf(id);
    var counts = { new: 0, doing: 0, review: 0, done: 0 };
    tasks.forEach(function (t) { if (counts[t.status] !== undefined) counts[t.status]++; });
    if (office.ready && ui.mode === '3d') office.focus('dept', id);
    var html = '<div style="display:flex;gap:10px;align-items:center;margin-bottom:10px">' +
      '<span class="map-dot" style="background:' + esc(d.color) + ';width:16px;height:16px"></span>' +
      '<div><div style="font-size:17px;font-weight:700">' + esc(d.name) + '</div>' +
      '<div class="sub">' + esc(d.unit || '') + '</div></div></div>';
    if (d.purpose) html += '<p class="sub" style="margin-top:0">' + esc(d.purpose) + '</p>';
    html += '<dl class="kv"><dt>مدير القسم</dt><dd>' + esc(mgr ? mgr.name : 'غير محدد') + '</dd>' +
      '<dt>الأعضاء</dt><dd>' + people.length + '</dd>' +
      '<dt>المهام</dt><dd>جديدة ' + counts['new'] + ' · تنفيذ ' + counts['doing'] + ' · مراجعة ' + counts['review'] + ' · مكتملة ' + counts['done'] + '</dd></dl>';

    html += '<div class="section-title">الأعضاء</div>';
    if (!people.length) html += '<div class="empty">مفيش أعضاء في القسم</div>';
    people.forEach(function (p) {
      html += '<div class="row" data-action="open-person" data-id="' + p.id + '">' +
        '<span class="avatar-xs" style="background:' + esc(d.color) + '">' + esc(initials(p.name)) + '</span>' +
        '<span class="grow"><strong>' + esc(p.name) + '</strong><span>' + esc(p.title || '') + '</span></span>' +
        '<span class="chip">' + levelLabel(p.level) + '</span></div>';
    });

    html += '<div class="section-title">المهام المفتوحة</div>';
    var open = tasks.filter(function (t) { return t.status !== 'done'; });
    if (!open.length) html += '<div class="empty">مفيش مهام مفتوحة</div>';
    open.forEach(function (t) {
      html += '<div class="row" data-action="open-task" data-id="' + t.id + '">' +
        '<span class="grow"><strong>' + esc(t.title) + '</strong><span>' + esc(personName(t.ownerId)) + '</span></span>' +
        statusChip(t.status) + taskChip(t) + '</div>';
    });

    html += '<div class="form-actions">' +
      (canEdit() ? '<button type="button" class="btn btn-primary" data-action="new-task" data-dept="' + d.id + '">+ مهمة للقسم</button>' : '') +
      '<button type="button" class="btn" data-action="edit-dept" data-id="' + d.id + '">تعديل القسم</button></div>';
    openDrawer('قسم ' + d.name, html, { type: 'dept', id: id });
  }

  function openTask(id) {
    var t = store.task(id);
    if (!t) { closeDrawer(); return; }
    var p = store.person(t.ownerId), d = store.dept(t.deptId);
    var due = dueLabel(t.due, t.status);
    var html = '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
      statusChip(t.status) + '<span class="chip ' + typeCls(t.type) + '">' + typeLabel(t.type) + '</span>' +
      '<span class="chip ' + (due.tone === 'late' ? 'st-late' : '') + '">' + esc(due.text) + '</span>' +
      (t.needsOwnerDecision ? '<span class="chip st-review">مستني قرار المالك</span>' : '') + '</div>' +
      '<h3 style="font-size:17px;margin-bottom:10px">' + esc(t.title) + '</h3>' +
      '<dl class="kv">' +
      '<dt>المشروع</dt><dd>' + esc(t.project || '—') + '</dd>' +
      '<dt>المسؤول</dt><dd>' + esc(p ? p.name : 'غير مُسند') + '</dd>' +
      '<dt>القسم</dt><dd>' + esc(d ? d.name : '—') + '</dd>' +
      '<dt>الموعد</dt><dd>' + fmtDateFull(t.due) + '</dd>' +
      '<dt>المخرج المطلوب</dt><dd>' + esc(t.output || '—') + '</dd>' +
      '<dt>آخر تحديث</dt><dd>' + timeAgo(t.updatedAt) + '</dd>' +
      '</dl>';

    html += '<div class="section-title">الحالة</div><div class="inline-actions">';
    ORDER.forEach(function (s) {
      html += '<button type="button" class="btn btn-sm' + (t.status === s ? ' btn-primary' : '') + '" data-action="set-status" data-id="' + t.id + '" data-status="' + s + '">' + STATUS[s].label + '</button>';
    });
    html += '</div>';

    html += '<div class="section-title">سجل التسليم بين الأقسام</div>';
    if (!t.handoffs || !t.handoffs.length) {
      html += '<div class="empty">لسه مفيش تسليم مسجّل</div>';
    } else {
      html += '<div class="timeline">';
      t.handoffs.slice().reverse().forEach(function (h) {
        var from = store.person(h.fromId), to = store.person(h.toId);
        var fd = store.dept(h.fromDeptId), td = store.dept(h.toDeptId);
        html += '<div class="ev"><strong>' + esc(from ? from.name : '—') + ' (' + esc(fd ? fd.name : '—') + ') → ' + esc(to ? to.name : '—') + ' (' + esc(td ? td.name : '—') + ')</strong>' +
          '<div>اتسلّم: ' + esc(h.what || '—') + '</div>' +
          '<div>الخطوة الجاية: ' + esc(h.nextStep || '—') + '</div>' +
          '<span>' + timeAgo(h.at) + '</span></div>';
      });
      html += '</div>';
    }

    html += '<div class="form-actions">' +
      (canEdit() ? '<button type="button" class="btn btn-primary" data-action="handoff" data-id="' + t.id + '">تسليم لقسم تاني</button>' : '') +
      (canEdit() ? '<button type="button" class="btn" data-action="edit-task" data-id="' + t.id + '">تعديل</button>' : '') +
      (canEdit() ? '<button type="button" class="btn" data-action="toggle-decision" data-id="' + t.id + '">' + (t.needsOwnerDecision ? 'شيل علامة قرار المالك' : 'علّم كمستني قرار المالك') + '</button>' : '') +
      (canDeleteTask() ? '<button type="button" class="btn btn-danger" data-action="delete-task" data-id="' + t.id + '">حذف</button>' : '') +
      '</div>';
    openDrawer('تفاصيل المهمة', html, { type: 'task', id: id });
  }

  function openHandoff(id) {
    var t = store.task(id);
    if (!t) { closeDrawer(); return; }
    var others = store.state.people.filter(function (p) { return p.id !== t.ownerId; });
    var html = '<p class="sub">سجّل اللي اتسلّم ومين عليه الخطوة الجاية. المهمة هتتنقل لقسمه تلقائيًا.</p>' +
      '<form data-form="handoff" data-id="' + t.id + '">' +
      '<div class="field"><label>اللي اتسلّم</label><textarea name="what" required placeholder="مثال: تقرير التفتيش PDF + 12 صورة ملاحظات"></textarea></div>' +
      '<div class="field"><label>اللي عليه الخطوة الجاية</label><select name="toId" required>' +
      others.map(function (p) {
        var d = store.dept(p.deptId);
        return '<option value="' + p.id + '">' + esc(p.name) + ' — ' + esc(d ? d.name : '') + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>الخطوة الجاية</label><textarea name="nextStep" placeholder="مثال: مراجعة وتوقيع المالك ثم الإرسال للعميل"></textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">سجّل التسليم</button>' +
      '<button type="button" class="btn" data-action="open-task" data-id="' + t.id + '">رجوع</button></div></form>';
    openDrawer('تسليم: ' + t.title, html, { type: 'handoff', id: id });
  }

  /* ================= النماذج ================= */
  function personOptions(sel, includeNone) {
    var out = includeNone ? '<option value="">— بدون مدير —</option>' : '';
    store.state.people.forEach(function (p) {
      out += '<option value="' + p.id + '"' + (sel === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    });
    return out;
  }
  function deptOptions(sel) {
    return store.state.departments.map(function (d) {
      return '<option value="' + d.id + '"' + (sel === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>';
    }).join('');
  }

  function openPersonForm(id) {
    var p = id ? store.person(id) : null;
    var isNew = !p;
    p = p || { name: '', title: '', deptId: store.state.departments[0] ? store.state.departments[0].id : '', unit: '', managerId: '', level: 'member', kind: 'human', availability: 'available', responsibilities: '', deliverables: '', isDemo: false, isOwner: false };
    var html = '<form data-form="person" data-id="' + (id || '') + '">' +
      '<div class="field"><label>الاسم</label><input type="text" name="name" value="' + esc(p.name) + '" required></div>' +
      '<div class="field-row"><div class="field"><label>المسمى</label><input type="text" name="title" value="' + esc(p.title) + '"></div>' +
      '<div class="field"><label>القسم</label><select name="deptId">' + deptOptions(p.deptId) + '</select></div></div>' +
      '<div class="field-row"><div class="field"><label>الوحدة/النظام</label><input type="text" name="unit" value="' + esc(p.unit || '') + '" placeholder="مثال: نظام كيو مارك"></div>' +
      '<div class="field"><label>المدير</label><select name="managerId">' + personOptions(p.managerId, true) + '</select></div></div>' +
      '<div class="field-row"><div class="field"><label>الصلاحية</label><select name="level">' +
      ['member:عضو — يشوف شغله بس', 'manager:مدير — يشوف قسمه وفريقه', 'owner:مالك — كل حاجة'].map(function (o) {
        var v = o.split(':');
        return '<option value="' + v[0] + '"' + (p.level === v[0] ? ' selected' : '') + '>' + v[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>نوع الحساب</label><select name="kind">' +
      Object.keys(KIND).map(function (k) {
        return '<option value="' + k + '"' + (p.kind === k ? ' selected' : '') + '>' + KIND[k] + '</option>';
      }).join('') + '</select></div></div>' +
      '<div class="field"><label>التوفر</label><select name="availability">' +
      Object.keys(AVAIL).map(function (k) {
        return '<option value="' + k + '"' + (p.availability === k ? ' selected' : '') + '>' + AVAIL[k] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>المسؤوليات</label><textarea name="responsibilities">' + esc(p.responsibilities) + '</textarea></div>' +
      '<div class="field"><label>التسليمات (بيعمل إيه ولمين)</label><textarea name="deliverables">' + esc(p.deliverables) + '</textarea></div>' +
      '<label class="check"><input type="checkbox" name="isDemo"' + (p.isDemo ? ' checked' : '') + '> بيانات تجريبية (تقدر تحذفها في أي وقت)</label>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">' + (isNew ? 'إضافة العضو' : 'حفظ التعديل') + '</button>' +
      '<button type="button" class="btn" data-action="close-drawer">إلغاء</button></div></form>';
    openDrawer(isNew ? 'عضو جديد' : 'تعديل: ' + p.name, html, { type: 'person-form', id: id });
  }

  function openTaskForm(id, preset) {
    var t = id ? store.task(id) : null;
    var isNew = !t;
    preset = preset || {};
    var deptFirst = preset.deptId && store.peopleOf(preset.deptId)[0];
    t = t || {
      title: '', project: '', type: 'ops', ownerId: preset.ownerId || (deptFirst && deptFirst.id) || (store.state.people[0] && store.state.people[0].id),
      deptId: preset.deptId || '', due: store.todayISO(), status: 'new', output: '', needsOwnerDecision: false
    };
    if (preset.deptId && !t.deptId) t.deptId = preset.deptId;
    var html = '<form data-form="task" data-id="' + (id || '') + '">' +
      '<div class="field"><label>عنوان المهمة</label><input type="text" name="title" value="' + esc(t.title) + '" required></div>' +
      '<div class="field-row"><div class="field"><label>المشروع</label><input type="text" name="project" value="' + esc(t.project) + '"></div>' +
      '<div class="field"><label>النوع</label><select name="type">' +
      [['ops', 'تشغيلية'], ['admin', 'إدارية'], ['marketing', 'تسويقية']].map(function (o) {
        return '<option value="' + o[0] + '"' + ((t.type || 'ops') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') + '</select></div></div>' +
      '<div class="field-row"><div class="field"><label>المسؤول عن التسليم</label><select name="ownerId">' + personOptions(t.ownerId, false) + '</select></div>' +
      '<div class="field"><label>الموعد</label><input type="date" name="due" value="' + esc(t.due) + '"></div></div>' +
      '<div class="field"><label>الحالة</label><select name="status">' +
      ORDER.map(function (s) { return '<option value="' + s + '"' + (t.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('') +
      '</select><div class="help">القسم بيتحدد تلقائيًا من قسم المسؤول.</div></div>' +
      '<div class="field"><label>المخرج المطلوب</label><textarea name="output">' + esc(t.output) + '</textarea></div>' +
      '<label class="check"><input type="checkbox" name="needsOwnerDecision"' + (t.needsOwnerDecision ? ' checked' : '') + '> مستني قرار المالك</label>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">' + (isNew ? 'إضافة المهمة' : 'حفظ') + '</button>' +
      '<button type="button" class="btn" data-action="close-drawer">إلغاء</button></div></form>';
    openDrawer(isNew ? 'مهمة جديدة' : 'تعديل المهمة', html, { type: 'task-form', id: id, preset: preset });
  }

  function openDeptForm(id) {
    var d = id ? store.dept(id) : null;
    var isNew = !d;
    d = d || { name: '', color: '#2F8F7F', purpose: '', unit: '', managerId: '' };
    var html = '<form data-form="dept" data-id="' + (id || '') + '">' +
      '<div class="field"><label>اسم القسم</label><input type="text" name="name" value="' + esc(d.name) + '" required></div>' +
      '<div class="field"><label>الوحدة/النظام</label><input type="text" name="unit" value="' + esc(d.unit || '') + '" placeholder="مثال: نظام SOP"></div>' +
      '<div class="field"><label>مدير القسم</label><select name="managerId">' + personOptions(d.managerId, true) + '</select></div>' +
      '<div class="field"><label>اللون</label><input type="color" name="color" value="' + esc(d.color) + '"></div>' +
      '<div class="field"><label>وظيفة القسم</label><textarea name="purpose">' + esc(d.purpose || '') + '</textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">' + (isNew ? 'إضافة القسم' : 'حفظ') + '</button>' +
      '<button type="button" class="btn" data-action="close-drawer">إلغاء</button></div></form>';
    openDrawer(isNew ? 'قسم جديد' : 'تعديل القسم', html, { type: 'dept-form', id: id });
  }

  function openLeadForm(id) {
    var l = id ? store.lead(id) : null;
    var isNew = !l;
    l = l || { name: '', stage: 'new', lastContact: '', nextAction: '', nextActionDate: '', note: '' };
    var html = '<form data-form="lead" data-id="' + (id || '') + '">' +
      '<div class="field"><label>اسم العميل</label><input type="text" name="name" value="' + esc(l.name) + '" required></div>' +
      '<div class="field-row"><div class="field"><label>المرحلة</label><select name="stage">' +
      Object.keys(STAGE).map(function (k) { return '<option value="' + k + '"' + (l.stage === k ? ' selected' : '') + '>' + STAGE[k] + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>آخر تواصل</label><input type="date" name="lastContact" value="' + esc(l.lastContact) + '"></div></div>' +
      '<div class="field-row"><div class="field"><label>الإجراء التالي</label><input type="text" name="nextAction" value="' + esc(l.nextAction) + '"></div>' +
      '<div class="field"><label>موعده</label><input type="date" name="nextActionDate" value="' + esc(l.nextActionDate) + '"></div></div>' +
      '<div class="field"><label>ملاحظة</label><textarea name="note">' + esc(l.note) + '</textarea></div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">' + (isNew ? 'إضافة' : 'حفظ') + '</button>' +
      (isNew ? '' : '<button type="button" class="btn btn-danger" data-action="delete-lead" data-id="' + l.id + '">حذف</button>') +
      '<button type="button" class="btn" data-action="close-drawer">إلغاء</button></div></form>';
    openDrawer(isNew ? 'عميل محتمل جديد' : 'تعديل العميل', html, { type: 'lead-form', id: id });
  }

  function openRoleMenu() {
    var s = store.state;
    var html = '<p class="sub">اختار انت شايف التطبيق كإيه. ده بيغيّر اللي بيظهر ومين يقدر يعدّل — مش بيغيّر البيانات.</p>';
    html += '<div class="row" data-action="set-role" data-role="owner"><span class="grow"><strong>المالك (أنت)</strong><span>كل الأقسام والمهام والإعدادات</span></span><span class="chip">' + (ui.role === 'owner' ? 'الحالي' : '') + '</span></div>';
    s.people.filter(function (p) { return p.level === 'manager'; }).forEach(function (p) {
      html += '<div class="row" data-action="set-role" data-role="manager" data-id="' + p.id + '"><span class="grow"><strong>' + esc(p.name) + '</strong><span>مدير — يشوف قسمه وفريقه</span></span><span class="chip">' + (ui.role === 'manager' && ui.actorId === p.id ? 'الحالي' : '') + '</span></div>';
    });
    s.people.filter(function (p) { return p.level !== 'owner' && p.level !== 'manager'; }).forEach(function (p) {
      html += '<div class="row" data-action="set-role" data-role="member" data-id="' + p.id + '"><span class="grow"><strong>' + esc(p.name) + '</strong><span>عضو — يشوف مهامه هو بس</span></span><span class="chip">' + (ui.role === 'member' && ui.actorId === p.id ? 'الحالي' : '') + '</span></div>';
    });
    openDrawer('شوف التطبيق كـ', html, { type: 'role' });
  }

  /* ================= الأحداث ================= */
  function setRole(role, id) {
    ui.role = role;
    ui.actorId = role === 'owner' ? null : id;
    store.updateSettings({ previewRole: role, previewActorId: ui.actorId });
    if (role !== 'owner' && ui.view === 'settings') ui.view = 'office';
    closeDrawer();
    showView(ui.view);
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');
    switch (a) {
      case 'view': showView(el.getAttribute('data-view')); break;
      case 'toggle-mode':
        ui.mode = ui.mode === '3d' ? '2d' : '3d';
        store.updateSettings({ view: ui.mode });
        try { localStorage.setItem('qmark-view-chosen', '1'); } catch (err) {}
        showView('office');
        break;
      case 'role-menu': openRoleMenu(); break;
      case 'set-role': setRole(el.getAttribute('data-role'), id); break;
      case 'focus-dept':
        if (office.ready) office.focus('dept', id);
        openDept(id);
        break;
      case 'focus-zone':
        var z = el.getAttribute('data-zone');
        if (z === 'board') { showView('tasks'); break; }
        if (z === 'meeting') { showView('today'); break; }
        if (office.ready) office.focus(z, null);
        break;
      case 'zoom': if (office.ready) office.zoom(el.getAttribute('data-dir')); break;
      case 'toggle-map': $('#mapList').classList.toggle('is-open'); break;
      case 'open-person': openPerson(id); break;
      case 'open-dept': openDept(id); break;
      case 'open-task': openTask(id); break;
      case 'close-drawer': closeDrawer(); break;
      case 'new-task': openTaskForm(null, { deptId: el.getAttribute('data-dept') || '' }); break;
      case 'assign-task': openTaskForm(null, { ownerId: id }); break;
      case 'edit-task': openTaskForm(id); break;
      case 'delete-task':
        if (confirm('تحذف المهمة نهائيًا؟')) { store.deleteTask(id); closeDrawer(); toast('اتحذفت'); }
        break;
      case 'toggle-decision':
        var tk = store.task(id);
        if (tk) { store.updateTask(id, { needsOwnerDecision: !tk.needsOwnerDecision }); }
        break;
      case 'handoff': openHandoff(id); break;
      case 'set-status':
        store.setStatus(id, el.getAttribute('data-status'));
        toast('الحالة اتحدثت');
        break;
      case 'new-person': openPersonForm(null); break;
      case 'edit-person': openPersonForm(id); break;
      case 'delete-person':
        if (confirm('تحذف العضو؟')) {
          var r = store.deletePerson(id);
          if (r && r.ok === false) toast(r.reason); else { closeDrawer(); toast('اتحذف'); }
        }
        break;
      case 'new-dept': openDeptForm(null); break;
      case 'edit-dept': openDeptForm(id); break;
      case 'delete-dept':
        if (confirm('تحذف القسم؟')) {
          var rd = store.deleteDept(id);
          if (rd && rd.ok === false) toast(rd.reason); else { closeDrawer(); toast('اتحذف'); }
        }
        break;
      case 'new-lead': openLeadForm(null); break;
      case 'edit-lead': openLeadForm(id); break;
      case 'delete-lead':
        if (confirm('تحذف العميل؟')) { store.deleteLead(id); closeDrawer(); toast('اتحذف'); }
        break;
      case 'toggle-portal':
        var on = !store.state.settings.clientPortal;
        store.updateSettings({ clientPortal: on });
        toast(on ? 'بوابة العميل اتسجلت كمفعّلة (محتاجة ربط خارجي)' : 'بوابة العميل اتقفلت');
        break;
      case 'filter-type':
        ui.filterType = el.getAttribute('data-type') || '';
        renderBoard();
        break;
      case 'clear-logo':
        store.updateCompany({ brand: { logo: null } });
        toast('الشعار اتمسح');
        break;
      case 'export-json':
        var blob = new Blob([store.exportJSON()], { type: 'application/json' });
        var link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'qmark-office-data.json';
        document.body.appendChild(link);
        link.click();
        setTimeout(function () { URL.revokeObjectURL(link.href); link.remove(); }, 1500);
        toast('نزل ملف البيانات');
        break;
      case 'reset-demo':
        if (confirm('ترجّع البيانات التجريبية وتلغي تعديلاتك؟')) {
          store.resetDemo();
          closeDrawer();
          toast('رجعت البيانات التجريبية');
        }
        break;
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    var what = el.getAttribute('data-change');
    if (!what) return;
    if (what === 'filter-dept') { ui.filterDept = el.value; renderBoard(); }
    else if (what === 'filter-person') { ui.filterPerson = el.value; renderBoard(); }
    else if (what === 'role') {
      var v = el.value.split(':');
      setRole(v[0], v[1] || null);
    } else if (what === 'availability') {
      store.updatePerson(el.getAttribute('data-id'), { availability: el.value });
      toast('التوفر اتحدث');
    } else if (what === 'logo') {
      var f = el.files && el.files[0];
      if (!f) return;
      if (f.size > 400 * 1024) { toast('اللوجو كبير — خليه أقل من 400 كيلوبايت'); return; }
      var reader = new FileReader();
      reader.onload = function () { store.updateCompany({ brand: { logo: reader.result } }); toast('الشعار اتحفظ'); };
      reader.readAsDataURL(f);
    } else if (what === 'import') {
      var fi = el.files && el.files[0];
      if (!fi) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          store.importJSON(rd.result);
          toast('البيانات اتحمّلت');
          showView('office');
        } catch (err) { toast('الملف مش صالح: ' + err.message); }
      };
      rd.readAsText(fi);
    }
  });

  document.addEventListener('submit', function (e) {
    var form = e.target;
    var kind = form.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    var fd = new FormData(form);
    var id = form.getAttribute('data-id');
    if (kind === 'company') {
      var goals = ['delivery', 'team', 'sales'].filter(function (g) { return fd.get('goal_' + g); });
      store.updateCompany({
        name: fd.get('name'), nameEn: fd.get('nameEn'), sector: fd.get('sector'),
        services: String(fd.get('services') || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
        usersType: fd.get('usersType'), goals: goals,
        brand: { primary: fd.get('primary'), accent: fd.get('accent') }
      });
      toast('بيانات الشركة اتحفظت');
      renderSettings();
    } else if (kind === 'person') {
      var data = {
        name: fd.get('name'), title: fd.get('title'), deptId: fd.get('deptId'), unit: fd.get('unit'),
        managerId: fd.get('managerId') || null, level: fd.get('level'), kind: fd.get('kind'),
        availability: fd.get('availability'), responsibilities: fd.get('responsibilities'),
        deliverables: fd.get('deliverables'), isDemo: !!fd.get('isDemo')
      };
      if (id) { store.updatePerson(id, data); toast('اتحفظ'); openPerson(id); }
      else { var np = store.addPerson(data); toast('العضو اتضاف'); openPerson(np.id); }
    } else if (kind === 'task') {
      var td = {
        title: fd.get('title'), project: fd.get('project'), type: fd.get('type'), ownerId: fd.get('ownerId'),
        due: fd.get('due'), status: fd.get('status'), output: fd.get('output'),
        needsOwnerDecision: !!fd.get('needsOwnerDecision')
      };
      if (id) { store.updateTask(id, td); toast('اتحفظ'); openTask(id); }
      else { var nt = store.addTask(td); toast('المهمة اتضافت'); openTask(nt.id); }
    } else if (kind === 'dept') {
      var dd = { name: fd.get('name'), unit: fd.get('unit'), color: fd.get('color'), purpose: fd.get('purpose'), managerId: fd.get('managerId') || null };
      if (id) { store.updateDept(id, dd); toast('اتحفظ'); openDept(id); }
      else { var nd = store.addDept(dd); toast('القسم اتضاف'); openDept(nd.id); }
    } else if (kind === 'lead') {
      var ld = { name: fd.get('name'), stage: fd.get('stage'), lastContact: fd.get('lastContact'), nextAction: fd.get('nextAction'), nextActionDate: fd.get('nextActionDate'), note: fd.get('note') };
      if (id) { store.updateLead(id, ld); toast('اتحفظ'); } else { store.addLead(ld); toast('العميل اتضاف'); }
      closeDrawer();
      if (ui.view === 'leads') renderLeads();
    } else if (kind === 'handoff') {
      var t = store.handoff(id, { toId: fd.get('toId'), what: fd.get('what'), nextStep: fd.get('nextStep') });
      if (t) { toast('التسليم اتسجل'); openTask(id); }
    }
  });

  /* ================= التشغيل ================= */
  function refresh() {
    renderHeader();
    renderView();
    refreshDrawer();
  }

  function boot() {
    store.load();
    ui.role = store.state.settings.previewRole || 'owner';
    ui.actorId = store.state.settings.previewActorId || null;
    ui.mode = store.state.settings.view === '2d' ? '2d' : '3d';
    var chosen = null;
    try { chosen = localStorage.getItem('qmark-view-chosen'); } catch (e) {}
    if (!chosen && global.innerWidth < 900) ui.mode = '2d';
    store.on(refresh);
    showView('office');
    global.addEventListener('resize', function () {
      if (office.ready) office.resize();
    });
    document.addEventListener('visibilitychange', function () {
      if (office.ready) office.pause(document.hidden || ui.view !== 'office');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
    });
  }

  ui.boot = boot;
  ui.openPerson = openPerson;
  ui.openDept = openDept;
  ui.openTask = openTask;
  ui.openTaskForm = openTaskForm;
  ui.openPersonForm = openPersonForm;
  ui.closeDrawer = closeDrawer;
  ui.visibleTasks = visibleTasks;
})(window);