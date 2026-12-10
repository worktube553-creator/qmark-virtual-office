/* js/core.js — الأدوات المشتركة: حالة الواجهة + المنسّقات + شرائح الحالة + التوست
   مفيش أي منطق صفحات هنا: الصفحات بتستورد منه وبس. */
import { store } from './store.js';
import { office } from './office3d.js';

export const ui = {
  view: 'office',
  role: 'owner',
  memberId: null,
  actorId: null,
  mode: '3d',
  filterDept: '',
  filterPerson: '',
  filterType: ''
};

  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var STATUS = {
    new: { label: 'جديدة', cls: 'st-new', next: 'doing' },
    doing: { label: 'قيد التنفيذ', cls: 'st-doing', next: 'review' },
    review: { label: 'بانتظار المراجعة', cls: 'st-review', next: 'done' },
    returned: { label: 'مرتجع للتعديل', cls: 'st-late', next: 'doing' },
    done: { label: 'مكتملة', cls: 'st-done', next: null }
  };
  var ORDER = ['new', 'doing', 'review', 'returned', 'done'];
  var AVAIL = { available: 'متاح', busy: 'مشغول', away: 'بعيد' };
  var KIND = { human: 'موظف حقيقي', display: 'شخصية عرض تجريبية', ai: 'مساعد AI' };
  var STAGE = { new: 'جديد', contacted: 'تم التواصل', proposal: 'عرض سعر', negotiation: 'تفاوض', won: 'فاز', lost: 'خسر' };
  var GOAL = { delivery: 'متابعة التسليم', team: 'تنظيم الفريق', sales: 'إدارة المبيعات' };

  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function parseISO(iso) {
    if (!iso) return null;
    var p = String(iso).slice(0, 10).split('-');
    if (p.length !== 3) return null;
    return new Date(+p[0], +p[1] - 1, +p[2]);
  }
  function fmtDate(iso) {
    var d = parseISO(iso);
    if (!d) return '—';
    return d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function fmtDateFull(iso) {
    var d = parseISO(iso);
    if (!d) return '—';
    return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function daysBetween(iso) {
    var d = parseISO(iso);
    if (!d) return null;
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 86400000);
  }
  function dueLabel(iso, status) {
    if (!iso) return { text: 'بدون موعد', tone: '' };
    var diff = daysBetween(iso);
    if (status === 'done') return { text: fmtDate(iso), tone: '' };
    if (diff < 0) return { text: 'متأخر ' + Math.abs(diff) + ' يوم', tone: 'late' };
    if (diff === 0) return { text: 'اليوم', tone: 'today' };
    if (diff === 1) return { text: 'بكرة', tone: 'soon' };
    return { text: 'بعد ' + diff + ' يوم', tone: 'soon' };
  }
  function timeAgo(isoStamp) {
    if (!isoStamp) return '—';
    var d = new Date(isoStamp);
    if (isNaN(d)) return '—';
    var mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return 'من ' + mins + ' دقيقة';
    var hrs = Math.round(mins / 60);
    if (hrs < 24) return 'من ' + hrs + ' ساعة';
    return 'من ' + Math.round(hrs / 24) + ' يوم';
  }
  function initials(name) {
    var parts = String(name || '؟').trim().split(/\s+/);
    return parts.length > 1 ? (parts[0][0] + parts[1][0]) : parts[0].slice(0, 2);
  }
  function deptOf(p) { return store.dept(p && p.deptId) || { name: '—', color: '#5b6b67' }; }
  function personName(id) { var p = store.person(id); return p ? p.name : 'غير مُسند'; }

  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function taskChip(t) {
    var d = dueLabel(t.due, t.status);
    var cls = d.tone === 'late' ? 'st-late' : (d.tone === 'today' ? 'st-doing' : '');
    return '<span class="chip ' + cls + '">' + esc(d.text) + '</span>';
  }
  function statusChip(s) {
    var m = STATUS[s] || STATUS.new;
    return '<span class="chip ' + m.cls + '">' + m.label + '</span>';
  }
  function demoChip(p) { return p.isDemo ? '<span class="chip demo">بيانات تجريبية</span>' : ''; }
  function ownerChip(p) { return p.isOwner ? '<span class="chip owner">المالك</span>' : ''; }

export {
  store, office, $, esc, MONTHS, DAYS, STATUS, ORDER, AVAIL, KIND, STAGE, GOAL,
  parseISO, fmtDate, fmtDateFull, daysBetween, dueLabel, timeAgo, initials, deptOf, personName,
  toast, taskChip, statusChip, demoChip, ownerChip
};

