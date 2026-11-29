// تهيئة إطارات الصور (sprite frames) للوحدات — التبديل من SVG rig إلى إطارات بلا تغيير في الكود:
//   الورقة: assets/frames/<type>/frames.png — شبكة 4×4 من خلايا 512×512 (مصغرة من 912 بـ LANCZOS — جودة كافية لعرض 260 بكسل وذاكرة أقل بثلاثة أضعاف) بالترتيب:
//     0 وقوف (stand) | 1–6 مشي (walk) | 7–9 هجوم (attack) | 10–12 موت (death)
//   والإطارات الفردية منسوخة بجانبها (stand.png, walk-01..06, attack-01..03, death-01..03) لإعادة الدمج.
//   لتبديل وحدة مستقبلاً: استبدل ملفاتها + هذه التهيئة فقط (start/end/fig) — بلا لمس الكود.
//   إن فشل تحميل ورقة ما عادت الوحدة تلقائياً إلى SVG (احتياطي — TF.createUnitSprite يفحص textures.exists).
// التوقيتات (بالثواني، بـ delta time): مشي 1.80 (6 إطارات)، وقوف 2.67 (إطار واحد ثابت)،
// هجوم = attackTime الوحدة (1.33–1.67 ث، 3 إطارات: تهيئة 0–45% / ضربة 45–75% / استرداد 75–100%)،
// تعدين 2.33 (يعيد استخدام إطارات الهجوم — أرجحة المعول)، موت 2.60 + تلاشٍ 0.4 ث.
// لحظة الإصابة hitAt تختلف حسب السلاح (انظر TF.attackHitAt في آخر الملف) — ليست 0.45 موحدة.
// fig: قياس الشكل في إطار الوقوف (من ألفا PNG) — المقياس يجعل ارتفاع الشكل ≈ 260 بكسل (TF.SOLDIER_H)
// والإزاحة تضع قدميه على خط الأرض ووسطه فوق موضع الوحدة.
(function () {
  'use strict';
  window.TF = window.TF || {};
  TF.FRAMES = {
    miner: { enabled: true, sides: ['us'],
      sheet: 'assets/frames/miner/frames.png', frameWidth: 512, frameHeight: 512,
      fig: { top: 46, bottom: 479, cx: 240.5 },
      animations: {
        idle:   { start: 0,  end: 0,  duration: 2.67 },
        walk:   { start: 1,  end: 6,  duration: 1.80 },
        attack: { start: 7,  end: 9,  duration: 1.50, hitAt: 0.50, windupEnd: 0.50 },
        mine:   { start: 7,  end: 9,  duration: 2.33 },
        die:    { start: 10, end: 12, duration: 2.60 }
      } },
    swordwrath: { enabled: true, sides: ['us'],
      sheet: 'assets/frames/swordwrath/frames.png', frameWidth: 512, frameHeight: 512,
      fig: { top: 46, bottom: 478, cx: 248 },
      animations: {
        idle:   { start: 0,  end: 0,  duration: 2.67 },
        walk:   { start: 1,  end: 6,  duration: 1.80 },
        attack: { start: 7,  end: 9,  duration: 1.33, hitAt: 0.45, windupEnd: 0.45 },
        mine:   { start: 7,  end: 9,  duration: 2.33 },
        die:    { start: 10, end: 12, duration: 2.60 }
      } },
    archer: { enabled: true, sides: ['us'],
      sheet: 'assets/frames/archer/frames.png', frameWidth: 512, frameHeight: 512,
      fig: { top: 49, bottom: 478, cx: 238 },
      animations: {
        idle:   { start: 0,  end: 0,  duration: 2.67 },
        walk:   { start: 1,  end: 6,  duration: 1.80 },
        attack: { start: 7,  end: 9,  duration: 1.67, hitAt: 0.60, windupEnd: 0.60 }, // الرامي 1.67 = attackTime المعتمد في data/units.js (DPS الحي 15 ÷ 1.67 = 9.0 — لا 6.0، إصلاح 04:06) — إصلاح 02:56 (كانت 2.00 خارج المدى 1.33–1.67)
        mine:   { start: 7,  end: 9,  duration: 2.33 },
        die:    { start: 10, end: 12, duration: 2.60 }
      } },
    spearton: { enabled: true, sides: ['us'],
      sheet: 'assets/frames/spearton/frames.png', frameWidth: 512, frameHeight: 512,
      fig: { top: 24, bottom: 481, cx: 245 },
      animations: {
        idle:   { start: 0,  end: 0,  duration: 2.67 },
        walk:   { start: 1,  end: 6,  duration: 1.80 },
        attack: { start: 7,  end: 9,  duration: 1.67, hitAt: 0.55, windupEnd: 0.55 },
        mine:   { start: 7,  end: 9,  duration: 2.33 },
        die:    { start: 10, end: 12, duration: 2.60 }
      } },
    horseman: { enabled: true, sides: ['us'],
      sheet: 'assets/frames/horseman/frames.png', frameWidth: 512, frameHeight: 512,
      fig: { top: 26, bottom: 492, cx: 256 },
      animations: {
        idle:   { start: 0,  end: 0,  duration: 2.67 },
        walk:   { start: 1,  end: 6,  duration: 1.80 },
        attack: { start: 7,  end: 9,  duration: 1.50, hitAt: 0.40, windupEnd: 0.40 },
        mine:   { start: 7,  end: 9,  duration: 2.33 },
        die:    { start: 10, end: 12, duration: 2.60 }
      } },
    'standard-bearer': { enabled: true, sides: ['us'],
      sheet: 'assets/frames/standard-bearer/frames.png', frameWidth: 512, frameHeight: 512,
      fig: { top: 17, bottom: 483, cx: 243 },
      animations: {
        idle:   { start: 0,  end: 0,  duration: 2.67 },
        walk:   { start: 1,  end: 6,  duration: 1.80 },
        attack: { start: 7,  end: 9,  duration: 1.50, hitAt: 0.50, windupEnd: 0.50 },
        mine:   { start: 7,  end: 9,  duration: 2.33 },
        die:    { start: 10, end: 12, duration: 2.60 }
      } }
  };
  // القادة: ورقة بإطارين فقط (0 وقوف، 1 هجوم) — بلا مشي (المشي بتحريك الموضع فقط)
  // وبلا موت (dieByCode: سقوط وتلاشٍ بالكود كالـ SVG).
  // القسطنطينية غائب عمداً: إطاراته الحالية فيها صلبان، والنسخة بلا صلبان بلا قناة ألفا —
  // يستخدم SVG مؤقتاً حتى تصل نسخة شفافة بلا صلبان.
  TF.LEADER_FRAMES = {
    enabled: true,
    leaders: {
      fares: { sheet: 'assets/frames/leaders/fares/frames.png', frameWidth: 512, frameHeight: 512,
        fig: { top: 22, bottom: 493, cx: 276.5 }, dieByCode: true,
        animations: {
          idle: { start: 0, end: 0, duration: 2.67 },
          walk: { start: 0, end: 0, duration: 1.80 },
          attack: { start: 1, end: 1, duration: 1.50, hitAt: 0.45, windupEnd: 0.45 },
          mine: { start: 0, end: 0, duration: 2.33 }
        } },
      room: { sheet: 'assets/frames/leaders/room/frames.png', frameWidth: 512, frameHeight: 512,
        fig: { top: 36, bottom: 483, cx: 238.5 }, dieByCode: true,
        animations: {
          idle: { start: 0, end: 0, duration: 2.67 },
          walk: { start: 0, end: 0, duration: 1.80 },
          attack: { start: 1, end: 1, duration: 1.50, hitAt: 0.50, windupEnd: 0.50 },
          mine: { start: 0, end: 0, duration: 2.33 }
        } },
      misr: { sheet: 'assets/frames/leaders/misr/frames.png', frameWidth: 512, frameHeight: 512,
        fig: { top: 46, bottom: 476, cx: 252 }, dieByCode: true,
        animations: {
          idle: { start: 0, end: 0, duration: 2.67 },
          walk: { start: 0, end: 0, duration: 1.80 },
          attack: { start: 1, end: 1, duration: 1.33, hitAt: 0.40, windupEnd: 0.40 }, // (ت-1، إصلاح 04:52) كانت 1.50 مقابل attackTime الحي 1.33 في regions.js — وحّدت معه
          mine: { start: 0, end: 0, duration: 2.33 }
        } }
    }
  };
  // hitAt (م-2، إصلاح 04:06): لحظة الإصابة كنسبة من مدة الهجوم — مختلفة
  // باختلاف السلاح، لا 0.45 موحدة: العامل 0.50 (أرجحة المعول)، المبارز 0.45
  // (ضربة السيف)، الرامي 0.60 (إطلاق السهم بعد الشدّ)، الرمّاح 0.55 (امتداد
  // الطعنة)، الفارس 0.40 (صدمة الرمح في أول الاندفاع)، حامل الراية 0.50،
  // والقادة: فارس 0.45 / روم 0.50 / مصر 0.40. هذه قيم تقديرية حسب السلاح —
  // تُضبط بمشاهدة إطارات الهجوم الثلاثة في أول تشغيل حي.
  // وكانت hitAt قبل هذا الإصلاح زخرفية لا يقرأها أي كود (الضرر مربوط بـ 0.45
  // ثابت في unitAttack)؛ الآن يقرأها TF.attackHitAt في battle/units.js.
  TF.attackHitAt = function (type, leaderId) {
    var cfg = null;
    if (type === 'leader' && TF.LEADER_FRAMES && TF.LEADER_FRAMES.leaders) cfg = TF.LEADER_FRAMES.leaders[leaderId];
    else if (TF.FRAMES) cfg = TF.FRAMES[type];
    if (cfg && cfg.animations && cfg.animations.attack && typeof cfg.animations.attack.hitAt === 'number') return cfg.animations.attack.hitAt;
    return 0.45;
  };
  // windupEnd (إصلاح 0847، §5): نهاية طور التهيئة البصري — منفصل عن hitAt
  // (لحظة الضرر). كان hitAt يخدم اللحظتين معاً فلا يمكن تصحيح إحداهما دون
  // كسر الأخرى. القيم الآن = hitAt الحالية (بلا تغيير سلوك)؛ تصحيح القيم
  // (مبارز 0.45/0.75، رمّاح 0.30/0.52، رامٍ 0.30/0.32...) خطوة لاحقة.
  // الغائب = hitAt (توافق مع تهيئات بلا windupEnd).
  TF.attackWindupEnd = function (type, leaderId) {
    var cfg = null;
    if (type === 'leader' && TF.LEADER_FRAMES && TF.LEADER_FRAMES.leaders) cfg = TF.LEADER_FRAMES.leaders[leaderId];
    else if (TF.FRAMES) cfg = TF.FRAMES[type];
    if (cfg && cfg.animations && cfg.animations.attack && typeof cfg.animations.attack.windupEnd === 'number') return cfg.animations.attack.windupEnd;
    return TF.attackHitAt(type, leaderId);
  };
})();
