/* js/data/local.js — مشغّل البيانات المحلي: localStorage على الجهاز.
   نفس الواجهة اللي في firestore.js: available / load / save / clear */
import { store } from '../store.js';

export const local = {
  name: 'local',
  label: 'محلي على الجهاز',
  available: function () { return true; },

  load: function () {
    try {
      var raw = window.localStorage.getItem(store.KEY);
      return { ok: true, state: raw ? JSON.parse(raw) : null };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'تعذر قراءة التخزين المحلي' };
    }
  },

  save: function (state) {
    try {
      window.localStorage.setItem(store.KEY, JSON.stringify(state));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e && e.message) || 'تعذر الحفظ المحلي' };
    }
  },

  clear: function () {
    try { window.localStorage.removeItem(store.KEY); return { ok: true }; }
    catch (e) { return { ok: false, error: (e && e.message) || 'تعذر المسح' }; }
  }
};

