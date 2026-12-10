/* js/director.js — المدير العام: تحليل الطلب، خطوات التفكير، خطة القواعد، خطة الموديل، شجرة الإدارة */
import { store } from './store.js';
import { esc } from './core.js';
import { norm, has, isoIn, fmt, openCount, pickOwner, deptByKey } from './utils.js';
import { appState as v2 } from './state.js';

  /* ---------- محرك المدير العام ---------- */
  var INTENTS = [
    { id: 'marketing', label: 'تسويق', words: ['تسويق', 'حمله', 'حملات', 'اعلان', 'اعلانات', 'لينكدإن', 'لينكدان', 'فيسبوك', 'انستجرام', 'سوشيال', 'برومو', 'منشور', 'عملاء جدد'], deptKeys: ['تسويق', 'مبيعات'] },
    { id: 'inspection', label: 'تفتيش/تقرير', words: ['تفتيش', 'تقرير', 'زياره', 'مراجعه', 'haccp', 'iso', 'سلامه', 'nfsa', 'مطعم', 'مصنع', 'مجزر', 'فرع'], deptKeys: ['جوده', 'تنفيذ'] },
    { id: 'training', label: 'تدريب', words: ['تدريب', 'كورس', 'جلسه', 'تاهيل', 'مهاره', 'مهارات', 'يرتقي', 'مستوي'], deptKeys: ['تدريب', 'موارد', 'جوده'] },
    { id: 'hiring', label: 'توظيف', words: ['توظيف', 'تعيين', 'موظف جديد', 'مفتش جديد', 'احتياج', 'نوظف', 'شغل زياده'], deptKeys: ['موارد'] },
    { id: 'admin', label: 'إداري', words: ['عرض سعر', 'عقد', 'فاتوره', 'ارشيف', 'اجتماع', 'متابعه', 'شكوي', 'تسجيل'], deptKeys: ['اداره'] }
  ];

  function analyze(text) {
    var t = norm(text);
    var scores = INTENTS.map(function (it) {
      var hits = has(text, it.words);
      return { intent: it, hits: hits, score: hits.length * (it.id === 'inspection' ? 1.2 : 1) };
    }).sort(function (a, b) { return b.score - a.score; });
    var best = scores[0];
    var second = scores[1];
    var place = (has(text, ['دسوق', 'طنطا', 'القاهره', 'المنوفيه', 'كفر الشيخ', 'اسكندريه', 'الجيزه', 'المحله'])[0]) || '';
    var period = '';
    if (has(text, ['الشهر الجاي', 'شهر قادم']).length) period = 30;
    else if (has(text, ['الاسبوع الجاي', 'اسبوع قادم']).length) period = 7;
    else if (has(text, ['بكره', 'غدا']).length) period = 1;
    else if (has(text, ['اخر الشهر']).length) period = 14;
    else if (has(text, ['النهارده', 'اليوم']).length) period = 0;
    var client = '';
    var m = String(text).match(/(?:فرع|عميل|مطعم|مصنع|مجزر|فندق)\s+([\u0600-\u06FF\w]{2,20})/);
    if (m) client = m[1];
    var missing = [];
    if (!best || best.score === 0) missing.push('نوع الطلب');
    if ((best && best.intent.id === 'marketing') && !place) missing.push('المكان المستهدف');
    if ((best && best.intent.id === 'inspection') && !client && !has(text, ['جوستو', 'بيت فاطمه', 'فولتا', 'كشري']).length) missing.push('اسم العميل أو الفرع');
    if ((best && best.intent.id === 'hiring') && !has(text, ['قسم', 'مفتش', 'مسؤول', 'اخصائي']).length) missing.push('الدور المطلوب');
    return {
      intent: best && best.score > 0 ? best.intent : null,
      hits: best ? best.hits : [],
      alternative: second && second.score > 0 ? second.intent : null,
      place: place, period: period, client: client, missing: missing,
      text: String(text || '').trim()
    };
  }

  function thinkingSteps(a) {
    var steps = [];
    steps.push('قرأت الطلب: "' + (a.text.length > 70 ? a.text.slice(0, 70) + '…' : a.text) + '"');
    if (a.intent) {
      steps.push('حددت نوع الطلب: ' + a.intent.label + ' — الكلمات اللي رشحت النوع: ' + (a.hits.join('، ') || 'مفيش'));
      if (a.alternative) steps.push('فيه احتمال تاني (' + a.alternative.label + ') لكن ترجيح النوع الأول أقوى.');
    } else {
      steps.push('مش واضح نوع الطلب من الكلام. محتاج أعرف هو تسويق ولا تفتيش ولا تدريب ولا توظيف ولا إداري.');
    }
    if (a.place) steps.push('المكان المستهدف: ' + a.place);
    if (a.period !== '') steps.push('المدة الزمنية: ' + a.period + ' يوم من النهارده.');
    if (a.client) steps.push('العميل/الفرع: ' + a.client);
    var dept = a.intent ? deptByKey(a.intent.deptKeys) : null;
    if (dept) {
      var owner = pickOwner(dept.id);
      steps.push('القسم المسؤول: ' + dept.name + ' — أقرب مسؤول عنده أقل حمل: ' + (owner ? owner.name + ' (' + openCount(owner.id) + ' مهمة مفتوحة)' : 'مفيش عضو'));
    }
    if (a.missing.length) steps.push('ناقص معلومة حرجة: ' + a.missing.join('، ') + ' — مش هوزّع من غيرها.');
    else steps.push('المعلومات كفاية للتوزيع. جهزت خطة قابلة للتعديل قبل التنفيذ.');
    return steps;
  }

  function buildPlan(a) {
    var dept = deptByKey(a.intent.deptKeys);
    var owner = dept ? pickOwner(dept.id) : null;
    var mk = function (title, dId, days, output, priority, extraDeptKeys) {
      var dd = dId ? store.dept(dId) : (extraDeptKeys ? deptByKey(extraDeptKeys) : dept);
      var oo = dd ? pickOwner(dd.id) : owner;
      return { title: title, deptId: dd ? dd.id : (dept ? dept.id : ''), ownerId: oo ? oo.id : '', due: isoIn(days), output: output, priority: priority };
    };
    var period = a.period === '' ? 14 : a.period;
    var where = a.place ? (' في ' + a.place) : '';
    var who = a.client ? (' لـ ' + a.client) : '';
    if (a.intent.id === 'marketing') {
      return [
        mk('تحديد الشريحة والرسالة' + where, null, Math.max(1, Math.round(period * 0.15)), 'ورقة شريحة + ٣ رسائل أساسية', 'عالية'),
        mk('تجهيز مواد الحملة' + where, null, Math.round(period * 0.4), '٣ منشورات + صورة غلاف + نص إعلان', 'عالية'),
        mk('إعداد صفحة هبوط/نموذج تسجيل', null, Math.round(period * 0.5), 'لينك نموذج بيجمع بيانات المهتمين', 'متوسطة'),
        mk('تشغيل الحملة ومتابعة الردود' + where, null, Math.round(period * 0.75), 'تقرير أداء أولي بأرقام الردود', 'عالية'),
        mk('تقرير نتيجة الحملة والتوصية', null, period, 'تقرير نهائي: التكلفة، الردود، العملاء المحتملون', 'متوسطة')
      ];
    }
    if (a.intent.id === 'inspection') {
      return [
        mk('تحديد نطاق الزيارة وقائمة الفحص' + who, null, 1, 'قائمة فحص معتمدة قبل الزيارة', 'عالية'),
        mk('تنفيذ الزيارة الميدانية' + who, null, Math.max(2, Math.round(period * 0.4)), 'ملاحظات + صور موثقة', 'عالية'),
        mk('كتابة مسودة التقرير' + who, null, Math.max(3, Math.round(period * 0.6)), 'مسودة تقرير بالملاحظات والتصحيحات', 'عالية'),
        mk('مراجعة التقرير واعتماده', 'd-admin', Math.max(4, Math.round(period * 0.8)), 'تقرير موقّع جاهز للعميل', 'عالية'),
        mk('إرسال التقرير للعميل ومتابعة التصحيح' + who, 'd-service', period, 'إيصال إرسال + خطة تصحيح مقفولة', 'متوسطة')
      ];
    }
    if (a.intent.id === 'training') {
      return [
        mk('تقييم مستوى الفريق الحالي', null, 2, 'مصفوفة مهارات محدثة للفريق', 'عالية'),
        mk('تحديد المهارات الناقصة بالأولوية', null, 3, 'قائمة فجوات مرتبة', 'عالية'),
        mk('تجهيز مادة الجلسة الأولى', null, 5, 'عرض + تمرين عملي', 'متوسطة'),
        mk('تنفيذ الجلسة الأولى', null, Math.max(6, Math.round(period * 0.6)), 'حضور + تقييم قبل/بعد', 'عالية'),
        mk('قياس الأثر وتحديث المستويات', null, period, 'تقرير أثر التدريب', 'متوسطة')
      ];
    }
    if (a.intent.id === 'hiring') {
      return [
        mk('كتابة توصيف الوظيفة', 'd-hr', 2, 'توصيف مكتوب معتمد', 'عالية'),
        mk('مراجعة الحمل الحالي وتحديد الأولوية', 'd-hr', 3, 'احتياج توظيف مرتب بالأرقام', 'عالية'),
        mk('فرز المتقدمين وإجراء المقابلات', 'd-hr', Math.max(5, Math.round(period * 0.5)), 'قائمة مختصرة + تقييم', 'متوسطة'),
        mk('اعتماد التعيين وتسجيل العضو', 'd-admin', period, 'عضو مضاف بالنظام بصلاحياته', 'عالية')
      ];
    }
    return [
      mk('توضيح المطلوب والمخرج النهائي', 'd-admin', 1, 'ملخص مكتوب للمطلوب', 'عالية'),
      mk('تنفيذ الشغل الفعلي', null, Math.max(2, Math.round(period * 0.6)), 'المخرج المطلوب', 'عالية'),
      mk('مراجعة واعتماد', 'd-admin', period, 'نسخة معتمدة', 'متوسطة')
    ];
  }


  /* ---------- شجرة الإدارة ---------- */
  function orgTree() {
    var owner = store.state.people.filter(function (p) { return p.isOwner; })[0];
    var html = '<div class="card"><h3>شجرة الإدارة</h3>' +
      '<div class="tree"><div class="tree-node owner"><strong>' + esc(owner ? owner.name : 'المالك') + '</strong><span>مالك — كل الصلاحيات</span></div>' +
      '<div class="tree-node director"><strong>المدير العام</strong><span>يفكّر ويوزّع على مديري الأقسام (محرك محلي)</span></div>';
    store.state.departments.forEach(function (d) {
      var mgr = store.person(d.managerId);
      var members = store.peopleOf(d.id).filter(function (p) { return p.id !== (mgr && mgr.id); });
      html += '<div class="tree-branch"><div class="tree-node mgr"><strong>' + esc(d.name) + '</strong><span>مدير: ' + esc(mgr ? mgr.name : 'غير محدد') + '</span></div>';
      members.forEach(function (p) {
        html += '<div class="tree-node member"><strong>' + esc(p.name) + '</strong><span>' + esc(p.title || '') + ' · ' + openCount(p.id) + ' مهمة مفتوحة</span></div>';
      });
      html += '</div>';
    });
    html += '</div></div>';
    return html;
  }

  /* ---------- v3: خطة من الموديل (مع رجوع لمحرك القواعد) ---------- */
  function applyAiPlan(r) {
    if (!v2.draft) return;
    v2.draft.pending = false;
    if (r && r.ok) {
      v2.draft.source = 'ai';
      v2.draft.aiMeta = r.meta || null;
      v2.draft.aiError = '';
      v2.draft.thinking = (r.thinking && r.thinking.length) ? r.thinking : ['الموديل رجّع خطة من غير خطوات تفكير مفصلة.'];
      v2.draft.question = (r.missing && r.missing.length) ? ('الموديل محتاج معلومة قبل التوزيع: ' + r.missing.join('، ')) : '';
      var an0 = v2.draft.analysis || {};
      var fb = an0.intent ? deptByKey(an0.intent.deptKeys) : null;
      v2.draft.plan = (r.plan || []).map(function (t) {
        if (!t.deptId && fb) {
          t.deptId = fb.id;
          var o = pickOwner(fb.id);
          t.ownerId = o ? o.id : '';
          t.deptFallback = true;
        }
        return t;
      });
    } else {
      v2.draft.source = 'rules';
      v2.draft.aiError = (r && r.error && r.error.message) || 'نداء الموديل فشل.';
    }
    v2.renderDirector();
  }
  function askAi(text) {
    v2.draft.pending = true;
    v2.draft.source = 'pending';
    v2.renderDirector();
    window.QM.ai.planForDirector(text).then(applyAiPlan, function (e) {
      applyAiPlan({ ok: false, error: { message: 'خطأ غير متوقع في النداء: ' + ((e && e.message) || e) } });
    });
  }
  function aiBadge() {
    if (!v2.draft) return '';
    if (v2.draft.pending) return '<div class="ai-note">بيسأل الموديل… (خطة القواعد المحلية محفوظة كنسخة احتياطية)</div>';
    if (v2.draft.source === 'ai') {
      var m = v2.draft.aiMeta;
      return '<div class="ai-note ok"><strong>خطة من موديل</strong> — ' + esc(m ? m.provider + ' / ' + m.model + ' · مفتاح ' + m.masked : '') + '</div>';
    }
    var extra = '';
    if (v2.draft.aiError) extra = ' — نداء الموديل فشل: ' + esc(v2.draft.aiError);
    else if (!(window.QM.ai && QM.ai.hasDirector())) extra = ' — مفيش مفتاح مفعّل للمدير العام (تضيفه من الإعدادات)';
    return '<div class="ai-note"><strong>خطة قواعد محلية</strong>' + extra + '</div>';
  }

  /* ---------- واجهة المدير العام ---------- */
  const renderDirector = v2.renderDirector = function () {
    var el = document.querySelector('#panelDirector');
    var examples = ['عايز حملة تسويق لمطاعم دسوق الشهر الجاي', 'جهز تقرير تفتيش فرع جوستو', 'عايز تدريب لفريق الجودة على HACCP', 'محتاج مفتش جديد للقسم'];
    var html = '<div class="wrap"><div class="panel-head"><h2>المدير العام</h2>' +
      '<span class="sub">اكتب طلبك بالعربي، وهو يفكّر ويوزّع على الأقسام — موافقتك قبل التنفيذ</span></div>';
    html += aiBadge();
    html += '<div class="card"><div class="field"><label>طلبك للمدير العام</label>' +
      '<textarea id="dirText" placeholder="مثال: عايز حملة تسويق لمطاعم دسوق الشهر الجاي">' + (v2.draft ? esc(v2.draft.text) : '') + '</textarea></div>' +
      '<div class="inline-actions">' + examples.map(function (e) {
        return '<button type="button" class="chip-btn" data-action="dir-example" data-text="' + esc(e) + '">' + esc(e) + '</button>';
      }).join('') + '</div>' +
      '<div class="form-actions" style="margin-top:10px"><button type="button" class="btn btn-primary" data-action="dir-think">فكّر ووزّع</button>' +
      (v2.draft ? '<button type="button" class="btn" data-action="dir-reset">طلب جديد</button>' : '') + '</div></div>';

    if (v2.draft) {
      html += '<div class="card"><h3>خطوات التفكير</h3><div class="think">' +
        v2.draft.thinking.map(function (s, i) {
          return '<div class="think-step"><span class="think-n">' + (i + 1) + '</span><span>' + esc(s) + '</span></div>';
        }).join('') + '</div></div>';
      if (v2.draft.question) {
        html += '<div class="card"><h3>سؤال واحد قبل التوزيع</h3><p class="sub">' + esc(v2.draft.question) + '</p>' +
          '<div class="field"><input type="text" id="dirAnswer" placeholder="اكتب الإجابة"></div>' +
          '<div class="form-actions"><button type="button" class="btn btn-primary" data-action="dir-answer">كمّل بالخطة</button></div></div>';
      } else if (v2.draft.plan && v2.draft.plan.length) {
        html += '<div class="card"><h3>الخطة المقترحة (' + v2.draft.plan.length + ' مهام)</h3>' +
          '<table class="plain"><thead><tr><th>#</th><th>المهمة</th><th>القسم</th><th>المسؤول</th><th>الموعد</th><th>المخرج</th><th>الأولوية</th></tr></thead><tbody>' +
          v2.draft.plan.map(function (t, i) {
            var d = store.dept(t.deptId), p = store.person(t.ownerId);
            return '<tr><td>' + (i + 1) + '</td><td>' + esc(t.title) + '</td><td>' + esc(d ? d.name : '—') + '</td>' +
              '<td>' + esc(p ? p.name : '—') + '</td><td>' + fmt(t.due) + '</td><td>' + esc(t.output) + '</td>' +
              '<td><span class="chip ' + (t.priority === 'عالية' ? 'st-late' : '') + '">' + esc(t.priority) + '</span></td></tr>';
          }).join('') + '</tbody></table>' +
          '<div class="form-actions" style="margin-top:12px"><button type="button" class="btn btn-primary" data-action="dir-approve">موافق — وزّع المهام</button>' +
          '<button type="button" class="btn" data-action="dir-reset">ألغِ الطلب</button></div></div>';
      }
    }

    var log = (store.state.directorLog || []);
    if (log.length) {
      html += '<div class="card"><h3>طلبات سابقة</h3>' + log.map(function (r) {
        return '<div class="row"><span class="grow"><strong>' + esc(r.text) + '</strong><span>' + esc(r.intentLabel || '') + ' · ' + r.count + ' مهمة</span></span><span class="chip st-done">اتوزّعت</span></div>';
      }).join('') + '</div>';
    }
    html += orgTree() + '</div>';
    el.innerHTML = html;
  };


  function questionFor(a) {
    if (!a.intent) return 'الطلب ده تسويق ولا تفتيش ولا تدريب ولا توظيف ولا إداري؟ اكتب نوعه في كلمة.';
    if (a.intent.id === 'marketing') return 'الحملة تستهدف أنهي منطقة أو نوع مطاعم؟';
    if (a.intent.id === 'inspection') return 'أنهي عميل أو فرع بالظبط، وإيه نوع التفتيش (دوري/متابعة)؟';
    if (a.intent.id === 'hiring') return 'الدور المطلوب إيه، وأنهي قسم؟';
    return 'اكتب المطلوب النهائي والمدة الزمنية.';
  }



export {
  analyze, thinkingSteps, buildPlan, orgTree, renderDirector, questionFor, INTENTS, askAi,
  pickOwner, deptByKey
};

