/* js/pages/settings.js — شاشة الإعدادات: الشركة، الأقسام، الفريق، الصلاحيات، التكاملات، البيانات
   (أقسام التصعيد ومفاتيح الذكاء الاصطناعي بتتضاف من وحداتها) */
import * as core from '../core.js';
const { store, ui, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName, toast, taskChip, statusChip, demoChip, ownerChip } = core;
import { canEdit } from '../auth.js';
import { openPersonForm, openDeptForm, openPerson } from '../ui/drawers.js';

  /* ================= الإعدادات ================= */
  function renderSettings() {
    var s = store.state, c = s.company;
    var owner = ui.role !== 'owner';
    if (owner) {
      $('#panelSettings').innerHTML = '<div class="wrap"><div class="card"><h3>الإعدادات للمالك فقط</h3><p class="sub">انت شغال بوضع ' + (ui.role === 'manager' ? 'مدير' : 'عضو') + '. رجّع وضع المالك من الزرار فوق.</p></div></div>';
      return;
    }
    var html = '<div class="wrap"><div class="panel-head"><h2>الإعدادات</h2>' +
      '<span class="sub">كل القيم دي قابلة للتعديل وبتتحفظ على الجهاز</span></div>';

    /* --- الشركة --- */
    html += '<div class="card"><h3>بيانات الشركة</h3><form data-form="company">' +
      '<div class="field-row">' +
      '<div class="field"><label>اسم الشركة</label><input type="text" name="name" value="' + esc(c.name) + '" required></div>' +
      '<div class="field"><label>الاسم بالإنجليزي / حرف اللوجو</label><input type="text" name="nameEn" value="' + esc(c.nameEn || '') + '"></div>' +
      '</div>' +
      '<div class="field"><label>المجال والخدمات</label><input type="text" name="sector" value="' + esc(c.sector) + '"></div>' +
      '<div class="field"><label>الخدمات (كل خدمة في سطر)</label><textarea name="services">' + esc((c.services || []).join('\n')) + '</textarea></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>نوع المستخدمين</label><select name="usersType">' +
      ['solo:أنا وحدي', 'team:فريق', 'team_clients:فريق وعملاء'].map(function (o) {
        var v = o.split(':');
        return '<option value="' + v[0] + '"' + (c.usersType === v[0] ? ' selected' : '') + '>' + v[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="field"><label>اللغة</label><input type="text" value="عربي (RTL)" disabled></div>' +
      '</div>' +
      '<div class="field"><label>أهداف المقر (اختار اللي ينطبق)</label>' +
      Object.keys(GOAL).map(function (g) {
        return '<label class="check"><input type="checkbox" name="goal_' + g + '"' + ((c.goals || []).indexOf(g) !== -1 ? ' checked' : '') + '> ' + GOAL[g] + '</label>';
      }).join('') +
      '<div class="help">هدف «إدارة المبيعات» بيشغّل شاشة العملاء المحتملين.</div></div>' +
      '<div class="field-row">' +
      '<div class="field"><label>اللون الأساسي</label><input type="color" name="primary" value="' + esc((c.brand && c.brand.primary) || '#14524B') + '"></div>' +
      '<div class="field"><label>لون التمييز</label><input type="color" name="accent" value="' + esc((c.brand && c.brand.accent) || '#B88A2E') + '"></div>' +
      '</div>' +
      '<div class="form-actions"><button type="submit" class="btn btn-primary">حفظ بيانات الشركة</button></div>' +
      '</form>' +
      '<div class="section-title">الشعار</div>' +
      '<div class="inline-actions">' +
      '<label class="btn" style="display:inline-flex;align-items:center;gap:6px">ارفع شعار (PNG/JPG)<input type="file" accept="image/*" data-change="logo" hidden></label>' +
      ((c.brand && c.brand.logo) ? '<button type="button" class="btn btn-danger" data-action="clear-logo">امسح الشعار</button>' : '<span class="sub">مفيش شعار مرفوع — بنستخدم حرف Q</span>') +
      '</div></div>';

    /* --- الأقسام --- */
    html += '<div class="card"><div class="panel-head" style="margin-bottom:8px"><h3>الأقسام والوحدات</h3><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="new-dept">+ قسم</button></div>';
    s.departments.forEach(function (d) {
      var mgr = store.person(d.managerId);
      html += '<div class="row">' +
        '<span class="map-dot" style="background:' + esc(d.color) + ';width:12px;height:12px"></span>' +
        '<span class="grow"><strong>' + esc(d.name) + '</strong><span>' + esc(d.unit || 'بدون وحدة') + ' · المدير: ' + esc(mgr ? mgr.name : 'غير محدد') + ' · ' + store.peopleOf(d.id).length + ' عضو</span></span>' +
        '<button type="button" class="btn btn-sm" data-action="edit-dept" data-id="' + d.id + '">تعديل</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-action="delete-dept" data-id="' + d.id + '">حذف</button>' +
        '</div>';
    });
    html += '</div>';

    /* --- الفريق --- */
    html += '<div class="card"><div class="panel-head" style="margin-bottom:8px"><h3>الفريق</h3><span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="new-person">+ عضو</button></div>';
    s.people.forEach(function (p) {
      var d = store.dept(p.deptId), mgr = store.person(p.managerId);
      html += '<div class="row">' +
        '<span class="avatar-xs" style="background:' + esc(d ? d.color : '#5b6b67') + '">' + esc(initials(p.name)) + '</span>' +
        '<span class="grow"><strong>' + esc(p.name) + '</strong><span>' + esc(p.title || '—') + ' · ' + esc(d ? d.name : '—') + ' · مديره: ' + esc(mgr ? mgr.name : '—') + '</span></span>' +
        ownerChip(p) + demoChip(p) +
        '<button type="button" class="btn btn-sm" data-action="edit-person" data-id="' + p.id + '">تعديل</button>' +
        '<button type="button" class="btn btn-sm btn-danger" data-action="delete-person" data-id="' + p.id + '">حذف</button>' +
        '</div>';
    });
    html += '</div>';

    /* --- الصلاحيات --- */
    html += '<div class="card"><h3>الصلاحيات</h3>' +
      '<p class="sub">المالك يشوف كل حاجة ويعدّل الإعدادات. المدير يشوف قسمه وفريقه. العضو يشوف شغله هو بس.</p>' +
      '<div class="field"><label>معاينة التطبيق كـ</label><select data-change="role">' +
      '<option value="owner"' + (ui.role === 'owner' ? ' selected' : '') + '>المالك (كل الصلاحيات)</option>' +
      s.people.filter(function (p) { return p.level === 'manager'; }).map(function (p) {
        return '<option value="manager:' + p.id + '"' + (ui.role === 'manager' && ui.actorId === p.id ? ' selected' : '') + '>مدير — ' + esc(p.name) + '</option>';
      }).join('') +
      s.people.filter(function (p) { return p.level !== 'owner' && p.level !== 'manager'; }).map(function (p) {
        return '<option value="member:' + p.id + '"' + (ui.role === 'member' && ui.actorId === p.id ? ' selected' : '') + '>عضو — ' + esc(p.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="row disabled-row"><span class="grow"><strong>بوابة العميل</strong><span>العميل يشوف مشروعه ومخرجاته فقط</span></span>' +
      '<span class="chip">' + (s.settings.clientPortal ? 'مفعّلة' : 'معطّلة') + '</span>' +
      '<button type="button" class="btn btn-sm" data-action="toggle-portal">' + (s.settings.clientPortal ? 'إيقاف' : 'تفعيل') + '</button></div>' +
      '<div class="help">بوابة العميل محتاجة تسجيل دخول وربط خارجي، فالتفعيل هنا بيسجل الاختيار بس — مفيش حساب عميل بيتعمل تلقائيًا.</div>' +
      '</div>';

    /* --- التكاملات --- */
    html += '<div class="card"><h3>التكاملات</h3><p class="sub">كل التكاملات دي مش متصلة، ومفيش أي إرسال أو تغيير خارجي بيحصل من التطبيق.</p>' +
      ['تقويم جوجل — مواعيد التفتيش والتدريب', 'جوجل درايف — أرشيف التقارير', 'نظام كيو مارك الرقمي — سحب تقارير الجودة', 'واتساب — تنبيهات العملاء'].map(function (t) {
        return '<div class="row disabled-row"><span class="grow"><strong>' + esc(t) + '</strong></span><span class="chip">غير متصل</span>' +
          '<button type="button" class="btn btn-sm" disabled>ربط</button></div>';
      }).join('') + '</div>';

    /* --- مصدر البيانات --- */
    var dm = (s.settings.dataMode === 'cloud') ? 'cloud' : 'local';
    html += '<div class="card"><h3>مصدر البيانات</h3>' +
      '<p class="sub">البيانات بتتحفظ على الجهاز دايمًا كنسخة أساسية. لو اخترت فايربيز بتتزامن مع Firestore كمان، والجهاز بيفضل شغال لو النت وقع.</p>' +
      '<div class="field"><label>التخزين</label><select data-change="data-mode">' +
      '<option value="local"' + (dm === 'local' ? ' selected' : '') + '>محلي على الجهاز</option>' +
      '<option value="cloud"' + (dm === 'cloud' ? ' selected' : '') + '>فايربيز (Firestore)</option>' +
      '</select></div>' +
      '<div class="help">' + ((window.QM.data && QM.data.available('cloud')) ? 'فايربيز متظبط في js/firebase-config.js.' : 'فايربيز لسه مش متظبط — ظبط js/firebase-config.js وارفع firestore.rules قبل ما تختاره.') + '</div></div>';

    /* --- البيانات --- */
    html += '<div class="card"><h3>البيانات</h3><p class="sub">البيانات محفوظة في المتصفح على الجهاز ده. ' +
      (store.persistOk ? 'الحفظ شغال.' : 'الحفظ مش شغال: ' + esc(store.persistError)) + '</p>' +
      '<div class="inline-actions">' +
      '<button type="button" class="btn" data-action="export-json">تصدير نسخة (JSON)</button>' +
      '<label class="btn" style="display:inline-flex;align-items:center;gap:6px">استيراد نسخة<input type="file" accept="application/json,.json" data-change="import" hidden></label>' +
      '<button type="button" class="btn btn-danger" data-action="reset-demo">إرجاع البيانات التجريبية</button>' +
      '</div></div>';

    if (window.QM.v2) html += QM.v2.settingsSection();
    if (window.QM.ai) html += QM.ai.settingsSection();
    html += '</div>';
    $('#panelSettings').innerHTML = html;
  }

export { renderSettings };

