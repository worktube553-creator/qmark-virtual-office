/* js/ui/drawers.js — الدرج الجانبي: بطاقة العضو/المهمة/القسم + النماذج + قائمة الدور */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { canEdit, canDeleteTask, visibleTasks, typeCls, typeLabel } from '../auth.js';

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

    if (String(p.unit || '').indexOf('qmarkeg') !== -1) {
      html += '<div class="ai-note">ده حساب مسؤول نظام كيو مارك الرقمي. التطبيق بيسجل الطلبات والمهام بس — مفيش أي باسورد أو مفتاح لنظام كيو مارك محفوظ هنا ولا هيُحفظ.</div>';
    }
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

    if (window.QM.ai) html += QM.ai.notesHtml('person', id);

    html += '<div class="form-actions">' +
      (window.QM.ai ? '<button type="button" class="btn" data-action="ask-ai" data-kind="person" data-id="' + p.id + '">اسأل المساعد</button>' : '') +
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

    if (window.QM.ai) html += QM.ai.notesHtml('task', t.id);

    html += '<div class="form-actions">' +
      (window.QM.ai ? '<button type="button" class="btn" data-action="ask-ai" data-kind="task" data-id="' + t.id + '">اسأل المساعد</button>' : '') +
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
      '<div class="field-row"><div class="field"><label>الوحدة/النظام</label><input type="text" name="unit" list="qmSystems" value="' + esc(p.unit || '') + '" placeholder="مثال: نظام كيو مارك">' +
      '<datalist id="qmSystems"><option value="نظام إدارة الشركة"><option value="نظام كيو مارك"><option value="نظام SOP"><option value="HR"><option value="التسويق والمبيعات"><option value="خدمة العملاء"><option value="system.qmarkeg.com"></datalist></div>' +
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
    t = t || {
      title: '', project: '', type: 'ops', ownerId: preset.ownerId || (store.state.people[0] && store.state.people[0].id),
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

export {
  openDrawer, closeDrawer, refreshDrawer, openPerson, openDept, openTask, openHandoff,
  openPersonForm, openTaskForm, openDeptForm, openLeadForm, openRoleMenu, levelLabel,
  personOptions, deptOptions
};

