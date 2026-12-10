/* js/hr.js — HR: حمل الشغل، احتياج التوظيف، سجل الأداء والجزاءات، مسؤول نظام كيو مارك */
import { store } from './store.js';
import { appState as v2 } from './state.js';
import { esc } from './core.js';
import { fmt, isoIn, openCount, pickOwner, deptByKey } from './utils.js';

  /* ---------- v3: سجل الأداء والجزاءات (تسجيل داخلي) ---------- */
  function whenT(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    var p2 = function (n) { return String(n).padStart(2, '0'); };
    return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
  }
  function perf(p) {
    var today = store.todayISO();
    var mine = store.state.tasks.filter(function (t) { return t.ownerId === p.id; });
    var open = mine.filter(function (t) { return t.status !== 'done'; });
    var returned = mine.filter(function (t) { return t.status === 'returned'; });
    var late = open.filter(function (t) { return t.due && t.due < today && t.status !== 'returned'; });
    var done = mine.filter(function (t) { return t.status === 'done'; });
    var base = done.length + late.length + returned.length;
    var commit = base ? Math.round((done.length / base) * 100) : 100;
    return { person: p, open: open.length, late: late.length, returned: returned.length, done: done.length, commit: commit };
  }
  function suggestPen(r) {
    if (r.returned >= 2 || r.late >= 4) {
      return { kind: 'إنذار', value: 0, why: r.returned >= 2 ? (r.returned + ' مهمة مرتجعة — مستوى يحتاج إنذار مكتوب') : (r.late + ' مهمة متأخرة — مستوى يحتاج إنذار مكتوب') };
    }
    if (r.late >= 2 || r.returned === 1) {
      return { kind: 'خصم', value: 5, why: r.returned === 1 ? 'مهمة واحدة مرتجعة — خصم 5% مسجل للتوثيق' : (r.late + ' مهام متأخرة — خصم 5% مسجل للتوثيق') };
    }
    if (r.late === 1) return { kind: 'تنبيه', value: 0, why: 'مهمة واحدة متأخرة — تنبيه شفهي مسجل' };
    return null;
  }
  function actorName() {
    var ui = QM.ui;
    if (ui.role === 'owner') return 'المالك';
    var me = store.person(ui.actorId);
    return me ? me.name : 'غير معروف';
  }
  function canApprovePen(p) {
    var ui = QM.ui;
    if (ui.role === 'owner') return true;
    return ui.role === 'manager' && ui.actorId && p.managerId === ui.actorId;
  }
  function penFor(personId) {
    return (store.state.penalties || []).filter(function (x) { return x.personId === personId; });
  }
  function perfCard() {
    var rows = store.state.people.filter(function (p) { return !p.isOwner; });
    var html = '<div class="card"><h3>سجل الأداء والجزاءات</h3>' +
      '<p class="sub">تسجيل داخلي فقط: مفيش خصم مالي حقيقي ومفيش أي إرسال أو إجراء خارجي. الخصم بيتسجل كنسبة للتوثيق، والاعتماد من مدير العضو المباشر أو المالك.</p>' +
      '<div class="table-scroll"><table class="plain perf-table"><thead><tr><th>العضو</th><th>القسم</th><th>مفتوحة</th><th>متأخرة</th><th>مرتجعة</th><th>مكتملة</th><th>الالتزام</th><th>اقتراح الجزاء</th><th>آخر سجل</th></tr></thead><tbody>';
    rows.forEach(function (p) {
      var r = perf(p), sg = suggestPen(r), recs = penFor(p.id), last = recs.length ? recs[recs.length - 1] : null;
      var d = store.dept(p.deptId);
      html += '<tr><td><strong>' + esc(p.name) + '</strong><div class="sub" style="font-size:11px">' + esc(p.title || '') + '</div></td>' +
        '<td>' + esc(d ? d.name : '—') + '</td>' +
        '<td>' + r.open + '</td>' +
        '<td>' + (r.late ? '<span class="chip st-late">' + r.late + '</span>' : '0') + '</td>' +
        '<td>' + (r.returned ? '<span class="chip st-review">' + r.returned + '</span>' : '0') + '</td>' +
        '<td>' + r.done + '</td><td>' + r.commit + '%</td>' +
        '<td>' + (sg
          ? '<span class="chip ' + (sg.kind === 'إنذار' ? 'st-late' : sg.kind === 'خصم' ? 'st-review' : '') + '">' + esc(sg.kind) + (sg.value ? ' ' + sg.value + '%' : '') + '</span>' +
            '<div class="sub" style="font-size:11px">' + esc(sg.why) + '</div>' +
            (canApprovePen(p)
              ? '<div class="inline-actions" style="margin-top:5px"><button type="button" class="btn btn-sm btn-primary" data-action="pen-approve" data-id="' + p.id + '">اعتمد ' + esc(sg.kind) + '</button>' +
                '<button type="button" class="btn btn-sm" data-action="pen-reject" data-id="' + p.id + '">تجاهل</button></div>'
              : '<div class="sub" style="font-size:11px;margin-top:5px">الاعتماد من مدير العضو أو المالك</div>')
          : '<span class="sub">مفيش</span>') + '</td>' +
        '<td>' + (last
          ? '<span class="chip ' + (last.status === 'معتمد' ? 'st-done' : 'st-late') + '">' + esc(last.kind) + (last.value ? ' ' + last.value + '%' : '') + ' — ' + esc(last.status) + '</span>' +
            '<div class="sub" style="font-size:11px">' + esc(whenT(last.at)) + ' · ' + esc(last.by || '') + '</div>'
          : '<span class="sub">مفيش</span>') + '</td></tr>';
    });
    html += '</tbody></table></div>';
    var all = store.state.penalties || [];
    if (all.length) {
      html += '<div class="section-title">آخر الجزاءات المسجلة (' + all.length + ')</div><div class="timeline">' +
        all.slice(-6).reverse().map(function (x) {
          var p = store.person(x.personId);
          return '<div class="ev"><strong>' + esc(p ? p.name : '—') + ' — ' + esc(x.kind) + (x.value ? ' ' + x.value + '%' : '') + '</strong>' +
            '<div>' + esc(x.why) + '</div><span>' + esc(whenT(x.at)) + ' · ' + esc(x.status) + ' · ' + esc(x.by || '') + '</span></div>';
        }).join('') + '</div>';
    }
    html += '</div>';
    return html;
  }
  function systemCard() {
    var p = store.person('p-system');
    if (!p) return '';
    var tasks = store.tasksOfPerson(p.id).filter(function (t) { return t.status !== 'done'; });
    var html = '<div class="card"><h3>نظام كيو مارك الرقمي (system.qmarkeg.com)</h3>' +
      '<p class="sub">مسؤول النظام: ' + esc(p.name) + ' · نطاقه: ' + esc(p.unit || 'system.qmarkeg.com') + ' · كل طلب على النظام بيتحول لمهمة عليه.</p>' +
      '<div class="ai-warn">مفيش أي باسورد أو مفتاح لنظام كيو مارك محفوظ في التطبيق — ولا هيُحفظ. التطبيق بيسجل الطلبات والمهام بس.</div>';
    html += tasks.length
      ? tasks.map(function (t) {
        return '<div class="row" data-action="open-task" data-id="' + t.id + '"><span class="grow"><strong>' + esc(t.title) + '</strong><span>' + esc(t.project || '') + ' · موعد ' + fmt(t.due) + '</span></span>' +
          '<span class="chip ' + (t.status === 'returned' ? 'st-late' : 'st-doing') + '">' + (t.status === 'returned' ? 'مرتجع للتعديل' : 'قيد التنفيذ') + '</span></div>';
      }).join('')
      : '<div class="empty">مفيش طلبات مفتوحة على النظام</div>';
    html += '<div class="form-actions"><button type="button" class="btn btn-primary" data-action="sys-task">+ طلب/مهمة على النظام</button></div></div>';
    return html;
  }


  /* ---------- HR ---------- */
  function deptLoad() {
    var today = store.todayISO();
    return store.state.departments.map(function (d) {
      var tasks = store.tasksOf(d.id);
      var open = tasks.filter(function (t) { return t.status !== 'done'; });
      var late = open.filter(function (t) { return t.due && t.due < today; });
      var done = tasks.filter(function (t) { return t.status === 'done'; });
      var avg = 0;
      if (done.length) {
        var sum = done.reduce(function (a, t) {
          var c = new Date(t.createdAt || Date.now()), u = new Date(t.updatedAt || Date.now());
          return a + Math.max(0, Math.round((u - c) / 86400000));
        }, 0);
        avg = Math.round(sum / done.length);
      }
      var people = store.peopleOf(d.id);
      return { dept: d, open: open.length, late: late.length, people: people.length, avg: avg, per: people.length ? (open.length / people.length).toFixed(1) : '—' };
    });
  }
  function hiringNeeds() {
    return deptLoad().map(function (r) {
      var score = r.late * 3 + Math.max(0, r.open - r.people * 3) * 2 + (r.avg > 6 ? 2 : 0);
      var role = { 'جودة وتنفيذ': 'مفتش جودة', 'تشغيل': 'مسؤول تشغيل', 'تسويق ومبيعات': 'مسؤول تسويق', 'خدمة عملاء': 'مسؤول خدمة عملاء', 'إدارة': 'منسّق إداري', 'موارد بشرية': 'أخصائي HR' }[r.dept.name] || ('عضو ' + r.dept.name);
      return {
        dept: r.dept, role: role, score: score,
        reason: r.late + ' مهمة متأخرة + ' + r.open + ' مهمة مفتوحة على ' + r.people + ' عضو (متوسط ' + r.per + ' مهمة للفرد) + متوسط إغلاق ' + r.avg + ' يوم',
        priority: score >= 6 ? 'عالية' : score >= 3 ? 'متوسطة' : 'منخفضة'
      };
    }).sort(function (a, b) { return b.score - a.score; });
  }
  const renderHR = v2.renderHR = function () {
    var el = document.querySelector('#panelHR');
    var loads = deptLoad();
    var needs = hiringNeeds();
    var html = '<div class="wrap"><div class="panel-head"><h2>الموارد البشرية</h2>' +
      '<span class="sub">حمل الشغل واحتياج التوظيف — اعتماد داخلي فقط، مفيش نشر وظيفة ولا تواصل خارجي</span></div>';
    html += '<div class="card"><h3>حمل الشغل لكل قسم</h3><table class="plain"><thead><tr><th>القسم</th><th>أعضاء</th><th>مفتوحة</th><th>متأخرة</th><th>متوسط الإغلاق</th><th>مهام/فرد</th></tr></thead><tbody>' +
      loads.map(function (r) {
        return '<tr><td>' + esc(r.dept.name) + '</td><td>' + r.people + '</td><td>' + r.open + '</td><td>' + (r.late ? '<span class="chip st-late">' + r.late + '</span>' : '0') + '</td><td>' + r.avg + ' يوم</td><td>' + r.per + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    html += '<div class="card"><h3>احتياج التوظيف المقترح</h3>' +
      needs.map(function (n) {
        var existing = (store.state.vacancies || []).filter(function (v) { return v.deptId === n.dept.id && v.status !== 'hired'; })[0];
        return '<div class="row"><span class="grow"><strong>' + esc(n.role) + ' — ' + esc(n.dept.name) + '</strong><span>' + esc(n.reason) + '</span></span>' +
          '<span class="chip ' + (n.priority === 'عالية' ? 'st-late' : '') + '">' + n.priority + '</span>' +
          (existing ? '<span class="chip st-doing">شاغر ' + (existing.status === 'searching' ? 'قيد البحث' : 'معتمد') + '</span>'
            : '<button type="button" class="btn btn-sm btn-primary" data-action="hr-approve" data-dept="' + n.dept.id + '" data-role="' + esc(n.role) + '" data-reason="' + esc(n.reason) + '" data-pri="' + n.priority + '">اعتمد الاحتياج</button>') +
          '</div>';
      }).join('') + '</div>';

    var vac = store.state.vacancies || [];
    html += '<div class="card"><h3>الوظائف (' + vac.length + ')</h3>' +
      (vac.length ? vac.map(function (v) {
        var d = store.dept(v.deptId);
        return '<div class="row"><span class="grow"><strong>' + esc(v.role) + ' — ' + esc(d ? d.name : '') + '</strong><span>' + esc(v.reason) + '</span></span>' +
          '<span class="chip ' + (v.status === 'hired' ? 'st-done' : v.status === 'searching' ? 'st-doing' : 'st-new') + '">' +
          (v.status === 'hired' ? 'تم التعيين' : v.status === 'searching' ? 'قيد البحث' : 'معتمد') + '</span>' +
          (v.status === 'approved' ? '<button type="button" class="btn btn-sm" data-action="hr-search" data-id="' + v.id + '">ابدأ البحث</button>' : '') +
          (v.status !== 'hired' ? '<button type="button" class="btn btn-sm btn-primary" data-action="hr-hire" data-id="' + v.id + '">سجّل تعيين</button>' : '') +
          '</div>';
      }).join('') : '<div class="empty">مفيش وظائف معتمدة</div>') + '</div>';
    html += '</div>';
    html += perfCard();
    html += systemCard();
    el.innerHTML = html;
  };



export { perf, suggestPen, canApprovePen, perfCard, systemCard, deptLoad, hiringNeeds, renderHR, actorName };

