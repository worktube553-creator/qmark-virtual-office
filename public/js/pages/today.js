/* js/pages/today.js — شاشة «اليوم»: المتأخر + المطلوب اليوم + قرارات المالك */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { visibleTasks } from '../auth.js';
import { openTask } from '../ui/drawers.js';

  /* ================= لوحة اليوم ================= */
  function renderToday() {
    var all = visibleTasks();
    var today = store.todayISO();
    var late = [], dueToday = [], decisions = [];
    all.forEach(function (t) {
      if (t.status === 'done') return;
      if (t.due && t.due < today) late.push(t);
      if (t.due === today) dueToday.push(t);
      if (t.needsOwnerDecision || (window.QM.v2 && QM.v2.escalation(t).level === 2)) decisions.push(t);
    });
    function taskRow(t) {
      var p = store.person(t.ownerId), d = store.dept(t.deptId);
      return '<div class="row" data-action="open-task" data-id="' + t.id + '">' +
        '<span class="avatar-xs" style="background:' + esc(d ? d.color : '#5b6b67') + '">' + esc(initials(p ? p.name : '؟')) + '</span>' +
        '<span class="grow"><strong>' + esc(t.title) + '</strong><span>' + esc(t.project || 'بدون مشروع') + ' · ' + esc(d ? d.name : '—') + ' · ' + esc(p ? p.name : 'غير مُسند') + '</span></span>' +
        taskChip(t) + statusChip(t.status) +
        (window.QM.v2 && QM.v2.escalation(t).level >= 1 ? '<span class="chip st-late">' + QM.v2.escalation(t).label + '</span>' : '') + '</div>';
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

export { renderToday };

