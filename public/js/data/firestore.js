/* js/data/firestore.js — مشغّل البيانات السحابي: Firestore عن طريق js/fb.js.
   نفس واجهة local.js بالظبط، فالتبديل بينهم من الإعدادات ومش بيلمس باقي الكود.
   السحابة مزامنة فوق المحلي: المحلي بيفضل شغال لو الشبكة وقعت. */
export const firestore = {
  name: 'cloud',
  label: 'فايربيز (Firestore)',

  available: function () {
    var fb = window.QM && window.QM.fb;
    return !!(fb && typeof fb.configured === 'function' && fb.configured());
  },

  ready: function () {
    var fb = window.QM && window.QM.fb;
    return !!(fb && fb.ready);
  },

  load: function () { return firestore.pull(); },

  save: function (state) {
    var fb = window.QM && window.QM.fb;
    if (!fb || !fb.ready) return { ok: false, error: 'مش متصل بالسحابة — البيانات اتحفظت محليًا بس' };
    fb.schedulePush();
    return { ok: true, queued: true };
  },

  pull: function () {
    var fb = window.QM && window.QM.fb;
    if (!firestore.available()) return Promise.resolve({ ok: false, error: 'فايربيز مش متظبط في js/firebase-config.js' });
    if (!fb.ready) return Promise.resolve({ ok: false, error: 'مش متصل بالسحابة — سجّل الدخول الأول' });
    return fb.pull().then(function (state) {
      if (!state) return { ok: false, error: 'مفيش بيانات على السحابة بعد' };
      fb.applyState(state);
      return { ok: true };
    }).catch(function (e) {
      return { ok: false, error: (e && e.message) || 'فشل السحب من السحابة' };
    });
  },

  clear: function () { return { ok: false, error: 'مسح بيانات السحابة من المتصفح ممنوع — بيتعمل من السيرفر' }; }
};

