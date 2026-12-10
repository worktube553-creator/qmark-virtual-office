/* js/router.js — التنقل بين الشاشات + التشغيل الأول (boot) */
import * as core from './core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { renderHeader } from './ui/header.js';
import { closeDrawer } from './ui/drawers.js';
import { renderBoard } from './pages/board.js';
import { renderToday } from './pages/today.js';
import { renderLeads } from './pages/leads.js';
import { renderSettings } from './pages/settings.js';
import { renderAccess } from './pages/access.js';
import { openPerson, openDept, refreshDrawer } from './ui/drawers.js';

  /* ================= التنقل ================= */
  function showView(v) {
    ui.view = v;
    $('#panelBoard').hidden = v !== 'tasks';
    $('#panelToday').hidden = v !== 'today';
    $('#panelLeads').hidden = v !== 'leads';
    $('#panelSettings').hidden = v !== 'settings';
    $('#panelDirector').hidden = v !== 'director';
    $('#panelHR').hidden = v !== 'hr';
    $('#panelTraining').hidden = v !== 'training';
    $('#panelAccess').hidden = v !== 'access';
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
    else if (ui.view === 'access') renderAccess();
    else if (ui.view === 'director' && window.QM.v2) QM.v2.renderDirector();
    else if (ui.view === 'hr' && window.QM.v2) QM.v2.renderHR();
    else if (ui.view === 'training' && window.QM.v2) QM.v2.renderTraining();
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

  /* ================= التشغيل ================= */
  function refresh() {
    renderHeader();
    renderView();
    refreshDrawer();
  }

  function boot() {
    store.load();
    if (window.QM.v2) QM.v2.ensure();
    ui.role = store.state.settings.previewRole || 'owner';
    ui.actorId = store.state.settings.previewActorId || null;
    ui.mode = store.state.settings.view === '2d' ? '2d' : '3d';
    var chosen = null;
    try { chosen = localStorage.getItem('qmark-view-chosen'); } catch (e) {}
    if (!chosen && window.innerWidth < 900) ui.mode = '2d';
    store.on(refresh);
    showView('office');
    window.addEventListener('resize', function () {
      if (office.ready) office.resize();
    });
    document.addEventListener('visibilitychange', function () {
      if (office.ready) office.pause(document.hidden || ui.view !== 'office');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeDrawer();
    });
  }

export { showView, renderView, ensure3d, renderOffice, renderMap, render2D, refresh, boot, renderHeader };

