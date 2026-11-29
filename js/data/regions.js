// المناطق الـ 26 — النظام المعتمد من علي 2026-11-29
// ترتيب الحملة خطي 1–26 (يفتح التالي بالفوز بسابقه) بخمسة مستويات صعوبة ثابتة:
//  المستوى 1 سهل (1–5): عدو +0%، راية 500، ذهب ×1، تدريب بطيء — نجمة واحدة
//  المستوى 2 عادي (6–10): عدو +10% صحة، راية 1000، ذهب ×1.2 — نجمة واحدة (بلاد فارس فيها قائد)
//  المستوى 3 صعب (11–15): عدو +20% صحة وضرر، راية 2000، ذهب ×1.5، تدريب أسرع — نجمتان
//  المستوى 4 أصعب (16–20): عدو +35%، راية 4000، ذهب ×1.8 — نجمتان (مصر فيها قائد)
//  المستوى 5 الأصعب (21–26): عدو +50%، راية 8000، ذهب ×2، تدريب الأسرع — 3 نجوم (الروم والقسطنطينية فيهما قائد)
// ترتيب الحملة النهائي الواحد (المسار الرئيسي + الفروع بعد المنطقة المجاورة لها؛ القسطنطينية #26 أخيراً):
//  الحجاز، اليمن، نجد، الشام، عُمان، البحرين، العراق، الجزيرة، بلاد فارس، أرمينية، خراسان، أذربيجان، ما وراء النهر، بلاد الترك، السند، الهند، مصر، بلاد النوبة، الحبشة، إفريقية، المغرب، قبرص، الأندلس، صقلية، بلاد الروم، القسطنطينية.
// كل أرض فيها 3 معارك متتالية: الفوز بالمعركة 3 يفتح الأرض ويحرّر التالية.
//  المعركة 2: +15% صحة وضرر للعدو، +500 راية، ذهب العدو ×1.2
//  المعركة 3: +30% صحة وضرر، +1000 راية، ذهب العدو ×1.4
// مكافأة الدنانير (معتمدة 2026-11-29): الفوز بالمعركة 1 = +50، المعركة 2 = +75، فتح الأرض (المعركة 3) = +150.
// مكافأة المنطقة الكاملة = 275 ديناراً؛ الحملة كاملة ≈ 8,300 (7,150 معارك + 500 مكافآت فروع + 550 قتل قادة + 100 دنانير بداية).
(function () {
  'use strict';
  window.TF = window.TF || {};
  var TIERS = {
    1: { name: 'سهل', stars: 1, hpBonus: 0, dmgBonus: 0, bannerHp: 500, goldMult: 1.0, trainFactor: 1.5 },
    2: { name: 'عادي', stars: 1, hpBonus: 0.10, dmgBonus: 0, bannerHp: 1000, goldMult: 1.2, trainFactor: 1.3 },
    3: { name: 'صعب', stars: 2, hpBonus: 0.20, dmgBonus: 0.20, bannerHp: 2000, goldMult: 1.5, trainFactor: 1.1 },
    4: { name: 'أصعب', stars: 2, hpBonus: 0.35, dmgBonus: 0.35, bannerHp: 4000, goldMult: 1.8, trainFactor: 0.9 },
    5: { name: 'الأصعب', stars: 3, hpBonus: 0.50, dmgBonus: 0.50, bannerHp: 8000, goldMult: 2.0, trainFactor: 0.7 }
  };
  TF.TIERS = TIERS;
  TF.BATTLE_DINARS = [50, 75, 150]; // دنانير الفوز بالمعركة 1 / 2 / 3 (فتح الأرض)
  // دنانير الصمود: 10 للموجة 1 ثم +5 لكل موجة (الموجة 10 = 55) + مكافآت المحطات 50/100/200 عند 5/10/15
  TF.survivalWaveDinars = function (n) { return 10 + 5 * (n - 1); };
  TF.TOURNAMENT_WIN_DINARS = 500;  // الفوز بالبطولة (الأدوار: 100/150/200 ثم 500 للنهائي)
  // خصوم البطولة (وثيقة §8.2 — خصم كل دور من منطقة بالمستوى المقابل):
  // دور الـ 16 = المستوى 2 (البحرين)، ربع النهائي = 3 (خراسان)، نصف النهائي = 4 (الهند)، النهائي = 5 (المغرب)
  TF.TOURNAMENT_OPPONENTS = { 1: 'bahrain', 2: 'khurasan', 3: 'hind', 4: 'maghreb' };
  TF.tournamentOpponent = function (round) { return TF.TOURNAMENT_OPPONENTS[round] || 'bahrain'; };
  // battle: 1..3 — تصاعد داخل الأرض الواحدة
  TF.BATTLE_BONUS = {
    1: { hpBonus: 0, dmgBonus: 0, bannerHp: 0, goldMult: 1.0 },
    2: { hpBonus: 0.15, dmgBonus: 0.15, bannerHp: 500, goldMult: 1.2 },
    3: { hpBonus: 0.30, dmgBonus: 0.30, bannerHp: 1000, goldMult: 1.4 }
  };
  // order, id, name, emblem, bf(مجلد الخلفية العربي), enemy(مجلد العدو), x,y على الخريطة,
  // tier, leader, unlocks, opening (جيش العدو الافتتاحي), aiKey (مفتاح صورة AI للخلفية)
  // لا عمود مكافأة دنانير هنا — المكافأة الواحدة النهائية: المعركة 1 = 50، المعركة 2 = 75، فتح الأرض = 150 (انظر §9)
  var D = [
    [1, 'hijaz', 'الحجاز', 'hijaz', 'الحجاز', 'hijaz', 852, 685, 1, null, 'unit:miner+unit:swordwrath', [['miner', 1]], 'hijaz'],
    [2, 'yemen', 'اليمن', 'yemen', 'اليمن', 'yemen', 918, 895, 1, null, 'support:nafir', [['swordwrath', 2]], 'yemen'],
    [3, 'najd', 'نجد', 'najd', 'نجد', 'najd', 1002, 721, 1, null, 'support:tibabba', [['swordwrath', 2]], 'najd'],
    [4, 'sham', 'الشام', 'sham', 'الشام', 'sham', 834, 445, 1, null, 'unit:archer', [['swordwrath', 2], ['archer', 1]], 'sham'],
    [5, 'oman', 'عُمان', 'oman', 'عُمان', 'oman', 1158, 805, 1, null, 'support:madad', [['swordwrath', 2], ['archer', 1]], 'oman'],
    [6, 'bahrain', 'البحرين', 'bahrain', 'البحرين', 'bahrain', 1094, 639, 2, null, 'support:hamasa', [['swordwrath', 2]], 'bahrain'],
    [7, 'iraq', 'العراق', 'iraq', 'العراق', 'iraq', 1050, 565, 2, null, 'unit:spearton', [['swordwrath', 3], ['archer', 1]], 'iraq'],
    [8, 'jazira', 'الجزيرة', 'jazira', 'الجزيرة', 'jazira', 948, 481, 2, null, 'dinars:100', [['swordwrath', 3], ['archer', 1]], 'jazira'],
    [9, 'fares', 'بلاد فارس', 'persia', 'بلاد فارس', 'fares', 1206, 541, 2, 'fares', 'unit:horseman', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'persia'],
    [10, 'armenia', 'أرمينية', 'armenia', 'أرمينية', 'armenia', 1146, 319, 2, null, 'upgrade', [['swordwrath', 3], ['archer', 2]], 'armenia'],
    [11, 'khurasan', 'خراسان', 'khurasan', 'خراسان', 'khurasan', 1368, 433, 3, null, 'upgrade', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'khurasan'],
    [12, 'azerbaijan', 'أذربيجان', 'azerbaijan', 'أذربيجان', 'azerbaijan', 1254, 313, 3, null, 'upgrade', [['swordwrath', 3], ['archer', 1], ['spearton', 1]], 'azerbaijan'],
    [13, 'transoxiana', 'ما وراء النهر', 'transoxiana', 'ما وراء النهر', 'transoxiana', 1464, 276, 3, null, 'upgrade', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'transoxiana'],
    [14, 'turk', 'بلاد الترك', 'turks', 'بلاد الترك', 'turk', 1596, 187, 3, null, 'upgrade', [['swordwrath', 4], ['archer', 2]], 'turk'],
    [15, 'sind', 'السند', 'sindh', 'السند', 'sind', 1482, 601, 3, null, 'upgrade', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'sindh'],
    [16, 'hind', 'الهند', 'india', 'الهند', 'hind', 1650, 787, 4, null, 'upgrade', [['swordwrath', 4], ['archer', 2], ['spearton', 1]], 'hind'],
    [17, 'misr', 'مصر', 'egypt', 'مصر', 'misr', 702, 571, 4, 'misr', 'unit:standard-bearer', [['swordwrath', 4], ['archer', 2], ['spearton', 1]], 'egypt'],
    [18, 'nubia', 'بلاد النوبة', 'nubia', 'بلاد النوبة', 'nubia', 684, 739, 4, null, 'dinars:100', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'nubia'],
    [19, 'habasha', 'الحبشة', 'abyssinia', 'الحبشة', 'habasha', 672, 907, 4, null, 'dinars:100', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'abyssinia'],
    [20, 'ifriqiya', 'إفريقية', 'ifriqiya', 'إفريقية', 'ifriqiya', 444, 535, 4, null, 'upgrade', [['swordwrath', 4], ['archer', 2], ['spearton', 1]], 'ifriqiya'],
    [21, 'maghreb', 'المغرب', 'maghreb', 'المغرب', 'maghreb', 228, 523, 5, null, 'upgrade', [['swordwrath', 4], ['archer', 2], ['spearton', 2]], 'maghreb'],
    [22, 'cyprus', 'قبرص', 'cyprus', 'قبرص', 'cyprus', 804, 335, 5, null, 'dinars:100', [['swordwrath', 3], ['archer', 2], ['spearton', 1]], 'cyprus'],
    [23, 'andalus', 'الأندلس', 'andalus', 'الأندلس', 'andalus', 180, 331, 5, null, 'upgrade', [['swordwrath', 4], ['archer', 3], ['spearton', 2]], 'andalus'],
    [24, 'sicily', 'صقلية', 'sicily', 'صقلية', 'sicily', 432, 403, 5, null, 'dinars:100', [['swordwrath', 4], ['archer', 2], ['spearton', 1]], 'sicily'],
    [25, 'room', 'بلاد الروم', 'rome', 'بلاد الروم', 'room', 1020, 295, 5, 'room', 'upgrade', [['swordwrath', 4], ['archer', 3], ['spearton', 2], ['horseman', 1]], 'room'],
    [26, 'constantinople', 'القسطنطينية', 'constantinople', 'القسطنطينية', 'constantinople', 942, 209, 5, 'constantinople', 'title', [['swordwrath', 5], ['archer', 3], ['spearton', 2], ['horseman', 1]], 'constantinople'],
  
  ];
  window.TF.REGIONS = D.map(function (r) {
    return {
      order: r[0], id: r[1], name: r[2], emblem: r[3], bf: r[4], enemy: r[5],
      x: r[6], y: r[7], tier: r[8], leader: r[9], unlocks: r[10],
      opening: r[11], aiKey: r[12],
      tierInfo: TIERS[r[8]],
      ambient: (r[1] === 'oman' || r[1] === 'bahrain' || r[1] === 'cyprus' || r[1] === 'sicily' || r[1] === 'maghreb' || r[1] === 'sind') ? 'sea-waves'
        : (r[1] === 'hijaz' || r[1] === 'najd' || r[1] === 'jazira' || r[1] === 'misr' || r[1] === 'nubia' || r[1] === 'azerbaijan' || r[1] === 'turk') ? 'desert-wind' : 'birds-dawn'
    };
  });
  window.TF.REGION_ORDER = window.TF.REGIONS.map(function (r) { return r.id; });
  window.TF.regionById = function (id) {
    for (var i = 0; i < window.TF.REGIONS.length; i++) if (window.TF.REGIONS[i].id === id) return window.TF.REGIONS[i];
    return window.TF.REGIONS[0];
  };
  // إحصائيات العدو لمعركة معينة (1..3) في أرض معينة
  window.TF.enemyStatsFor = function (regionId, battleNo) {
    var r = window.TF.regionById(regionId), t = r.tierInfo, b = TF.BATTLE_BONUS[battleNo] || TF.BATTLE_BONUS[1];
    return {
      hpBonus: t.hpBonus + b.hpBonus,
      dmgBonus: t.dmgBonus + b.dmgBonus,
      bannerHp: t.bannerHp + b.bannerHp,
      goldMult: t.goldMult * b.goldMult,
      trainFactor: t.trainFactor,
      tier: r.tier, stars: t.stars, tierName: t.name
    };
  };
  // مفتوحة (فتحها الفوز بالمعركة 3)؟ — الحجاز مفتوحة دائماً للعب
  window.TF.regionOpened = function (id) { return TF.State.isCompleted(id); };
  // متاحة للعب؟ — الأولى دائماً، والتالية متاحة إن فُتحت سابقتها
  window.TF.regionAvailable = function (id) {
    var r = window.TF.regionById(id);
    if (r.order === 1) return true;
    var prev = window.TF.REGIONS[r.order - 2];
    return TF.State.isCompleted(prev.id);
  };
  // المعركة التالية الواجب لعبها في الأرض (1..3) — 0 إن فُتحت
  // (إصلاح 0847 §3-أ: كان w+1 فيقفز للمعركة 3 بعد فوزين بالمعركة 1 — الآن أول
  // معركة غير فائزة فعلاً، فلا قفز فوق المعركة 2)
  window.TF.nextBattleNo = function (id) {
    return TF.State.nextBattleNo(id);
  };
  window.TF.regionUnlockedUnits = function () {
    var out = ['miner', 'swordwrath'];
    if (TF.State.isCompleted('sham')) out.push('archer');
    if (TF.State.isCompleted('iraq')) out.push('spearton');
    if (TF.State.isCompleted('fares')) out.push('horseman');
    if (TF.State.isCompleted('misr')) out.push('standard-bearer');
    return out;
  };
  window.TF.regionUnlockedSupport = function () {
    var out = [];
    if (TF.State.isCompleted('yemen')) out.push('nafir');
    if (TF.State.isCompleted('najd')) out.push('tibabba');
    if (TF.State.isCompleted('oman')) out.push('madad');
    if (TF.State.isCompleted('bahrain')) out.push('hamasa');
    return out;
  };
  // بوابات خطوط الترقيات — كل خط يُفتح بفتح (الفوز بالمعركة 3) أرض معينة (وثيقة §4 و§6)
  // الترتيب يتبع حاجة اللاعب: أدوات العامل أولاً، ثم المبارز، ثم الرامي، ثم الرمّاح، ثم الفارس، ثم الراية
  window.TF.LINE_UNLOCKS = {
    'miner:pickaxe': 'yemen', 'miner:bag': 'najd',
    'swordwrath:sword': 'sham', 'swordwrath:armor': 'oman', 'swordwrath:boots': 'bahrain',
    'archer:bow': 'iraq', 'archer:lightarmor': 'jazira', 'archer:quiver': 'khurasan',
    'spearton:shield': 'fares', 'spearton:helmet': 'armenia', 'spearton:spear': 'azerbaijan',
    'horseman:lance': 'transoxiana', 'horseman:horsearmor': 'turk',
    'banner:income': 'sind', 'banner:hp': 'hind',
    'standard-bearer:staff': 'misr', 'standard-bearer:shield2': 'nubia'
  };
  // مستويَا خطَّي الراية 2 و3 يُفتحان بأراضٍ لاحقة (المستوى 1 يأتي مع فتح الخط نفسه)
  window.TF.LINE_LEVEL_UNLOCKS = {
    'banner:hp:2': 'ifriqiya', 'banner:hp:3': 'maghreb',
    'banner:income:2': 'andalus', 'banner:income:3': 'room'
  };
  // ما الذي تفتحه أرض معينة من خطوط/مستويات؟ (لبطاقة المنطقة وشاشة الترقيات)
  window.TF.linesUnlockedBy = function (regionId) {
    var out = [];
    Object.keys(TF.LINE_UNLOCKS).forEach(function (k) { if (TF.LINE_UNLOCKS[k] === regionId) out.push({ key: k, level: 1 }); });
    Object.keys(TF.LINE_LEVEL_UNLOCKS).forEach(function (k) {
      if (TF.LINE_LEVEL_UNLOCKS[k] === regionId) {
        var p = k.split(':'); out.push({ key: p[0] + ':' + p[1], level: parseInt(p[2], 10) });
      }
    });
    return out;
  };
  // اسم خط الترقية للعرض (مثال: «خوذة الرمّاح»)
  window.TF.lineDisplayName = function (key) {
    var p = key.split(':');
    var line = null;
    TF.UPGRADE_LINES.forEach(function (l) { if (l.unit === p[0] && l.line === p[1]) line = l; });
    var unitName = p[0] === 'banner' ? 'الراية' : (TF.UNITS[p[0]] ? TF.UNITS[p[0]].name : p[0]);
    return unitName + ' — ' + (line ? line.name : p[1]);
  };
  // الزعماء الأربعة — أرقام مميزة لكل قائد (وثيقة §5): فارس 1500/40، مصر 1200/30، الروم 1800/35، القسطنطينية 2500/50
  window.TF.LEADERS = {
    fares: { name: 'أسد فارس', hits: 75, hp: 1500, dmg: 40, attackTime: 1.5, rangeM: 2.0, speedPx: 158, pop: 8, reward: 100, ability: 'ضربة الأسد' },
    misr: { name: 'حارس النيل', hits: 60, hp: 1200, dmg: 30, attackTime: 1.33, rangeM: 1.6, speedPx: 176, pop: 8, reward: 100, ability: 'وابل الرماح' },
    room: { name: 'نسر الروم', hits: 90, hp: 1800, dmg: 35, attackTime: 1.5, rangeM: 2.0, speedPx: 141, pop: 8, reward: 150, ability: 'جدار التروس' },
    constantinople: { name: 'حارس الأسوار', hits: 125, hp: 2500, dmg: 50, attackTime: 1.67, rangeM: 2.5, speedPx: 132, pop: 10, reward: 200, ability: 'زئير الأسوار' }
  };
  // الصمود — docs/design-balance.md §8.1
  window.TF.SURVIVAL_WAVES = [
    null,
    { swordwrath: 3 },
    { swordwrath: 4, archer: 1 },
    { swordwrath: 5, archer: 2 },
    { swordwrath: 6, archer: 2, spearton: 1 },
    { swordwrath: 8, archer: 3, spearton: 1 },
    { swordwrath: 9, archer: 3, spearton: 2 },
    { swordwrath: 10, archer: 4, spearton: 2 },
    { swordwrath: 12, archer: 4, spearton: 3 },
    { swordwrath: 13, archer: 5, spearton: 3, horseman: 1 },
    { swordwrath: 15, archer: 6, spearton: 4, horseman: 1 },
    { swordwrath: 17, archer: 6, spearton: 5, horseman: 1 },
    { swordwrath: 19, archer: 7, spearton: 5, horseman: 2 },
    { swordwrath: 21, archer: 7, spearton: 6, horseman: 2 },
    { swordwrath: 23, archer: 8, spearton: 6, horseman: 2 },
    { swordwrath: 22, archer: 9, spearton: 7, horseman: 3 }
  ];
})();
