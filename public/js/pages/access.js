/* js/pages/access.js — صفحة «الوصول» (نسخة الرابط بس)
   في النسخة دي الصفحة بتعرض رابط نظام كيو مارك وبس. مفيش أي يوزر أو باسورد بيتخزن،
   ومفيش أي دالة سيرفر بترجّع بيانات دخول للمتصفح: كشف بيانات الوصول وكتابتها متوقفين في
   Cloud Functions (بيرجعوا خطأ «متوقف» من غير ما يلمسوا Firestore).
   لو رجعنا نشغّلها بعدين، ده تغيير على السيرفر بمراجعة، مش حاجة تتفتح من المتصفح. */
import * as core from '../core.js';
const { store, ui, esc, toast } = core;

const SYSTEM_PERSON_ID = 'p-system';

function isOwner() { return ui.role === 'owner'; }
function linkOf() {
  var s = store.state.settings || {};
  return (s.systemAccess && s.systemAccess.link) || '';
}
function personOfSystem() { return store.person(SYSTEM_PERSON_ID); }

function fmtWhen(ms) {
  if (!ms) return '—';
  var d = new Date(ms);
  if (isNaN(d.getTime())) return '—';
  var p = function (n) { return String(n).padStart(2, '0'); };
  return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' — ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

function renderAccess() {
  var el = document.getElementById('panelAccess');
  if (!el) return;
  var p = personOfSystem();
  var s = store.state.settings || {};
  var updated = s.systemAccess && s.systemAccess.updatedAt;

  var html = '<div class="wrap"><div class="panel-head"><h2>الوصول لنظام كيو مارك</h2>' +
    '<span class="sub">رابط النظام في مكان واحد. بيانات الدخول مش هنا.</span></div>';

  html += '<div class="card"><h3>رابط النظام</h3>' +
    '<p class="sub">الرابط مش سر، فبيتخزن عادي مع إعدادات الشركة. اللي بيشوفه: الفريق كله.</p>' +
    '<div class="field"><label>الرابط</label><input type="text" id="accessLink" value="' + esc(linkOf()) + '" placeholder="https://system.qmarkeg.com" ' + (isOwner() ? '' : 'disabled') + '></div>' +
    (isOwner() ? '<div class="form-actions"><button type="button" class="btn btn-primary btn-sm" id="accessLinkSave">حفظ الرابط</button></div>' : '') +
    (linkOf() ? '<div class="inline-actions"><a class="btn btn-sm" href="' + esc(linkOf()) + '" target="_blank" rel="noopener">افتح النظام</a></div>' : '') +
    (updated ? '<div class="help">آخر تحديث للرابط: ' + esc(fmtWhen(new Date(updated).getTime())) + '</div>' : '') +
    '</div>';

  html += '<div class="card"><h3>بيانات الدخول</h3>' +
    '<div class="ai-warn">متوقفة في النسخة دي. مفيش اسم مستخدم ولا كلمة مرور بيتخزنوا في التطبيق، ' +
    'ولا بيتبعتوا للمتصفح، ولا في أي ملف أو نسخة محلية. الصفحة بتعرض الرابط بس.</div>' +
    '<div class="help">مسؤول النظام: ' + esc(p ? p.name : 'مسؤول نظام كيو مارك') + '. ' +
    'لو احتجت بيانات الدخول جوه التطبيق بعدين، ده تغيير على السيرفر بيتعمله مرة واحدة بمراجعة — مش حاجة تتفعّل من المتصفح.</div>' +
    '</div>';

  html += '<div class="card"><h3>مين يقدر يشوف إيه</h3>' +
    '<div class="row"><span class="grow"><strong>الرابط</strong><span>الفريق كله (مش سر)</span></span><span class="chip">مفتوح للفريق</span></div>' +
    '<div class="row"><span class="grow"><strong>اسم المستخدم وكلمة المرور</strong><span>مش موجودين في التطبيق خالص في النسخة دي</span></span><span class="chip">متوقف</span></div>' +
    '<div class="help">مفيش أي بيانات دخول في الملفات ولا في النسخة المحلية ولا في أي رسالة.</div>' +
    '</div></div>';

  el.innerHTML = html;

  var save = document.getElementById('accessLinkSave');
  if (save) save.addEventListener('click', function () {
    var v = (document.getElementById('accessLink') || {}).value || '';
    v = v.trim();
    if (v && !/^https?:\/\//i.test(v)) { toast('الرابط لازم يبدأ بـ http:// أو https://'); return; }
    var cur = (store.state.settings.systemAccess || {});
    store.updateSettings({ systemAccess: Object.assign({}, cur, { link: v, updatedAt: store.now() }) });
    toast('الرابط اتحفظ');
    renderAccess();
  });
}

export { renderAccess };

