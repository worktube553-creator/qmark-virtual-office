/* نقطة التشغيل */
(function (global) {
  'use strict';
  function start() {
    if (!global.QM || !global.QM.ui) return;
    global.QM.ui.boot();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window);