/* إعدادات فايربيز
   من Firebase Console: Project settings → Your apps → Web app → SDK setup and configuration.
   حط القيم تحت وخلّي enabled: true.
   لو enabled:false أو القيم فاضية، التطبيق بيفضل شغال محلي (localStorage) زي النسخة القديمة بالظبط. */
window.QMARK_FIREBASE = {
  enabled: false,
  apiKey: '',
  authDomain: 'REPLACE_PROJECT_ID.firebaseapp.com',
  projectId: 'REPLACE_PROJECT_ID',
  storageBucket: 'REPLACE_PROJECT_ID.appspot.com',
  messagingSenderId: '',
  appId: '',
  functionsRegion: 'europe-west1',
  orgId: 'qmark'
};

export const firebaseConfig = window.QMARK_FIREBASE;

