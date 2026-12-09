/* إعدادات Firebase / Firestore — مرتبط بمشروع qmark-virtual-office-app */
(function (global) {
  'use strict';
  var QM = global.QM = global.QM || {};

  QM.firebaseConfig = {
    projectId: 'qmark-virtual-office-app',
    appId: '1:298478679086:web:12b24548cd23e73707dbbf',
    storageBucket: 'qmark-virtual-office-app.firebasestorage.app',
    apiKey: 'AIzaSyBEN-w8s9eKEVubCr622R1iFT__VPt8Nuo',
    authDomain: 'qmark-virtual-office-app.firebaseapp.com',
    messagingSenderId: '298478679086'
  };
  QM.firestorePath = { collection: 'offices', doc: 'qmark-main' };
})(window);
