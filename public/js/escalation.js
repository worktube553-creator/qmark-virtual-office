/* js/escalation.js — قواعد التصعيد: الحدود بالساعات وحساب المستوى + قسم الإعدادات */
import { store } from './store.js';
import { appState as v2 } from './state.js';
import { esc } from './core.js';

  /* ---------- التصعيد ---------- */
  function escRules() {
    return store.state.settings.escalation || { ops: 48, admin: 72, marketing: 120, ownerDecision: 24 };
  }
  function hoursLate(task) {
    if (!task.due || task.status === 'done') return 0;
    var d = new Date(task.due + 'T18:00:00');
    return Math.max(0, Math.round((Date.now() - d.getTime()) / 3600000));
  }
  function escalation(task) {
    var r = escRules();
    var limit = task.type === 'admin' ? r.admin : task.type === 'marketing' ? r.marketing : r.ops;
    var late = hoursLate(task);
    if (late <= 0) return { level: 0, label: '', late: 0 };
    if (late >= limit * 2) return { level: 2, label: 'مستني قرار المالك (' + late + ' ساعة تأخير)', late: late };
    if (late >= limit) return { level: 1, label: 'مصعّد لمدير القسم (' + late + ' ساعة)', late: late };
    return { level: 0, label: 'متأخر ' + late + ' ساعة', late: late };
  }


  /* ---------- إعدادات التصعيد ---------- */
  const escalationSettingsSection = v2.settingsSection = function () {
    var r = escRules();
    return '<div class="card"><h3>قواعد التصعيد (بالساعات)</h3>' +
      '<form data-form="escalation"><div class="field-row">' +
      '<div class="field"><label>مهمة تشغيلية</label><input type="number" name="ops" min="1" value="' + r.ops + '"></div>' +
      '<div class="field"><label>مهمة إدارية</label><input type="number" name="admin" min="1" value="' + r.admin + '"></div>' +
      '</div><div class="field-row">' +
      '<div class="field"><label>مهمة تسويقية</label><input type="number" name="marketing" min="1" value="' + r.marketing + '"></div>' +
      '<div class="field"><label>قرار المالك</label><input type="number" name="ownerDecision" min="1" value="' + r.ownerDecision + '"></div>' +
      '</div><div class="help">بعد المهلة: تصعيد لمدير القسم. بعد ضعف المهلة: يظهر في «مستني قرار المالك».</div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">حفظ القواعد</button></div></form></div>';
  };



export { escRules, hoursLate, escalation, escalationSettingsSection };

