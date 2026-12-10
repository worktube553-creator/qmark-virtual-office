/* js/training.js — التدريب: مصفوفة المهارات، الفجوات، خطة الجلسات، إتمام الجلسة */
import { store } from './store.js';
import { norm } from './utils.js';
import { esc } from './core.js';
import { appState as v2 } from './state.js';

  /* ---------- التدريب ---------- */
  var CRITICAL = { 'haccp': 5, 'iso 22000': 4, 'nfsa': 4, 'كتابة تقارير': 3, 'sop': 3, 'بيع استشاري': 3, 'تعامل عملاء': 2 };
  function weight(skill) {
    var k = Object.keys(CRITICAL);
    for (var i = 0; i < k.length; i++) if (norm(skill).indexOf(norm(k[i])) !== -1) return CRITICAL[k[i]];
    return 2;
  }
  const renderTraining = v2.renderTraining = function () {
    var el = document.querySelector('#panelTraining');
    var people = store.state.people.filter(function (p) { return !p.isOwner; });
    var pid = v2.trainingPerson || (people[0] && people[0].id);
    var person = store.person(pid);
    var html = '<div class="wrap"><div class="panel-head"><h2>التدريب</h2>' +
      '<span class="sub">مصفوفة مهارات، فجوات محسوبة، وخطة مرتبة بالأولوية</span></div>';
    html += '<div class="card"><div class="inline-actions">' + people.map(function (p) {
      return '<button type="button" class="chip-btn' + (p.id === pid ? ' is-on' : '') + '" data-action="tr-person" data-id="' + p.id + '">' + esc(p.name) + '</button>';
    }).join('') + '</div></div>';

    if (person) {
      var skills = person.skills || [];
      html += '<div class="card"><h3>مصفوفة مهارات ' + esc(person.name) + '</h3>' +
        '<table class="plain"><thead><tr><th>المهارة</th><th>المستوى</th><th>المطلوب</th><th>الفجوة</th><th>الأولوية</th></tr></thead><tbody>' +
        skills.map(function (s) {
          var gap = Math.max(0, s.required - s.level);
          return '<tr><td>' + esc(s.name) + '</td><td>' + s.level + '/5</td><td>' + s.required + '/5</td>' +
            '<td>' + (gap ? '<span class="chip st-late">' + gap + '</span>' : '<span class="chip st-done">مكتمل</span>') + '</td>' +
            '<td>' + (gap ? (weight(s.name) * gap >= 8 ? 'عالية' : weight(s.name) * gap >= 4 ? 'متوسطة' : 'منخفضة') : '—') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        '<div class="form-actions"><button type="button" class="btn btn-primary" data-action="tr-plan" data-id="' + person.id + '">ابنِ خطة تدريب</button></div></div>';

      var plan = (store.state.training || []).filter(function (t) { return t.personId === person.id; });
      if (plan.length) {
        html += '<div class="card"><h3>خطة التدريب (' + plan.filter(function (t) { return !t.done; }).length + ' جلسة متبقية)</h3>' +
          '<table class="plain"><thead><tr><th>#</th><th>المهارة</th><th>السبب</th><th>الجلسة</th><th>المدة</th><th>المدرب</th><th>معيار الإتقان</th><th></th></tr></thead><tbody>' +
          plan.map(function (t, i) {
            return '<tr><td>' + (i + 1) + '</td><td>' + esc(t.skill) + '</td><td>' + esc(t.why) + '</td><td>' + esc(t.session) + '</td>' +
              '<td>' + t.hours + ' ساعة</td><td>' + esc(t.trainer) + '</td><td>' + esc(t.mastery) + '</td>' +
              '<td>' + (t.done ? '<span class="chip st-done">اتعملت</span>' : '<button type="button" class="btn btn-sm" data-action="tr-done" data-id="' + t.id + '">تم</button>') + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
    }
    html += '</div>';
    el.innerHTML = html;
  };


  /* ---------- التهيئة ---------- */
  var SKILLS = {
    'p-qa': [['HACCP', 2, 4], ['ISO 22000', 1, 4], ['كتابة تقارير', 3, 4], ['NFSA', 2, 3]],
    'p-ops': [['HACCP', 4, 4], ['ISO 22000', 3, 4], ['إدارة مشاريع', 3, 4], ['SOP', 3, 4]],
    'p-sales': [['بيع استشاري', 2, 4], ['تسويق رقمي', 1, 3], ['عروض أسعار', 3, 3]],
    'p-service': [['تعامل عملاء', 3, 3], ['أنظمة الحجز', 1, 3]],
    'p-hr': [['توصيف وظيفي', 2, 3], ['مقابلات', 2, 3]],
    'p-admin': [['كتابة تقارير', 3, 3], ['أرشفة', 2, 3]]
  };


export { renderTraining, weight, SKILLS };

