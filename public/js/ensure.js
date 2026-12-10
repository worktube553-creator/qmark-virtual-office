/* js/ensure.js — ترحيل وتهيئة البيانات (إعدادات ناقصة، قسم/عضو النظام الرقمي، المهارات) */
import { store } from './store.js';
import { appState as v2 } from './state.js';
import { SKILLS } from './training.js';

  const ensure = v2.ensure = function () {
    var s = store.state;
    s.settings = s.settings || {};
    if (!s.settings.escalation) s.settings.escalation = { ops: 48, admin: 72, marketing: 120, ownerDecision: 24 };
    s.vacancies = s.vacancies || [];
    s.penalties = s.penalties || [];
    if (!s.departments.some(function (d) { return d.id === 'd-system'; })) {
      s.departments.push({ id: 'd-system', name: 'النظام الرقمي', unit: 'system.qmarkeg.com', color: '#3E7CB1', icon: '⬢', managerId: 'p-system', purpose: 'إدارة نظام كيو مارك الرقمي وطلبات العملاء عليه' });
    }
    if (!s.people.some(function (p) { return p.id === 'p-system'; })) {
      s.people.push({
        id: 'p-system', name: 'مسؤول نظام كيو مارك', title: 'مسؤول نظام كيو مارك', deptId: 'd-system',
        unit: 'system.qmarkeg.com', managerId: 'p-owner', level: 'manager', system: 'qmark',
        isOwner: false, kind: 'display', isDemo: true, availability: 'available',
        responsibilities: 'متابعة نظام system.qmarkeg.com: صلاحيات المستخدمين، الطلبات الجديدة، وحالة التقارير على النظام.',
        deliverables: 'يحوّل كل طلب على النظام لمهمة مسجلة، ويسلّم تحديث حالة الطلب.',
        updatedAt: store.now()
      });
    }
    s.directorLog = s.directorLog || [];
    s.training = s.training || [];
    s.people.forEach(function (p) {
      if (!p.skills && SKILLS[p.id]) p.skills = SKILLS[p.id].map(function (x) { return { name: x[0], level: x[1], required: x[2] }; });
      if (!p.skills) p.skills = [];
    });
    store.save();
  };



export { ensure };

