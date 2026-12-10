/* js/pages/board.js — شاشة المهام: أعمدة الحالة + السحب والإفلات + الفلاتر */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { visibleTasks, canEdit, canDeleteTask, typeLabel, typeCls } from '../auth.js';
import { openTask, openTaskForm, openPerson } from '../ui/drawers.js';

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
          (t.origin === 'director' ? '<span class="chip demo">من المدير العام</span>' : '') +
          (window.QM.v2 && QM.v2.escalation(t).level >= 1 ? '<span class="chip st-late">' + QM.v2.escalation(t).label + '</span>' : '') +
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

export { renderBoard, bindBoardDnd };

