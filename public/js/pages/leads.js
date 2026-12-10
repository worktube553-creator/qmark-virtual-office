/* js/pages/leads.js — شاشة العملاء المحتملين */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { canEdit } from '../auth.js';
import { openLeadForm } from '../ui/drawers.js';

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

export { renderLeads };

