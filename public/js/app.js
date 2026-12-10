/* js/app.js — نقطة التشغيل: بتربط الوحدات ببعض وتبني واجهة QM.ui للتوافق، وبتبدأ فايربيز لو متظبط.
   الترتيب هنا هو خريطة التحميل: البيانات → المكتب → الذكاء الاصطناعي → وحدات v2 → الشاشات → الأحداث. */
import './firebase-config.js';
import './seed.js';
import { store } from './store.js';
import './office3d.js';
import { ai } from './keys.js';
import './v2.js';
import { fb } from './fb.js';
import './data/index.js';

import {
  ui, esc, fmtDate, fmtDateFull, dueLabel, timeAgo, initials, toast,
  STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, deptOf, personName, statusChip, taskChip, demoChip, ownerChip
} from './core.js';
import { visibleTasks } from './auth.js';
import { boot, showView, renderView, renderHeader, renderMap, refresh } from './router.js';
import {
  openPerson, openDept, openTask, openTaskForm, openPersonForm, closeDrawer, refreshDrawer, openDrawer
} from './ui/drawers.js';
import './ui/events.js';

/* واجهة QM.ui: نفس الكائن اللي بيستخدمه keys.js ووحدات v2 (توست، تنقل، بطاقات) */
const QM = window.QM;
QM.ui = ui;
Object.assign(ui, {
  helpers: {
    esc, fmtDate, fmtDateFull, dueLabel, timeAgo, initials, toast,
    STATUS, ORDER, AVAIL, KIND, STAGE, GOAL, deptOf, personName,
    statusChip, taskChip, demoChip, ownerChip
  },
  showView, renderView, renderHeader, renderMap, refresh,
  openPerson, openDept, openTask, openTaskForm, openPersonForm,
  closeDrawer, refreshDrawer, openDrawer, visibleTasks
});

function start() {
  boot();
  if (fb && typeof fb.start === 'function') {
    fb.start().catch(function (e) { console.warn('firebase start:', (e && e.message) || e); });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();

export { store, ui, ai, fb };

