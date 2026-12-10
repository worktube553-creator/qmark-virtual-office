/* js/data/index.js — طبقة البيانات: بتختار المشغّل (محلي أو فايربيز) وتوصلها بالـstore.
   الاختيار محفوظ في store.state.settings.dataMode وبيتغير من الإعدادات.
   القراءة الأولى دايمًا من المحلي عشان التطبيق يفتح فورًا، والسحابة بتتزامن بعد كده. */
import { store } from '../store.js';
import { local } from './local.js';
import { firestore } from './firestore.js';

const drivers = { local: local, cloud: firestore };

export const data = {
  drivers: drivers,

  mode: function () {
    var s = store.state && store.state.settings;
    return (s && s.dataMode === 'cloud') ? 'cloud' : 'local';
  },

  driver: function () { return drivers[data.mode()] || local; },

  available: function (mode) {
    var d = drivers[mode];
    return !!(d && d.available());
  },

  /* بيتنادي من store.save بعد الحفظ المحلي */
  afterSave: function (state) {
    var d = data.driver();
    if (d && d !== local) d.save(state);
  },

  setMode: function (mode) {
    if (!drivers[mode]) return Promise.resolve({ ok: false, error: 'وضع تخزين غير معروف' });
    if (mode === 'cloud' && !firestore.available()) {
      return Promise.resolve({ ok: false, error: 'فايربيز مش متظبط — ظبط js/firebase-config.js الأول' });
    }
    store.state.settings.dataMode = mode;
    store.save();
    if (mode === 'cloud') return firestore.pull();
    return Promise.resolve({ ok: true });
  },

  pull: function () { return firestore.pull(); },
  push: function () { return firestore.save(store.state); }
};

window.QM = window.QM || {};
window.QM.data = data;
export default data;

