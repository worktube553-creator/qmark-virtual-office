/* js/v2-events.js — أحداث المدير العام وHR والتدريب والتصعيد والجزاءات */
import { store } from './store.js';
import { esc } from './core.js';
import { isoIn, openCount, pickOwner, deptByKey } from './utils.js';
import { analyze, buildPlan, questionFor, thinkingSteps, askAi } from './director.js';
import { perf, suggestPen, canApprovePen, actorName } from './hr.js';
import { weight } from './training.js';
import { appState as v2 } from './state.js';

export function mountV2Events() {
    /* ---------- الأحداث ---------- */
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-action]');
      if (!el) return;
      var a = el.getAttribute('data-action'), id = el.getAttribute('data-id');
      if (a === 'dir-example') {
        var ta = document.querySelector('#dirText');
        if (ta) { ta.value = el.getAttribute('data-text'); ta.focus(); }
        return;
      }
      if (a === 'dir-think') {
        var text = (document.querySelector('#dirText') || {}).value || '';
        if (!text.trim()) { QM.ui.helpers.toast('اكتب الطلب الأول'); return; }
        var an = analyze(text);
        var useAi = !!(window.QM.ai && QM.ai.hasDirector());
        v2.draft = {
          text: text, analysis: an, thinking: thinkingSteps(an),
          question: an.missing.length ? questionFor(an) : '',
          plan: an.missing.length ? [] : buildPlan(an),
          source: useAi ? 'pending' : 'rules', pending: useAi, aiError: ''
        };
        v2.renderDirector();
        if (useAi) askAi(text);
        return;
      }
      if (a === 'dir-answer') {
        var ans = (document.querySelector('#dirAnswer') || {}).value || '';
        if (!ans.trim()) { QM.ui.helpers.toast('اكتب الإجابة'); return; }
        var an2 = v2.draft.analysis;
        an2.text = v2.draft.text + ' — ' + ans;
        if (an2.intent && an2.intent.id === 'marketing') an2.place = an2.place || ans;
        if (an2.intent && an2.intent.id === 'inspection') an2.client = an2.client || ans;
        if (!an2.period) an2.period = 14;
        an2.missing = [];
        v2.draft.thinking = v2.draft.thinking.concat(['أضفت إجابتك: ' + ans, 'بقى الطلب مكتمل — جهزت الخطة.']);
        v2.draft.question = '';
        v2.draft.plan = buildPlan(an2);
        v2.draft.aiError = '';
        var useAi2 = !!(window.QM.ai && QM.ai.hasDirector());
        v2.draft.source = useAi2 ? 'pending' : 'rules';
        v2.draft.pending = useAi2;
        v2.renderDirector();
        if (useAi2) askAi(v2.draft.text + ' — ' + ans);
        return;
      }
      if (a === 'dir-approve') {
        var d = v2.draft;
        if (!d || !d.plan) return;
        d.plan.forEach(function (t) {
          store.addTask({
            title: t.title, project: (d.analysis.place || d.analysis.client || 'من المدير العام'),
            type: d.analysis.intent.id === 'marketing' ? 'marketing' : d.analysis.intent.id === 'admin' ? 'admin' : 'ops',
            ownerId: t.ownerId, due: t.due, status: 'new', output: t.output, origin: 'director'
          });
        });
        store.state.directorLog = store.state.directorLog || [];
        store.state.directorLog.unshift({ text: d.text, intentLabel: d.analysis.intent ? d.analysis.intent.label : '', count: d.plan.length, at: store.now() });
        store.log('المدير العام وزّع ' + d.plan.length + ' مهام: ' + d.text);
        v2.draft = null;
        QM.ui.helpers.toast('اتوزعت ' + d.plan.length + ' مهام على الأقسام');
        QM.ui.showView('tasks');
        return;
      }
      if (a === 'dir-reset') { v2.draft = null; v2.renderDirector(); return; }
      if (a === 'pen-approve' || a === 'pen-reject') {
        var pp = store.person(id);
        if (!pp) return;
        if (!canApprovePen(pp)) { QM.ui.helpers.toast('الاعتماد من مدير العضو المباشر أو المالك بس'); return; }
        var rr = perf(pp), sg2 = suggestPen(rr);
        if (!sg2) { QM.ui.helpers.toast('مفيش اقتراح جزاء حاليًا'); return; }
        store.state.penalties = store.state.penalties || [];
        store.state.penalties.push({
          id: store.uid('pen'), personId: pp.id, kind: sg2.kind, value: sg2.value, why: sg2.why,
          at: store.now(), status: a === 'pen-approve' ? 'معتمد' : 'مرفوض', by: actorName(),
          metrics: { open: rr.open, late: rr.late, returned: rr.returned, done: rr.done, commit: rr.commit }
        });
        store.log((a === 'pen-approve' ? 'اعتماد ' : 'رفض ') + sg2.kind + ' لـ' + pp.name + ' (تسجيل داخلي)');
        store.save();
        v2.renderHR();
        QM.ui.helpers.toast(a === 'pen-approve' ? 'اتسجل ' + sg2.kind + ' — توثيق داخلي بس' : 'الاقتراح اترفض');
        return;
      }
      if (a === 'sys-task') {
        QM.ui.openTaskForm(null, { ownerId: 'p-system', deptId: 'd-system', project: 'system.qmarkeg.com' });
        return;
      }
      if (a === 'hr-approve') {
        store.state.vacancies.push({
          id: store.uid('v'), role: el.getAttribute('data-role'), deptId: el.getAttribute('data-dept'),
          reason: el.getAttribute('data-reason'), priority: el.getAttribute('data-pri'), status: 'approved', at: store.now()
        });
        store.log('اعتماد احتياج توظيف: ' + el.getAttribute('data-role'));
        store.save();
        v2.renderHR();
        return;
      }
      if (a === 'hr-search') {
        var v = store.state.vacancies.filter(function (x) { return x.id === id; })[0];
        if (v) { v.status = 'searching'; store.save(); v2.renderHR(); }
        return;
      }
      if (a === 'hr-hire') {
        var vv = store.state.vacancies.filter(function (x) { return x.id === id; })[0];
        if (!vv) return;
        var dd = store.dept(vv.deptId);
        var mgr = store.person(dd && dd.managerId);
        var np = store.addPerson({
          name: 'عضو جديد — ' + vv.role, title: vv.role, deptId: vv.deptId, unit: dd ? dd.unit : '',
          managerId: mgr ? mgr.id : null, level: 'member', kind: 'human', isDemo: false,
          availability: 'available', responsibilities: 'يحدد لاحقًا مع مدير القسم', deliverables: 'يحدد لاحقًا'
        });
        vv.status = 'hired'; vv.hiredPersonId = np.id;
        store.log('تعيين جديد: ' + vv.role + ' في ' + (dd ? dd.name : ''));
        store.save();
        QM.ui.openPerson(np.id);
        return;
      }
      if (a === 'tr-person') { v2.trainingPerson = id; v2.renderTraining(); return; }
      if (a === 'tr-plan') {
        var person = store.person(id);
        if (!person) return;
        var gaps = (person.skills || []).map(function (s) {
          return { s: s, gap: Math.max(0, s.required - s.level), w: weight(s.name) * Math.max(0, s.required - s.level) };
        }).filter(function (g) { return g.gap > 0; }).sort(function (a, b) { return b.w - a.w; });
        var mgr = store.person(person.managerId);
        store.state.training = (store.state.training || []).filter(function (t) { return t.personId !== id; });
        gaps.forEach(function (g) {
          store.state.training.push({
            id: store.uid('tr'), personId: id, skill: g.s.name,
            why: 'المستوى ' + g.s.level + ' والمطلوب ' + g.s.required + ' (فجوة ' + g.gap + ')',
            session: 'جلسة عملية على ' + g.s.name + ' + تمرين على حالة حقيقية',
            hours: 4 + g.gap * 2,
            trainer: mgr ? mgr.name : 'مدرب خارجي',
            mastery: 'يقدر ينفذ ' + g.s.name + ' لوحده على حالة واحدة بدون مساعدة',
            done: false
          });
        });
        store.save();
        v2.renderTraining();
        return;
      }
      if (a === 'tr-done') {
        var t = (store.state.training || []).filter(function (x) { return x.id === id; })[0];
        if (!t) return;
        t.done = true;
        var p = store.person(t.personId);
        if (p && p.skills) {
          p.skills.forEach(function (s) { if (s.name === t.skill && s.level < s.required) s.level += 1; });
          p.updatedAt = store.now();
        }
        store.log('جلسة تدريب مكتملة: ' + t.skill + ' — ' + (p ? p.name : ''));
        store.save();
        v2.renderTraining();
        return;
      }
    });

    document.addEventListener('submit', function (e) {
      var f = e.target;
      if (f.getAttribute('data-form') !== 'escalation') return;
      e.preventDefault();
      var fd = new FormData(f);
      store.updateSettings({ escalation: { ops: +fd.get('ops') || 48, admin: +fd.get('admin') || 72, marketing: +fd.get('marketing') || 120, ownerDecision: +fd.get('ownerDecision') || 24 } });
      QM.ui.helpers.toast('قواعد التصعيد اتحفظت');
    });

}

