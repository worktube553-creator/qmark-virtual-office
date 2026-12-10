/* بيانات البداية: كيو مارك — كل الأسماء هنا تجريبية وقابلة للتعديل أو الحذف */
(function (global) {
  'use strict';

  function iso(offsetDays) {
    var d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + (offsetDays || 0));
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function stamp(offsetMinutes) {
    return new Date(Date.now() - (offsetMinutes || 0) * 60000).toISOString();
  }

  global.QM = global.QM || {};

  QM.seed = {
    version: 1,

    build: function () {
      return {
        version: 1,
        company: {
          name: 'كيو مارك',
          nameEn: 'Q mark',
          sector: 'استشارات وتدريب في جودة وسلامة الغذاء',
          services: [
            'تفتيش ومراجعة مطاعم ومنشآت غذائية',
            'إعداد أنظمة سلامة الغذاء (HACCP / ISO 22000)',
            'تدريب وتأهيل فرق الجودة',
            'تقارير جودة عبر نظام كيو مارك الرقمي'
          ],
          usersType: 'team',
          goals: ['delivery', 'team', 'sales'],
          brand: { primary: '#14524B', accent: '#B88A2E', logo: null }
        },
        settings: {
          clientPortal: false,
          previewRole: 'owner',
          previewActorId: null,
          view: '3d',
          hintSeen: false,
          dataMode: 'local',
          systemAccess: { link: '', updatedAt: null }
        },
        departments: [
          { id: 'd-admin',   name: 'إدارة',          unit: 'نظام إدارة الشركة', color: '#B88A2E', icon: '◆', managerId: 'p-admin',   purpose: 'القرارات، المراجعة النهائية، والتسليم للعميل' },
          { id: 'd-ops',     name: 'تشغيل',          unit: 'نظام كيو مارك',     color: '#2F8F7F', icon: '●', managerId: 'p-ops',     purpose: 'تشغيل المشاريع ومتابعة خطط سلامة الغذاء' },
          { id: 'd-field',   name: 'جودة وتنفيذ',    unit: 'نظام SOP',          color: '#3E7CB1', icon: '▲', managerId: 'p-qa',      purpose: 'زيارات التفتيش، كتابة SOP، والتدريب الميداني' },
          { id: 'd-sales',   name: 'تسويق ومبيعات',  unit: 'التسويق والمبيعات', color: '#A8543E', icon: '★', managerId: 'p-sales',   purpose: 'العملاء المحتملون والعروض والحملات' },
          { id: 'd-service', name: 'خدمة عملاء',     unit: 'خدمة العملاء',      color: '#7A5BA6', icon: '♦', managerId: 'p-service', purpose: 'طلبات العملاء والمتابعة اليومية' },
          { id: 'd-hr',      name: 'موارد بشرية',    unit: 'HR',                color: '#4E7A6B', icon: '■', managerId: 'p-hr',      purpose: 'التعيينات والعقود وتدريب الفريق الداخلي' },
          { id: 'd-system',  name: 'النظام الرقمي',  unit: 'system.qmarkeg.com', color: '#3E7CB1', icon: '⬢', managerId: 'p-system', purpose: 'إدارة نظام كيو مارك الرقمي وطلبات العملاء عليه' }
        ],
        people: [
          {
            id: 'p-owner', name: 'المالك (أنت)', title: 'المدير العام', deptId: 'd-admin',
            unit: 'نظام إدارة الشركة', managerId: null, level: 'owner',
            isOwner: true, kind: 'human', isDemo: false, availability: 'available',
            responsibilities: 'إدارة الشركة، اعتماد التقارير والعروض، قرارات التسليم النهائية.',
            deliverables: 'يعتمد كل تقرير قبل إرساله للعميل، ويوزّع الأولويات على مديري الأقسام.',
            updatedAt: stamp(240)
          },
          {
            id: 'p-admin', name: 'مدير إدارة', title: 'مدير إداري', deptId: 'd-admin',
            unit: 'نظام إدارة الشركة', managerId: 'p-owner', level: 'manager',
            isOwner: false, kind: 'display', isDemo: true, availability: 'busy',
            responsibilities: 'متابعة مواعيد التقارير، الأرشفة، وتنسيق التسليم بين الأقسام.',
            deliverables: 'يرفع التقارير المراجَعة للمالك، ويسلّم الأرشفة والتنسيق لتشغيل.',
            updatedAt: stamp(180)
          },
          {
            id: 'p-ops', name: 'مدير تشغيل', title: 'مدير التشغيل', deptId: 'd-ops',
            unit: 'نظام كيو مارك', managerId: 'p-owner', level: 'manager',
            isOwner: false, kind: 'display', isDemo: true, availability: 'available',
            responsibilities: 'بناء خطط HACCP و ISO 22000 ومتابعة تنفيذها مع العميل.',
            deliverables: 'يسلّم خطط السلامة لجودة وتنفيذ، ويستلم تقارير التفتيش منهم.',
            updatedAt: stamp(90)
          },
          {
            id: 'p-qa', name: 'مسؤول جودة', title: 'مهندس جودة أول', deptId: 'd-field',
            unit: 'نظام SOP', managerId: 'p-ops', level: 'member',
            isOwner: false, kind: 'display', isDemo: true, availability: 'available',
            responsibilities: 'زيارات التفتيش الميدانية، رصد الملاحظات، وكتابة وتحديث SOP.',
            deliverables: 'يسلّم تقرير الزيارة لإدارة للمراجعة قبل العميل.',
            updatedAt: stamp(35)
          },
          {
            id: 'p-sales', name: 'مسؤول تسويق', title: 'مسؤول تسويق ومبيعات', deptId: 'd-sales',
            unit: 'التسويق والمبيعات', managerId: 'p-owner', level: 'manager',
            isOwner: false, kind: 'display', isDemo: true, availability: 'busy',
            responsibilities: 'العملاء المحتملون، عروض الأسعار، والحملات على السوشيال.',
            deliverables: 'يسلّم العقد الموقّع لخدمة عملاء لتسجيله وبدء التنفيذ.',
            updatedAt: stamp(150)
          },
          {
            id: 'p-hr', name: 'مسؤول HR', title: 'أخصائي موارد بشرية', deptId: 'd-hr',
            unit: 'HR', managerId: 'p-admin', level: 'member',
            isOwner: false, kind: 'display', isDemo: true, availability: 'away',
            responsibilities: 'التعيينات، عقود المفتشين، وتدريب الفريق الداخلي.',
            deliverables: 'يسلّم العقود والملفات لإدارة للمراجعة والاعتماد.',
            updatedAt: stamp(600)
          },
          {
            id: 'p-service', name: 'خدمة عملاء', title: 'مسؤول خدمة عملاء', deptId: 'd-service',
            unit: 'خدمة العملاء', managerId: 'p-admin', level: 'member',
            isOwner: false, kind: 'display', isDemo: true, availability: 'available',
            responsibilities: 'استقبال طلبات العملاء، تنسيق المواعيد، ومتابعة الرضا.',
            deliverables: 'يسلّم طلبات التنفيذ لجودة وتنفيذ، ويستلم التقارير النهائية لإرسالها للعميل.',
            updatedAt: stamp(60)
          },
          {
            id: 'p-system', name: 'مسؤول نظام كيو مارك', title: 'مسؤول نظام كيو مارك', deptId: 'd-system',
            unit: 'system.qmarkeg.com', managerId: 'p-owner', level: 'manager', system: 'qmark',
            isOwner: false, kind: 'display', isDemo: true, availability: 'available',
            responsibilities: 'متابعة نظام system.qmarkeg.com: صلاحيات المستخدمين، الطلبات الجديدة، وحالة التقارير على النظام.',
            deliverables: 'يحوّل كل طلب على النظام لمهمة مسجلة، ويسلّم تحديث حالة الطلب.',
            updatedAt: stamp(50)
          }
        ],
        tasks: [
          {
            id: 't-1', title: 'تقرير تفتيش مطعم جوستو — زيارة متابعة', project: 'جوستو', type: 'ops',
            ownerId: 'p-qa', deptId: 'd-field', due: iso(0), status: 'doing',
            output: 'تقرير PDF بالصور + قائمة ملاحظات التصحيح',
            needsOwnerDecision: false, createdAt: stamp(2880), updatedAt: stamp(45), handoffs: []
          },
          {
            id: 't-2', title: 'مراجعة ملف HACCP لعميل مجزر جديد', project: 'مجزر — عميل جديد', type: 'admin',
            ownerId: 'p-ops', deptId: 'd-ops', due: iso(2), status: 'review',
            output: 'خطة HACCP معتمدة وموقّعة',
            needsOwnerDecision: true, createdAt: stamp(4320), updatedAt: stamp(120), handoffs: []
          },
          {
            id: 't-3', title: 'تحديث SOP لمنطقة التخزين', project: 'بيت فاطمة', type: 'ops',
            ownerId: 'p-qa', deptId: 'd-field', due: iso(-1), status: 'doing',
            output: 'ملف SOP محدّث بصيغة PDF',
            needsOwnerDecision: false, createdAt: stamp(5760), updatedAt: stamp(300), handoffs: []
          },
          {
            id: 't-4', title: 'تجهيز عرض سعر باقة تدريب', project: 'كشري السلطان', type: 'marketing',
            ownerId: 'p-sales', deptId: 'd-sales', due: iso(0), status: 'new',
            output: 'عرض سعر PDF بجدول جلسات',
            needsOwnerDecision: false, createdAt: stamp(1440), updatedAt: stamp(1440), handoffs: []
          },
          {
            id: 't-5', title: 'متابعة شهادة ISO 22000 — المرحلة الثانية', project: 'فولتا', type: 'ops',
            ownerId: 'p-ops', deptId: 'd-ops', due: iso(5), status: 'doing',
            output: 'تقرير مطابقة المرحلة الثانية',
            needsOwnerDecision: false, createdAt: stamp(7200), updatedAt: stamp(240), handoffs: []
          },
          {
            id: 't-6', title: 'تسجيل عميل جديد في NFSA', project: 'عميل جديد', type: 'admin',
            ownerId: 'p-service', deptId: 'd-service', due: iso(1), status: 'new',
            output: 'رقم تسجيل + مستندات مرفوعة',
            needsOwnerDecision: false, createdAt: stamp(900), updatedAt: stamp(900), handoffs: []
          },
          {
            id: 't-7', title: 'مراجعة تقرير التفتيش قبل التسليم للعميل', project: 'جوستو', type: 'admin',
            ownerId: 'p-admin', deptId: 'd-admin', due: iso(0), status: 'review',
            output: 'تقرير موقّع جاهز للإرسال',
            needsOwnerDecision: true, createdAt: stamp(2000), updatedAt: stamp(30),
            handoffs: [
              { at: stamp(30), fromId: 'p-qa', toId: 'p-admin', fromDeptId: 'd-field', toDeptId: 'd-admin',
                what: 'تقرير التفتيش النهائي PDF + 12 صورة ملاحظات',
                nextStep: 'مراجعة وتوقيع المالك ثم الإرسال للعميل' }
            ]
          },
          {
            id: 't-8', title: 'حملة لينكدإن لخدمة التفتيش الدوري', project: 'تسويق', type: 'marketing',
            ownerId: 'p-sales', deptId: 'd-sales', due: iso(4), status: 'doing',
            output: '٣ منشورات + صفحة هبوط قصيرة',
            needsOwnerDecision: false, createdAt: stamp(3000), updatedAt: stamp(500), handoffs: []
          },
          {
            id: 't-9', title: 'أرشفة تقارير نوفمبر', project: 'داخلي', type: 'admin',
            ownerId: 'p-admin', deptId: 'd-admin', due: iso(-2), status: 'done',
            output: 'فولدر أرشيف مقسّم بالعميل',
            needsOwnerDecision: false, createdAt: stamp(8640), updatedAt: stamp(2000), handoffs: []
          },
          {
            id: 't-10', title: 'تنسيق موعد تدريب فريق العميل', project: 'فولتا', type: 'ops',
            ownerId: 'p-service', deptId: 'd-service', due: iso(3), status: 'review',
            output: 'موعد مؤكد + أجندة التدريب',
            needsOwnerDecision: false, createdAt: stamp(2400), updatedAt: stamp(700), handoffs: []
          },
          {
            id: 't-11', title: 'تجديد عقود فريق التفتيش', project: 'داخلي', type: 'admin',
            ownerId: 'p-hr', deptId: 'd-hr', due: iso(-3), status: 'doing',
            output: 'عقود موقّعة محفوظة في ملف HR',
            needsOwnerDecision: false, createdAt: stamp(9000), updatedAt: stamp(1500), handoffs: []
          },
          {
            id: 't-12', title: 'تحديث صفحة الخدمات على الموقع', project: 'تسويق', type: 'marketing',
            ownerId: 'p-sales', deptId: 'd-sales', due: iso(6), status: 'new',
            output: 'صفحة محدثة بالنصوص الجديدة',
            needsOwnerDecision: false, createdAt: stamp(600), updatedAt: stamp(600), handoffs: []
          },
          {
            id: 't-13', title: 'تدريب داخلي على نظام كيو مارك الرقمي', project: 'داخلي', type: 'ops',
            ownerId: 'p-ops', deptId: 'd-ops', due: iso(2), status: 'new',
            output: 'جلسة تدريب + دليل استخدام مختصر',
            needsOwnerDecision: false, createdAt: stamp(1200), updatedAt: stamp(1200), handoffs: []
          },
          {
            id: 't-14', title: 'مراجعة سيرة ذاتية لمفتش جديد', project: 'تعيينات', type: 'admin',
            ownerId: 'p-hr', deptId: 'd-hr', due: iso(0), status: 'review',
            output: 'تقييم مكتوب وقرار مقابلة',
            needsOwnerDecision: false, createdAt: stamp(800), updatedAt: stamp(200), handoffs: []
          },
          {
            id: 't-15', title: 'متابعة صلاحيات مستخدمي نظام كيو مارك', project: 'system.qmarkeg.com', type: 'ops',
            ownerId: 'p-system', deptId: 'd-system', due: iso(2), status: 'doing',
            output: 'تقرير صلاحيات محدّث لكل مستخدم',
            needsOwnerDecision: false, createdAt: stamp(600), updatedAt: stamp(120), handoffs: []
          },
          {
            id: 't-16', title: 'طلب عميل: تعديل صلاحيات لوحة التقارير', project: 'system.qmarkeg.com', type: 'ops',
            ownerId: 'p-system', deptId: 'd-system', due: iso(-1), status: 'returned',
            output: 'طلب منفذ + تأكيد للعميل',
            needsOwnerDecision: false, createdAt: stamp(900), updatedAt: stamp(300), handoffs: []
          }
        ],
        leads: [
          { id: 'l-1', name: 'كشري السلطان', stage: 'proposal', lastContact: iso(-3), nextAction: 'متابعة العرض وإغلاق', nextActionDate: iso(1), note: 'مهتم بتدريب الفريق' },
          { id: 'l-2', name: 'بيت فاطمة', stage: 'negotiation', lastContact: iso(-1), nextAction: 'تحديد موعد التفتيش الأول', nextActionDate: iso(2), note: '' },
          { id: 'l-3', name: 'مصنع فولتا', stage: 'contacted', lastContact: iso(-6), nextAction: 'إرسال خطة ISO 22000', nextActionDate: iso(3), note: '' },
          { id: 'l-4', name: 'مجزر جديد — المنوفية', stage: 'new', lastContact: iso(-2), nextAction: 'مكالمة تعريفية', nextActionDate: iso(0), note: '' },
          { id: 'l-5', name: 'فندق طنطا', stage: 'new', lastContact: iso(-4), nextAction: 'زيارة تعريفية', nextActionDate: iso(5), note: '' }
        ],
        penalties: [],
        activity: [
          { at: stamp(2880), text: 'تم إنشاء المقر الافتراضي بالبيانات التجريبية.' },
          { at: stamp(30), text: 'تسليم تقرير تفتيش جوستو من جودة وتنفيذ إلى إدارة.' }
        ]
      };
    }
  };
})(window);

export const seed = window.QM.seed;

