# كيو مارك — خطوات النشر على فايربيز (بالعربي)

المشروع ده نسخة **جاهزة لفايربيز**. النسخة المحلية القديمة لسه شغالة زي ما هي: لو الإعدادات تحت مش متظبطة،
التطبيق بيفتح ويشتغل على المتصفح بس (localStorage) من غير أي حساب. اللي بتحتاجه النهارده **حساب فايربيز**.

---

## أسرع طريق: انشر النسخة الحالية دلوقتي
- `firebase deploy` من جذر المشروع بينشر **الاستضافة (مجلد `public/`) + قواعد Firestore** بس.
- بلوك `functions` وبلوك `storage` متشالين من `firebase.json` عن قصد، عشان النشر ينجح على الخطة الحالية:
  Cloud Functions محتاجة خطة Blaze، وStorage لازم يتفعّل من الكونسول الأول. ملفاتهم (`functions/` و`storage.rules`) موجودة في الريبو زي ما هي.
- لما تفعّل Blaze وتفعّل Storage، رجّع البلوكين في `firebase.json`:
  `"functions": { "source": "functions", "runtime": "nodejs20" }` و`"storage": { "rules": "storage.rules" }`
  وبعدها `cd functions && npm install` ثم `firebase deploy`.
- التطبيق دلوقتي بيشتغل محلي (localStorage) لأن `public/js/firebase-config.js` فيه `enabled: false`.
- مكتبة Three.js موجودة في `public/vendor/three.min.js` (نفس النسخة اللي النسخة القديمة شغالة بيها).

---

## 0) قبل ما تبدأ
- Node.js نسخة 20 أو أحدث.
- حساب Google.
- **خطة Blaze** (الدفع حسب الاستخدام) على مشروع فايربيز: Cloud Functions مش بتشتغل على الخطة المجانية.
  الاستخدام العادي لمكتب صغير بيفضل في حدود المجاني أو قريب منه، بس لازم تفعّل Blaze الأول.
- الأدوات: `npm install -g firebase-tools`

---

## 1) إنشاء المشروع في الكونسول
1. افتح <https://console.firebase.google.com> → **Add project** → اسم المشروع (مثال `qmark-office`).
2. من القائمة الشمال:
   - **Build → Authentication** → *Get started* → **Sign-in method** → فعّل **Email/Password**.
   - **Build → Firestore Database** → *Create database* → اختار **Production mode** → أقرب منطقة (مثلاً `europe-west1`).
   - **Build → Hosting** → *Get started* (مش لازم تعمل deploy دلوقتي).
3. **Project settings (⚙️) → General → Your apps** → أيقونة الويب `</>` → سجّل تطبيق → هتلاقي `firebaseConfig`.

---

## 2) حط إعدادات التطبيق
افتح `public/js/firebase-config.js` واملا القيم:

```js
window.QMARK_FIREBASE = {
  enabled: true,                                  // أهم سطر
  apiKey: 'AIza...',
  authDomain: 'qmark-office.firebaseapp.com',
  projectId: 'qmark-office',
  storageBucket: 'qmark-office.appspot.com',
  messagingSenderId: '1234567890',
  appId: '1:1234567890:web:abcdef',
  functionsRegion: 'europe-west1',
  orgId: 'qmark'
};
```

> `apiKey` هنا **مش سر**: ده مفتاح الويب العادي، والصلاحيات كلها متحكم فيها بـ `firestore.rules` والأدوار.

---

## 3) اربط المشروع بالأدوات
```bash
cd qmark-firebase
firebase login
firebase use --add          # اختار مشروعك، وسمّيه default (أو عدّل .firebaserc يدوي)
```

---

## 4) تثبيت الدوال
```bash
cd functions
npm install
cd ..
```

---

## 5) مفتاح تشفير مفاتيح المزوّدين
```bash
openssl rand -base64 32            # انسخ الناتج
firebase functions:secrets:set AI_KEY_MASTER
firebase functions:secrets:access AI_KEY_MASTER   # للتأكد
```
المفاتيح اللي بتضيفها من التطبيق بتتشفّر بـ AES-256-GCM بالمفتاح ده، وتتخزن في `key_secrets`
(ممنوع قراءتها من المتصفح نهائيًا). الميتاداتا بس (آخر 4 حروف، عدد الطلبات، آخر خطأ) في `key_pool`.

---

## 6) النشر
```bash
firebase deploy
```
ده بينشر: `firestore.rules` + `firestore.indexes.json` + `storage.rules` + الدوال + الاستضافة (`public/`).
- أول مرة، الفهارس ممكن تاخد دقايق لحد ما تخلص.
- الدوال بتتنشر في `europe-west1` (أقرب لمصر). لو غيّرت المنطقة، غيّرها في `firebase.json` و`firebase-config.js`.

---

## 7) أول حساب مالك
**الطريقة الأسهل:** افتح الموقع بعد النشر → شاشة الدخول → **«أول مرة؟ أنشئ حساب المالك»** →
اكتب البريد وكلمة السر → الحساب بيتعمل وبياخد دور `owner` على مؤسسة `qmark` → سجّل دخول تاني.

**طريقة بديلة (سكربت):**
1. Project settings → **Service accounts** → *Generate new private key* → نزّل ملف الـJSON.
2. ```bash
   GOOGLE_APPLICATION_CREDENTIALS=/path/serviceAccount.json \
   OWNER_EMAIL=you@example.com OWNER_PASSWORD='كلمة سر قوية' \
   node scripts/seed.js --org qmark
   ```
   الأمر ده بيعمل الحساب + يحط له `owner` + يرفع البيانات التجريبية.

---

## 8) إضافة الفريق والأدوار
1. Authentication → **Users → Add user** (بريد + كلمة سر لكل عضو).
2. بعد كده حدّد دوره:
   ```bash
   GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/set-role.js \
     --email ahmed@example.com --role manager --dept d-field --org qmark
   ```
   - `owner`: كل حاجة + إعدادات + مفاتيح.
   - `manager`: قسمه وفريقه، يقترح جزاءات، يوافق على مهام.
   - `member`: مهامه هو بس (قواعد Firestore هي اللي بتمنع غير كده).
3. العضو يعمل خروج ودخول عشان الصلاحيات تتفعّل.

> فيه كمان دالة `setUserRole` على السيرفر (للمالك) لو هتظبط الأدوار من داخل التطبيق بعدين.

---

## 9) ترحيل بياناتك القديمة (اختياري)
النسخة المحلية فيها زرار **الإعدادات → «تصدير نسخة (JSON)»**. بعد ما تنزّل الملف:
```bash
GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/migrate-localstorage.js \
  --file ~/Downloads/qmark-backup.json --org qmark --dry-run     # شوف الأرقام الأول
GOOGLE_APPLICATION_CREDENTIALS=key.json node scripts/migrate-localstorage.js \
  --file ~/Downloads/qmark-backup.json --org qmark
```
السكربت بيستخدم نفس المعرّفات، فتكرّره بيحدّث ومش بيكرّر.

---

## 10) إضافة مفاتيح الذكاء الاصطناعي
من التطبيق: **الإعدادات → مفاتيح الذكاء الاصطناعي → إضافة مفتاح** (لازم تدخل بحساب `owner`).
- المفتاح بيتبعت للدالة `adminAddKey`، بتتشفّر، وترجع لك آخر 4 حروف بس.
- **مفيش أي مفتاح بيتخزن في المتصفح** في الوضع السحابي.

---

## 11) التجربة محليًا بالمحاكيات (من غير ما تنشر)
```bash
firebase emulators:start
# الموقع: http://localhost:5000  · واجهة المحاكيات: http://localhost:4000
```

---

## 12) الأمان — ملخص الصلاحيات (من `firestore.rules`)
| المجموعة | مين يقرأ | مين يكتب |
|---|---|---|
| `orgs/{org}` (بيانات الشركة والإعدادات) | كل الأعضاء | المالك |
| `users` | المالك/المدير/صاحب الحساب | المالك |
| `departments`, `members`, `leads`, `vacancies`, `hiring_needs`, `skill_matrix`, `training_sessions` | كل الأعضاء | المالك والمدير |
| `tasks` | المالك والمدير والكل؛ العضو مهامه هو | المالك والمدير؛ العضو يحدّث مهامه |
| `penalties` | المالك والمدير | المدير/المالك يقترح (`مقترح`)، الاعتماد للمالك |
| `notes` | كل الأعضاء | الكاتب ينشئ، المالك/المدير يعدّل |
| `audit_log` | المالك والمدير | الأعضاء يضيفوا سطر باسمهم، مفيش تعديل ولا حذف |
| `key_pool` | المالك (ميتاداتا بس) | **ممنوع من المتصفح** — الدوال بس |
| `key_secrets` | **ممنوع نهائيًا** | **ممنوع نهائيًا** |

---

## 13) نسخة احتياطية
```bash
gcloud firestore export gs://BUCKET_NAME/qmark-$(date +%F) --collection-ids=tasks,members,departments,penalties,key_pool
```

---

## 14) مشاكل شائعة
| المشكلة | السبب والحل |
|---|---|
| `missing or insufficient permissions` | المستخدم ملوش custom claims. شغّل `scripts/set-role.js` واعمل خروج/دخول. |
| CORS من الدالة | الدوال لازم تكون في نفس `functionsRegion` المكتوبة في `firebase-config.js`. |
| `resource-exhausted` من `aiCall` | مفتاح المزوّد خلص كريدته — الرسالة بتقول لحد إمتى. مفيش تبديل تلقائي، ده مقصود. |
| `failed-precondition: AI_KEY_MASTER مش متظبط` | نفّذ خطوة 5 وأعد النشر. |
| الدوال مش بتشتغل خالص | المشروع على خطة Spark. لازم Blaze. |
| عايز ترجع للنسخة المحلية | `enabled: false` في `firebase-config.js` وأعد النشر (أو افتح `public/dist/qmark-office.html` محليًا). |

---

## 15) الفرق بين النسختين
| | محلي (`qmark-office`) | سحابي (المشروع ده) |
|---|---|---|
| التخزين | localStorage على الجهاز | Firestore |
| الدخول | مفيش (وضع المالك) | Firebase Auth + أدوار |
| المفاتيح | في المتصفح (مقنّعة) | مشفّرة على السيرفر |
| الصلاحيات | في الواجهة | `firestore.rules` على السيرفر |
| المساعد الذكي | من المتصفح للمزوّد | من Cloud Function (المتصفح مبيشوفش المفتاح) |
| الشغل من أكتر من جهاز | لأ | آه |

---

## 16) صفحة «الوصول» — رابط بس

في النسخة دي الصفحة بتعرض **رابط نظام كيو مارك** وخلاص. مفيش بيانات دخول بتتخزن ولا بترجع للمتصفح.

1. انشر زي العادي: `firebase deploy --only hosting,firestore:rules,functions`.
2. من التطبيق: صفحة **الوصول** → اكتب الرابط → «حفظ الرابط». الرابط بيتحفظ في إعدادات الشركة وبيشوفه الفريق كله.
3. الدوال `revealSystemAccess` و`adminSetSystemAccess` و`adminClearSystemAccess` متوقفة عن قصد: لو حد ناداها بترجع
   `failed-precondition` برسالة «بيانات الدخول متوقفة في النسخة دي»، ومن غير ما تقرأ أو تكتب أي حاجة.
4. لو فيه مستند قديم في `orgs/{org}/secret_access` من نسخة سابقة، امسحه من Firebase Console.
   القواعد مقفولة عليه (`allow read, write: if false;`) فمفيش وصول من المتصفح أصلاً.
5. لو قررنا بعدين نخزّن بيانات دخول جوه التطبيق: ده تغيير على السيرفر بمراجعة (تشفير + صلاحية واحدة + تسجيل كل كشف)،
   وبعدين نفتح الواجهة. مش حاجة تتفعّل من المتصفح.

