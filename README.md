# كيو مارك — المقر الافتراضي (v4 · Firebase-ready)

نفس تطبيق v3 (3D + المدير العام + HR + التدريب + التصعيد + مفاتيح الذكاء الاصطناعي + سجل الأداء والجزاءات)،
بس مظبوط يشتغل على فايربيز: تسجيل دخول وأدوار، قاعدة بيانات مشتركة، صلاحيات على السيرفر،
ومفاتيح المزوّدين مشفّرة على السيرفر ومش بتوصل المتصفح.

## الهيكل
```
qmark-firebase/
├─ firebase.json / .firebaserc     إعدادات المشروع (hosting/functions/firestore/storage + المحاكيات)
├─ firestore.rules                 الصلاحيات على السيرفر (owner / manager / member)
├─ firestore.indexes.json          الفهارس المطلوبة
├─ storage.rules                   شعارات الشركة وصور التقارير
├─ public/                         التطبيق — ده اللي بيتنشر على Hosting
│  ├─ index.html                   بيحمّل 4 ملفات CSS + three + js/app.js (module واحد)
│  ├─ build.js                     بيجمع كل ده في dist/qmark-office.html
│  ├─ css/  base · layout · components · pages
│  ├─ js/   app · router · core · store · seed · auth · utils · state
│  │        director · hr · training · escalation · ensure · v2 · v2-events
│  │        keys · office3d · fb · firebase-config
│  │        pages/  board · today · leads · settings
│  │        ui/     header · drawers · events
│  │        data/   local · firestore · index
│  └─ dist/qmark-office.html       نسخة ملف واحد (بتشتغل محلي من غير فايربيز)
├─ functions/
│  ├─ index.js                     aiCall + إدارة المفاتيح + الأدوار + bootstrapOrg
│  └─ package.json
├─ scripts/
│  ├─ seed.js                      بيانات تجريبية لـ Firestore (+ إنشاء حساب مالك)
│  ├─ migrate-localstorage.js      ترحيل نسخة localStorage إلى Firestore
│  └─ set-role.js                  تعيين دور عضو (custom claims)
└─ README-DEPLOY.md                خطوات النشر بالتفصيل بالعربي
```

## خريطة الملفات — كل ملف بيعمل إيه ومين بينادي مين

**الترتيب:** `app.js` → الأساس (`seed`, `store`, `core`, `auth`, `utils`, `state`) → الشاشات والأحداث (`router`, `pages/*`, `ui/*`) → الإدارات (`director`, `hr`, `training`, `escalation`, `ensure`, `v2-events`) → الذكاء الاصطناعي (`keys`) → فايربيز (`fb`, `data/*`).

### نقطة التشغيل
| الملف | بيعمل إيه |
|---|---|
| `js/app.js` | نقطة واحدة: بيستورد كل الوحدات، بيبني واجهة `QM.ui` اللي الشاشات بتناديها (توست، تنقّل، بطاقات)، بيبدأ فايربيز لو متظبط. مفيش كود شاشة هنا. |

### الأساس
| الملف | بيعمل إيه |
|---|---|
| `js/firebase-config.js` | إعدادات فايربيز — `enabled:false` افتراضيًا فالتطبيق بيشتغل محلي. |
| `js/seed.js` | البيانات التجريبية الأولى (أقسام + فريق + مهام). |
| `js/store.js` | حالة الشركة وكل القراءة/الكتابة عليها + الحفظ في المتصفح + إشعار طبقة البيانات بعد كل حفظ. |
| `js/core.js` | `QM.ui` (الشاشة الحالية، الفلاتر، الدور) + مساعدات العرض (`esc`, `fmtDate`, `statusChip`, `taskChip`…). |
| `js/auth.js` | الأدوار والصلاحيات: مين يشوف إيه ومين يعدّل إيه (`visibleTasks`, `canEdit`, `canDeleteTask`, `typeLabel`). |
| `js/utils.js` | أدوات مشتركة بين وحدات v2: تطبيع النص العربي، تواريخ، عدّادات، اختيار المسؤول. |
| `js/state.js` | حالة مؤقتة مشتركة (مسودة المدير، العضو المختار في التدريب) — مش بتتحفظ. |
| `js/router.js` | التنقل بين الشاشات + التشغيل الأول (`boot`). بينادي `renderX` من `pages/*`. |
| `js/office3d.js` | مشهد three.js للمقر: غرف الأقسام، التنقل، الضغط على العضو بيفتح بطاقته. |

### الإدارات
| الملف | بيعمل إيه |
|---|---|
| `js/director.js` | المدير العام: تحليل الطلب، خطوات التفكير، خطة القواعد، خطة الموديل، شجرة الإدارة، اعتماد الخطة → مهام. |
| `js/hr.js` | HR: حمل الشغل، احتياج التوظيف، سجل الأداء، الجزاءات (اقتراح + اعتماد)، كارت مسؤول نظام كيو مارك. |
| `js/training.js` | التدريب ومصفوفة المهارات وأوزان المهارات. |
| `js/escalation.js` | قواعد التصعيد (تأخير المهام) + قسم التصعيد في الإعدادات. |
| `js/ensure.js` | فحص وتصليح البيانات الناقصة بعد أي تحميل أو سحب من السحابة. |
| `js/v2.js` | واجهة توافق `QM.v2` — بتربط الوحدات فوق بعض، مفيش منطق فيها. |
| `js/v2-events.js` | أحداث أزرار الإدارات (المدير، HR، التدريب، التصعيد، الجزاءات). |

### الذكاء الاصطناعي
| الملف | بيعمل إيه |
|---|---|
| `js/keys.js` | مخزن المفاتيح (محلي أو سيرفر)، اختيار المفتاح بالدور والنطاق، نداء المزوّد، معالجة 429/401/5xx، مسودة المساعد، اعتماد الملاحظة. |

### البيانات (التبديل من الإعدادات)
| الملف | بيعمل إيه |
|---|---|
| `js/data/local.js` | تخزين المتصفح (`localStorage`) — نفس واجهة firestore. |
| `js/data/firestore.js` | Firestore عبر `js/fb.js` — سحب/دفع، وبيقول بوضوح لو مش متظبط. |
| `js/data/index.js` | بيختار المشغّل حسب `settings.dataMode`، وبيوصل `store.save` بالطبقة. |
| `js/fb.js` | تسجيل الدخول، الأدوار من custom claims، سحب/دفع الحالة، استدعاء الـFunctions، مفاتيح السيرفر. |

### الشاشات
| الملف | بيعمل إيه |
|---|---|
| `js/pages/board.js` | لوحة المهام (كانبان) + الفلاتر. |
| `js/pages/today.js` | شاشة النهاردة (المتأخر + اللي مستحق). |
| `js/pages/leads.js` | العملاء المحتملون. |
| `js/pages/settings.js` | الإعدادات: الشركة، الأقسام، الفريق، الصلاحيات، التكاملات، مصدر البيانات، تصدير/استيراد. |
| `js/pages/access.js` | صفحة «الوصول»: رابط نظام كيو مارك (عادي) + بيانات الدخول (سيرفر بس، مقنّعة، وكشف مسجّل لمسؤول النظام أو المالك). |
| `js/ui/header.js` | الشريط العلوي: الاسم، شارة الوضع، قائمة الدور. |
| `js/ui/drawers.js` | الدرج الجانبي: بطاقة عضو/مهمة/قسم + النماذج. |
| `js/ui/events.js` | أحداث الواجهة العامة: فلاتر، فورمات، أزرار، تغيير مصدر البيانات. |

### CSS
| الملف | بيعمل إيه |
|---|---|
| `css/base.css` | المتغيرات، إعادة الضبط، الخطوط، الأساسيات. |
| `css/layout.css` | الشريط العلوي، المسرح، العرض 2D، الشاشات الصغيرة. |
| `css/components.css` | البطاقات، الكانبان، القوائم، الدرج، الفورم، التوست، الفلاتر. |
| `css/pages.css` | أنماط خاصة بشاشات v2/v3/v4 (شجرة الإدارة، المفاتيح، مسودة المساعد، شاشة الدخول). |

### البناء
- `index.html` — بيحمّل `css/base|layout|components|pages` + `vendor/three.min.js` + `<script type="module" src="js/app.js">`.
- `node build.js` — بيجمع الـ4 CSS + three + باندل `js/app.js` (بـesbuild) في `dist/qmark-office.html`. السورس بيفضل ملفات منفصلة.
- `node bundle-txt.js` (في جذر المشروع) — بيجمع المشروع كله في `qmark-firebase-source.txt` للتسليم.

**مين بينادي مين:** `router.js` بينادي `renderX` من `pages/*` و`renderHeader` من `ui/header.js`؛ `pages/*` و`ui/*` بياخدوا المساعدات من `core.js` والصلاحيات من `auth.js`؛ `keys.js` و`v2-events.js` بينادوا `QM.ui` (اللي `app.js` بيبنيها)؛ `store.save` بينادي `data/index.js` اللي بيختار `local` أو `firestore`.

## وصول نظام كيو مارك (الرابط بس)

صفحة **«الوصول»** بتعرض رابط النظام وخلاص. بيانات الدخول (اسم المستخدم وكلمة المرور) **مش جزء من التطبيق في النسخة دي**:
مفيش أي حقل ليها، ومفيش أي دالة سيرفر بترجّعها، ومفيش أي مكان بتتخزن فيه.

| الحاجة | الحالة |
|---|---|
| رابط النظام | بيتخزن عادي في `settings.systemAccess.link` مع إعدادات الشركة، والفريق كله بيشوفه |
| اسم المستخدم / كلمة المرور | متوقفة. مفيش تخزين، مفيش إرجاع للمتصفح، مفيش مستند أسرار |
| `systemAccessStatus` / `revealSystemAccess` / `adminSetSystemAccess` / `adminClearSystemAccess` | دوال متوقفة عن قصد: بترفض الطلب برسالة واضحة من غير ما تقرأ أو تكتب أي حاجة |
| `secret_access` في Firestore | القاعدة مقفولة تمامًا (`allow read, write: if false;`) كخط دفاع، ومفيش كود بيستخدمها |

**ليه كده:** أي بيانات دخول في المتصفح معناها إنها ممكن تتكشف؛ والرابط لوحده بيكفي للوصول للنظام من مكانه.
لو احتجنا نخزّن بيانات دخول جوه التطبيق بعدين، ده تغيير على السيرفر بمراجعة (تشفير، صلاحية واحدة واضحة، وتسجيل كل كشف)
— مش حاجة تتفتح من المتصفح.

**ملحوظة:** مفاتيح مزوّدي الذكاء الاصطناعي حاجة تانية خالص: بتقعد مشفّرة على السيرفر، والمتصفح بيشوف آخر 4 حروف بس.

## نموذج البيانات في Firestore
كل حاجة تحت `orgs/{orgId}`:

| المجموعة | الحقول الأساسية |
|---|---|
| `orgs/{orgId}` (المستند نفسه) | `name`, `company{name,nameEn,sector,services,usersType,goals,brand}`, `settings{clientPortal,previewRole,view,escalation{ops,admin,marketing,ownerDecision}}` |
| `users/{uid}` | `role` (owner/manager/member), `orgId`, `deptId`, `email` — نفس القيم في custom claims |
| `branches/{id}` | `name`, `city`, `managerId` (فروع العملاء) |
| `departments/{id}` | `name`, `unit`, `color`, `icon`, `managerId`, `purpose` |
| `members/{id}` | `name`, `title`, `deptId`, `unit`, `managerId`, `level`, `kind`, `isOwner`, `isDemo`, `availability`, `responsibilities`, `deliverables`, `system?` |
| `tasks/{id}` | `title`, `project`, `type` (ops/admin/marketing), `ownerId`, `deptId`, `due`, `status` (new/doing/review/returned/done), `output`, `needsOwnerDecision`, `origin`, `handoffs[]` |
| `handovers/{id}` | `taskId`, `fromId`, `toId`, `fromDeptId`, `toDeptId`, `what`, `nextStep`, `byUid`, `at` |
| `leads/{id}` | `name`, `stage`, `lastContact`, `nextAction`, `nextActionDate`, `note` |
| `hiring_needs/{id}` | `deptId`, `role`, `reason`, `priority`, `suggestedAt` |
| `vacancies/{id}` | `role`, `deptId`, `reason`, `priority`, `status` (approved/searching/hired), `hiredPersonId` |
| `skill_matrix/{id}` | `personId`, `skills[{name,level,required}]` |
| `training_sessions/{id}` | `personId`, `skill`, `why`, `session`, `hours`, `trainer`, `mastery`, `done` |
| `penalties/{id}` | `personId`, `kind` (تنبيه/خصم/إنذار), `value`, `why`, `status` (مقترح/معتمد/مرفوض), `by`, `metrics{open,late,returned,done,commit}` |
| `key_pool/{id}` | `label`, `provider`, `model`, `scope` (director أو deptId), `enabled`, `requests`, `lastUsedAt`, `lastError`, `cooldownUntil`, `last4` — **ميتاداتا بس** |
| `key_secrets/{id}` | سر المفتاح مشفّر AES-256-GCM — **ممنوع من المتصفح** (rules: false) |
| `audit_log/{id}` | `action`, `detail`, `actorUid`, `actorEmail`, `actorRole`, `at` |

## الأدوار
- **owner**: كل حاجة، الإعدادات، إدارة المفاتيح، اعتماد الجزاءات.
- **manager**: قسمه وفريقه، يقترح جزاءات، يوافق على مهام، يشوف سجل الأداء.
- **member**: مهامه هو بس، مساعد قسمه، مبيشوفش الجزاءات ولا المفاتيح.

## الدوال (Cloud Functions · Node 20 · europe-west1)
| الدالة | مين يناديها | بتعمل إيه |
|---|---|---|
| `aiCall` | owner/manager (المدير العام) أو عضو لنطاق قسمه | تختار مفتاح من نفس النطاق (الأقل استخدامًا)، تنده المزوّد، تتعامل مع 429/401/5xx، **من غير** أي تبديل تلقائي |
| `adminAddKey` | owner | تشفّر المفتاح وتخزنه، وترجّع آخر 4 حروف بس |
| `adminDisableKey` | owner | تفعيل/تعطيل مفتاح |
| `adminDeleteKey` | owner | تحذف المفتاح وسره |
| `adminListKeys` | owner | ميتاداتا بس (من غير أي سر) |
| `setUserRole` | owner | تعيين الدور في custom claims + users |
| `bootstrapOrg` | أول حساب | تحوّل أول حساب لمالك المؤسسة |

## الوضع المحلي (fallback)
لو `public/js/firebase-config.js` فيه `enabled: false` أو القيم فيها `REPLACE`:
- مفيش أي نداء لفايربيز، التطبيق بيفتح على طول بوضع المالك، وكل البيانات في localStorage.
- شارة أعلى الشاشة بتقول **«محلي»**، ولو متصل بفايربيز بتقول **«سحابي · مالك/مدير/عضو»**.

## اللي مش معمول (بصراحة)
- مفيش مزامنة لحظية بين الأجهزة (مفيش `onSnapshot`) — التحديث بيحصل عند الدخول وبعد كل حفظ.
- مفيش واجهة داخل التطبيق لإدارة المستخدمين (إنشاء الحساب بيتم من Auth + `scripts/set-role.js` أو دالة `setUserRole`).
- مفيش رفع ملفات/صور من التطبيق (قواعد Storage جاهزة، الواجهة لأ).
- مفيش دوال مجدولة (تنبيهات تصعيد تلقائية على السيرفر) — التصعيد لسه بيتحسب في المتصفح.
- الجزاءات تسجيل داخلي بس: مفيش أي خصم مالي حقيقي ولا إرسال خارجي.

