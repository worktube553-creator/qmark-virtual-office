/* js/auth.js — الصلاحيات: مين يشوف إيه ومين يعدّل إيه */
import * as core from './core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;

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

export { visibleTasks, canEdit, canDeleteTask, typeLabel, typeCls };

