/* js/utils.js — أدوات بيانات عامة (تطبيع عربي، تواريخ، اختيار المسؤول، مطابقة القسم) */
import { store } from './store.js';

  /* ---------- أدوات عربية ---------- */
  function norm(s) {
    return String(s || '')
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\w\u0600-\u06FF\s]/g, ' ')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function has(text, words) {
    var t = norm(text);
    return words.filter(function (w) { return t.indexOf(norm(w)) !== -1; });
  }

  function isoIn(days) {
    var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmt(iso) {
    if (!iso) return '—';
    var p = String(iso).slice(0, 10).split('-');
    var m = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return (+p[2]) + ' ' + m[(+p[1]) - 1];
  }
  function openCount(personId) {
    return store.state.tasks.filter(function (t) { return t.ownerId === personId && t.status !== 'done'; }).length;
  }
  function pickOwner(deptId) {
    var people = store.peopleOf(deptId).filter(function (p) { return !p.isOwner; });
    if (!people.length) people = store.state.people.filter(function (p) { return !p.isOwner; });
    people.sort(function (a, b) { return openCount(a.id) - openCount(b.id); });
    return people[0] || null;
  }
  function deptByKey(keys) {
    var ds = store.state.departments;
    for (var i = 0; i < ds.length; i++) {
      var n = norm(ds[i].name + ' ' + (ds[i].unit || ''));
      for (var j = 0; j < keys.length; j++) if (n.indexOf(norm(keys[j])) !== -1) return ds[i];
    }
    return null;
  }


export { norm, has, isoIn, fmt, openCount, pickOwner, deptByKey };

