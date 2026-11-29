// الوحدات والترقيات وأفعال الدعم — الأرقام أدناه من النظام القديم للتوازن
// (صحة/ضرر كما في الكود الحي)، لا من وثيقة التوازن §1 الجديدة:
// الوثيقة نفسها (docs/design-balance.md:5) تقول إنها وُحّدت على النظام الجديد
// وإن «الكود الحي ما زال على النظام القديم في معظم جداوله»، والقرار الجذري
// (قرار علي #1: النظام الجديد أم القديم؟) ما زال مفتوحاً — فلا يُبنى على رأس
// هذا الملف أي ادعاء بأن الأرقام «من §1 الجديدة» أو «معتمدة» من الوثيقة.
// أمثلة التناقض الموثقة (كود حي مقابل وثيقة جديدة): المبارز ضرر 20 مقابل 8،
// الرامي ضرر 15 مقابل 10، الرمّاح ضرر 30 مقابل 10، الفارس ضرر 80 مقابل 25.
// الرامي: DPS الحي = 15 ÷ 1.67 = 9.0 (لا 6.0 — انظر تعليق frames.js:42).
// السرعات في الوثيقة بالبكسل/ثانية (نظام واحد — لا متر/ثانية)؛ المدى بالمتر.
// PX_PER_M = بكسل لكل متر (عرض الساحة 5280 بكسل ÷ 60 م = 88)
// نظام الضرر الموحّد — صحة + ضرر؛ عدد الضربات = الصحة ÷ ضرر المهاجم، يُقرَّب للأعلى:
// الصحة: العامل 100، المبارز 80، الرامي 70، الرمّاح 400، الفارس 450، حامل الراية 1000، القادة 1500/1200/1800/2500.
// الضرر/هجمة: العامل 5، المبارز 20، الرامي 15، الرمّاح 30 (+رمية رمح 100 للذكاء الاصطناعي / 200 للتحكم المباشر)، الفارس 80، حامل الراية 10، القادة 40/30/35/50.
// الراية تبقى بنظام الصحة 500–8000؛ dmg أدناه هو الضرر ضد الراية أيضاً.
(function () {
  'use strict';
  window.TF = window.TF || {};
  var PX = 88;
  TF.PX_PER_M = PX;
  TF.BATTLEFIELD_W = 5280;          // 2.75 × 1920
  TF.GROUND_Y = 900;                // خط الأرض
  TF.SOLDIER_H = 260;               // ارتفاع الجندي ≈ ربع ارتفاع الشاشة (1080)
  TF.PLAYER_BANNER_HP = 1200;
  TF.POP_CAP = 50;
  TF.START_GOLD = 450;            // يكفي 3 عمال بالضبط — الافتتاحية: 4 عمال قبل الدقيقة الأولى (انظر §2)
  TF.GOLD_SPOTS = 4;
  TF.MINERS_PER_SPOT = 2;
  TF.BAG_CAP = 100;
  TF.MINE_RATE = 5;                 // ذهب/ث لكل عامل (كان 0.5 — اقتصاد مكسور: أول مبارز بعد 7+ دقائق)
  // لا نظام «عادي/صعب/مستحيل» منفصل بعد الآن — الصعوبة مستويات 1–5 حسب ترتيب المنطقة (انظر regions.js)

  TF.UNITS = {
    miner: { id: 'miner', name: 'العامل', cost: 150, hp: 100, dmg: 5, attackTime: 1.5, rangeM: 0.8, speedPx: 60, pop: 1, trainTime: 3, voice: 'miner-to-mine', tex: 'unit-miner', art: 'units/miner/miner-full.svg', cry: 'إلى المنجم!' },
    swordwrath: { id: 'swordwrath', name: 'المبارز', cost: 125, hp: 80, dmg: 20, attackTime: 1.33, rangeM: 1.0, speedPx: 140, pop: 1, trainTime: 5, voice: 'allahu-akbar', tex: 'unit-swordwrath', art: 'units/swordwrath/swordwrath-full.svg', cry: 'الله أكبر!' },
    archer: { id: 'archer', name: 'الرامي', cost: 300, hp: 70, dmg: 15, attackTime: 1.67, rangeM: 8, speedPx: 100, pop: 1, trainTime: 8, voice: 'archers-fire', tex: 'unit-archer', art: 'units/archer/archer-full.svg', cry: 'ارموا!' },
    spearton: { id: 'spearton', name: 'الرمّاح', cost: 500, hp: 400, dmg: 30, attackTime: 1.67, rangeM: 1.6, speedPx: 80, pop: 2, trainTime: 12, voice: 'spearton-hold', tex: 'unit-spearton', art: 'units/spearton/spearton-full.svg', cry: 'اثبتوا! صفاً واحداً!' },
    horseman: { id: 'horseman', name: 'الفارس', cost: 1200, hp: 450, dmg: 80, attackTime: 1.5, rangeM: 1.5, speedPx: 260, pop: 5, trainTime: 20, voice: 'horseman-charge', tex: 'unit-horseman', art: 'units/horseman/horseman-full.svg', cry: 'هجوم!' },
    'standard-bearer': { id: 'standard-bearer', name: 'حامل الراية', cost: 1500, hp: 1000, dmg: 10, attackTime: 1.5, rangeM: 1.0, speedPx: 70, pop: 4, trainTime: 25, voice: 'standard-bearer', tex: 'unit-standard-bearer', art: 'units/standard-bearer/standard-bearer-full.svg', cry: 'الراية مرفوعة! لا إله إلا الله!' }
  };
  // عدد الضربات اللازمة لقتل وحدة = صحتها ÷ ضرر المهاجم (يُقرَّب للأعلى)
  TF.hitsToKill = function (targetHp, attackerDmg) { return Math.max(1, Math.ceil(targetHp / Math.max(1, attackerDmg))); };
  // قوة رمية الرمح وشحنة الفارس (ضرر مباشر)
  TF.SPEAR_THROW_DMG = 100; TF.CHARGE_DMG = 80;
  TF.UNIT_ORDER = ['miner', 'swordwrath', 'archer', 'spearton', 'horseman', 'standard-bearer'];
  // ترتيب الأنواع في التشكيل: رمّاح ومبارزون أماماً، رماة خلفاً (العمال خارج الصفوف)
  TF.FORMATION_TYPE_ORDER = { spearton: 0, swordwrath: 1, horseman: 2, leader: 3, 'standard-bearer': 4, archer: 5 };
  TF.FORMATION_ROW_SIZE = 4;        // 4 وحدات في الصف
  TF.FORMATION_ROW_GAP = 95;        // المسافة بين الصفوف (بكسل)
  TF.FORMATION_COL_GAP = 62;        // التباعد العمقي داخل الصف (بكسل)
  // سرعة المرساة (بكسل/ث — delta time، لا بعدد الإطارات):
  // هجوم 120 = +2 لكل إطار على 60 إطار/ث في الصيغة القديمة؛ تحصّن 360 = 3× (6 مقابل 2 قديماً)
  TF.ANCHOR_ATTACK_SPEED = 120;
  TF.ANCHOR_FORTIFY_SPEED = 360;
  // ح-2: المرساة لا تتجاوز أبطأ وحدة قتالية حية (تُحسب في Battle.updateAnchors)،
  // والوحدة المتخلفة أكثر من 150 بكسلاً عن موقع صفها تسرع ×1.5 حتى تلحق
  // (TF.ANCHOR_CATCHUP_LAG / TF.ANCHOR_CATCHUP_MULT في battle/units.js) —
  // فلا يصل المبارزون وحدهم إلى أول اشتباك بينما الرمّاح وحامل الراية خلفهم.
  TF.TUTORIAL_ATTACK_AFTER_S = 60; // ح-3: عدو الحجاز التعليمي يتقدم بعد 60 ث إن لم يهاجم اللاعب
  TF.ANCHOR_CATCHUP_LAG = 150;
  TF.ANCHOR_CATCHUP_MULT = 1.5;
  // (م-2، إصلاح 04:52) تخلف بعيد (> 500 بكسل — تعزيز متأخر أثناء الهجوم): لحاق ×2.5 حتى يلتحق بالصف
  TF.ANCHOR_CATCHUP_FAR_LAG = 500;
  TF.ANCHOR_CATCHUP_FAR_MULT = 2.5;
  // (م-1، إصلاح 05:41) ظهور التعزيز قرب الصف: يُمسَك الصف بوحدة قتالية حية
  // على بعد 600 بكسل من المرساة، ولا يظهر التعزيز أقرب من 300 بكسل لأي عدو حي
  TF.SPAWN_FRONT_HOLD_PX = 600;
  TF.SPAWN_SAFE_DIST_PX = 300;
  // ح-4: جدار درع العدو — أقصى مدة مرفوعاً 8 ث، ويُنزَّل إن ابتعد العدو
  // أكثر من 400 بكسل لمدة ثانيتين (تُطبَّق في battle/ai.js).
  TF.SHIELD_WALL_MAX_S = 8;
  TF.SHIELD_WALL_CLEAR_S = 2;
  TF.SHIELD_WALL_CLEAR_RANGE = 400;

  // إحصائيات وحدة بعد تطبيق الترقيات المشتراة (نظام الضربات: hits = ضربات سيف لقتلها)
  TF.unitStats = function (unitId) {
    var base = TF.UNITS[unitId], s = TF.State.get();
    var st = { hp: base.hp, dmg: base.dmg, speedPx: base.speedPx, attackTime: base.attackTime, trainTime: base.trainTime, mineRate: TF.MINE_RATE, bagCap: TF.BAG_CAP, rangeM: base.rangeM, shieldWall: 0.50, spearThrow: unitId === 'spearton' ? TF.SPEAR_THROW_DMG : 0 };
    function lvl(line) { return TF.State.upgradeLevel(unitId, line); }
    if (unitId === 'miner') {
      st.mineRate = TF.MINE_RATE * (1 + 0.25 * lvl('pickaxe'));
      st.bagCap = [TF.BAG_CAP, 125, 150, 200][lvl('bag')];
    }
    if (unitId === 'swordwrath') {
      st.dmg += 2 * lvl('sword'); st.hp += 20 * lvl('armor'); st.speedPx *= (1 + 0.10 * lvl('boots'));
    }
    if (unitId === 'archer') {
      st.dmg += 3 * lvl('bow'); st.attackTime -= 0.12 * lvl('quiver'); st.hp += 15 * lvl('lightarmor');
    }
    if (unitId === 'spearton') {
      st.hp += 50 * lvl('helmet'); st.shieldWall = 0.50 + 0.05 * lvl('shield'); st.dmg += 3 * lvl('spear');
      if (lvl('spear') === 3) st.spearThrow += 50;
    }
    if (unitId === 'horseman') {
      st.dmg += 5 * lvl('lance'); st.hp += 40 * lvl('horsearmor');
    }
    if (unitId === 'standard-bearer') {
      st.hp += 50 * lvl('shield2'); st.auraRangeM = 5 + lvl('staff'); st.auraHeal = 2 + (lvl('staff') === 3 ? 1 : 0); // صحة/ث تستعيدها الهالة
    }
    if (unitId !== 'standard-bearer') { st.auraRangeM = 5; st.auraHeal = 2; }
    return st;
  };
  // (حُذفت TF.bannerIncome الميتة — الدخل يُحسب في economy.js عبر bannerIncomeLvl)
  // هالة حامل الراية (المعنويات): +20% ضرر و+15% سرعة للوحدات القريبة — مع الشفاء +2 صحة/ث (انظر unitStats)
  // قيم النظام القديم الحي؛ الوثائق +15%/+10% (قرار #1)، والنطاق هنا 5م × 88 = 440 بكسل مقابل 200 في الوثائق (قرار #10)
  TF.AURA_DMG_MULT = 1.2;
  TF.AURA_SPEED_MULT = 1.15;
  TF.playerBannerHp = function () { return TF.PLAYER_BANNER_HP + 500 * TF.State.upgradeLevel('banner', 'hp'); }; // ترقية صحة الراية: +500 لكل مستوى
  // نجوم إنجاز النصر (م-5 — معيار مقترح من الناقد، يُغيَّر في مكان واحد بقرار علي):
  // من نسبة صحة رايتنا المتبقية عند النصر: 3 نجوم إن بقي الثلثان فأكثر، نجمتان إن بقي الثلث فأكثر، وإلا نجمة واحدة
  TF.starsFor = function (bannerHpFrac) { return bannerHpFrac >= 2 / 3 ? 3 : bannerHpFrac >= 1 / 3 ? 2 : 1; };
  TF.UPGRADE_COST = [0, 50, 150, 300]; // سعر المستوى التالي (المستوى 1 = 50، 2 = 150، 3 = 300)

  // خطوط الترقيات — §6 (15 خط وحدات + دخل الراية)
  TF.UPGRADE_LINES = [
    { unit: 'miner', line: 'pickaxe', name: 'المعول', desc: 'سرعة تعدين +25% لكل مستوى' },
    { unit: 'miner', line: 'bag', name: 'الكيس', desc: 'سعة الكيس 125 / 150 / 200' },
    { unit: 'swordwrath', line: 'sword', name: 'السيف', desc: 'ضرر +2 لكل مستوى' },
    { unit: 'swordwrath', line: 'armor', name: 'الدرع الجلدي', desc: 'صحة +20 لكل مستوى' },
    { unit: 'swordwrath', line: 'boots', name: 'الحذاء', desc: 'سرعة +10% لكل مستوى' },
    { unit: 'archer', line: 'bow', name: 'القوس', desc: 'ضرر +3 لكل مستوى' },
    { unit: 'archer', line: 'quiver', name: 'الجعبة', desc: 'هجوم أسرع لكل مستوى' },
    { unit: 'archer', line: 'lightarmor', name: 'الدرع الخفيف', desc: 'صحة +15 لكل مستوى' },
    { unit: 'spearton', line: 'helmet', name: 'الخوذة', desc: 'صحة +50 لكل مستوى' },
    { unit: 'spearton', line: 'shield', name: 'الدرع', desc: 'جدار الدرع أقوى لكل مستوى' },
    { unit: 'spearton', line: 'spear', name: 'الرمح', desc: 'ضرر +3 لكل مستوى' },
    { unit: 'horseman', line: 'lance', name: 'الرمح', desc: 'ضرر +5 لكل مستوى' },
    { unit: 'horseman', line: 'horsearmor', name: 'درع الحصان', desc: 'صحة +40 لكل مستوى' },
    { unit: 'standard-bearer', line: 'staff', name: 'السارية', desc: 'نطاق الهالة أوسع لكل مستوى' },
    { unit: 'standard-bearer', line: 'shield2', name: 'الدرع', desc: 'صحة +50 لكل مستوى' },
    { unit: 'banner', line: 'income', name: 'دخل الراية', desc: '+5 ذهب/ث لكل مستوى' },
    { unit: 'banner', line: 'hp', name: 'صحة الراية', desc: '+500 صحة لكل مستوى' }
  ];

  // أفعال الدعم — §7: سعر بالدنانير، مرة واحدة، فعلان كحد أقصى في المعركة
  // الأوصاف أدناه هي سلوك الكود الحي (النظام القديم)؛ الوثائق الثلاث تختلف في ثلاثة مواضع — توحيدها قرارات مفتوحة لعلي:
  // المدد: الوثائق 2+2 مع رفض كامل عند امتلاء السكان (قرار #5)؛ الحماسة: الوثائق 30 ث تسريع تدريب فقط بلا سرعة (قرار #6)؛
  // الطبابة: الوثائق +50 صحة ثابتة لكل وحدة، والكود +50% من القصوى (قرار #8). الأسعار الأربعة 20/30/80/15 ثابتة في كل المصادر.
  TF.SUPPORT = {
    nafir: { id: 'nafir', name: 'النفير', price: 20, icon: 'support-nafir', desc: 'سرعة هجوم الجيش +50% لمدة 10 ث' },
    tibabba: { id: 'tibabba', name: 'الطبابة', price: 30, icon: 'support-tibabah', desc: 'شفاء تدريجي للوحدات خلال 10 ث' },
    madad: { id: 'madad', name: 'المدد', price: 80, icon: 'support-reinforcements', desc: '3 مبارزين + 2 رماة مجاناً — تُحسب في سقف السكان' },
    hamasa: { id: 'hamasa', name: 'حماسة الراية', price: 15, icon: 'support-banner', desc: 'تدريب أسرع 50% + سرعة +20% لمدة 20 ث' }
  };
  // خطوط الترقيات هي المعدات نفسها: كل خط = قطعة معدات باسم وسعر ومستوى
  // (بلا نظام جديد وبلا تغيير في الأسعار 50/150/300 ولا في الآثار)
  // اسم القطعة يتحسن مع المستوى: 1 خشبي/جلدي، 2 حديد، 3 فولاذ
  TF.GEAR_NAMES = {
    'miner:pickaxe': ['معول خشبي', 'معول حديد', 'معول فولاذ'],
    'miner:bag': ['كيس قماش', 'كيس جلد', 'كيس جلد مقوّى'],
    'swordwrath:sword': ['سيف خشبي', 'سيف حديد', 'سيف فولاذ'],
    'swordwrath:armor': ['درع جلد', 'درع حديد', 'درع فولاذ'],
    'swordwrath:boots': ['حذاء قماش', 'حذاء جلد', 'حذاء حديد'],
    'archer:bow': ['قوس خشبي', 'قوس حديد', 'قوس فولاذ'],
    'archer:quiver': ['جعبة قماش', 'جعبة جلد', 'جعبة حديد'],
    'archer:lightarmor': ['درع جلد', 'درع حديد', 'درع فولاذ'],
    'spearton:helmet': ['خوذة جلد', 'خوذة حديد', 'خوذة فولاذ'],
    'spearton:shield': ['درع خشبي', 'درع حديد', 'درع فولاذ'],
    'spearton:spear': ['رمح خشبي', 'رمح حديد', 'رمح فولاذ'],
    'horseman:lance': ['رمح خشبي', 'رمح حديد', 'رمح فولاذ'],
    'horseman:horsearmor': ['درع حصان جلد', 'درع حصان حديد', 'درع حصان فولاذ'],
    'standard-bearer:staff': ['سارية خشبية', 'سارية حديد', 'سارية فولاذ'],
    'standard-bearer:shield2': ['درع جلد', 'درع حديد', 'درع فولاذ'],
    'banner:income': ['صندوق تموين', 'صندوق تموين حديد', 'صندوق تموين فولاذ'],
    'banner:hp': ['أساس حجري', 'أساس حديد', 'أساس فولاذ']
  };
  // اسم قطعة المعدات عند مستوى معين (1..3) — أو اسم المستوى التالي عند الشراء
  TF.gearName = function (unitId, line, level) {
    var names = TF.GEAR_NAMES[unitId + ':' + line];
    if (!names) return '';
    return names[Math.max(0, Math.min(2, level - 1))];
  };
  TF.SUPPORT_MAX = 2;
  // أشكال بديلة تجميلية — 200 دينار للشكل الواحد، بلا أي ميزة قتالية (تُطبَّق كتلوين على رسم الوحدة)
  TF.SKINS = {
    miner: { name: 'عباءة خضراء', tint: 0x2e5d33 },
    swordwrath: { name: 'عباءة خضراء', tint: 0x2e5d33 },
    archer: { name: 'عباءة زرقاء', tint: 0x2b4a6b },
    spearton: { name: 'عباءة زرقاء', tint: 0x2b4a6b },
    horseman: { name: 'عباءة حمراء داكنة', tint: 0x6b2b2b },
    'standard-bearer': { name: 'عباءة ذهبية', tint: 0x8a6d1f }
  };
  TF.SKIN_PRICE = 200;
})();
