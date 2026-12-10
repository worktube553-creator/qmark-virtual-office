/* js/ui/events.js — مستمعات الأحداث: بتوجّه كل ضغطة/تغيير/إرسال حسب data-action */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { visibleTasks, canEdit, canDeleteTask } from '../auth.js';
import { renderHeader } from './header.js';
import { renderBoard } from '../pages/board.js';
import { renderToday } from '../pages/today.js';
import { renderLeads } from '../pages/leads.js';
import { renderSettings } from '../pages/settings.js';
import { showView, renderView } from '../router.js';
import { openDrawer, closeDrawer, refreshDrawer, openPerson, openDept, openTask, openHandoff, openPersonForm, openTaskForm, openDeptForm, openLeadForm, openRoleMenu } from './drawers.js';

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
    } else if (what === 'data-mode') {
      if (!window.QM.data) { toast('طبقة البيانات مش محمّلة'); return; }
      var mode = el.value;
      QM.data.setMode(mode).then(function (r) {
        if (!r || r.ok) toast(mode === 'cloud' ? 'البيانات بتتزامن مع فايربيز' : 'البيانات محلية على الجهاز');
        else toast(r.error || 'مش عارف أبدّل التخزين');
        if (window.QM.ui && QM.ui.renderView) QM.ui.renderView();
      });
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

export { setRole };

