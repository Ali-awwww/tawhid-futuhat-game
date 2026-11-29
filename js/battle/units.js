// وحدات المعركة + نظام التشكيل — كل التوقيتات بـ delta time
// نظام الضرر الموحّد: صحة + ضرر (عدد الضربات = الصحة ÷ ضرر المهاجم، يُقرَّب للأعلى).
// التشكيل: صفوف من 4 لكل نوع — الصف الأول 4 وحدات، التالية في الصف الثاني خلفه...
//  الرمّاح والمبارزون أماماً، الرماة خلفاً، العمال عند المنجم (خارج الصفوف).
//  عند موت وحدة تتقدم الصفوف الخلفية لسد الفراغ تلقائياً (إغلاق الصف).
// شريط الصحة فوق الوحدة: يظهر حين تتضرر فقط (أخضر/أصفر/أحمر)، يختفي عند امتلاء الصحة.
(function () {
  'use strict';
  window.TF = window.TF || {};
  var seq = 0;

  // ---------- التشكيل ----------
  TF.Formation = {
    // يعيد حساب مواقع الصفوف لكل وحدات طرف قتالية حية
    assign: function (units, side, anchorX) {
      var combat = units.filter(function (u) { return u.side === side && u.alive && u.type !== 'miner'; });
      combat.sort(function (a, b) {
        var oa = TF.FORMATION_TYPE_ORDER[a.type], ob = TF.FORMATION_TYPE_ORDER[b.type];
        oa = (oa === undefined || oa === null) ? 9 : oa; // فحص آمن: 0 قيمة صحيحة (الرمّاح) لا تُستبدل بـ 9
        ob = (ob === undefined || ob === null) ? 9 : ob;
        return oa !== ob ? oa - ob : a.spawnSeq - b.spawnSeq;
      });
      var dir = side === 'us' ? 1 : -1; // اتجاه العدو: نحن نهاجم يميناً، العدو يساراً
      // الصف والعمود يُحسبان داخل كل نوع: كل نوع يبدأ صفوفه بعد آخر صف للنوع السابق
      var perType = {}, prevType = null, base = 0, lastRank = -1;
      combat.forEach(function (u) {
        if (u.type !== prevType) { base = lastRank + 1; prevType = u.type; }
        var n = perType[u.type] || 0;
        var rank = base + Math.floor(n / TF.FORMATION_ROW_SIZE);
        var col = n % TF.FORMATION_ROW_SIZE;
        perType[u.type] = n + 1;
        lastRank = rank;
        u.slot = { rank: rank, col: col };
        u.slotPos = {
          x: anchorX - dir * rank * TF.FORMATION_ROW_GAP + (col % 2 ? 16 : -16),
          y: TF.GROUND_Y - 20 + (col - 1.5) * TF.FORMATION_COL_GAP
        };
      });
      return combat;
    },
    // عدد الصفوف الحالية لكل نوع (للاختبار)
    rowsOf: function (units, side, type) {
      var list = units.filter(function (u) { return u.side === side && u.alive && u.type === type; });
      var rows = [];
      list.forEach(function (u) {
        rows[u.slot ? u.slot.rank : 0] = (rows[u.slot ? u.slot.rank : 0] || 0) + 1;
      });
      return rows;
    }
  };

  // ---------- الوحدة ----------
  TF.createUnit = function (scene, battle, opts) {
    var side = opts.side, type = opts.type;
    var isLeader = type === 'leader';
    var base = isLeader ? TF.LEADERS[opts.leaderId] : TF.UNITS[type];
    var stats = isLeader ? {
      hp: base.hp * (1 + (opts.enemyStats ? opts.enemyStats.hpBonus : 0)),
      dmg: base.dmg * (1 + (opts.enemyStats ? opts.enemyStats.dmgBonus : 0)),
      speedPx: base.speedPx, attackTime: base.attackTime, rangeM: base.rangeM,
      trainTime: 0, mineRate: 0, bagCap: 0, shieldWall: 0, spearThrow: 0, auraRangeM: 0, auraHeal: 0
    } : TF.unitStats(type);
    if (!isLeader && opts.enemyStats) {
      stats.hp = Math.round(stats.hp * (1 + opts.enemyStats.hpBonus));
      stats.dmg = Math.round(stats.dmg * (1 + opts.enemyStats.dmgBonus));
    }
    var texKey;
    if (isLeader) texKey = 'leader-' + opts.leaderId;
    else if (side === 'enemy') texKey = 'enemy-' + type + '-' + battle.region.enemy;
    else texKey = TF.UNITS[type].tex;

    var u = {
      scene: scene, battle: battle, side: side, type: type, isLeader: isLeader,
      leaderId: opts.leaderId || null, stats: stats,
      hp: stats.hp, maxHp: stats.hp,
      alive: true, dying: false, spawnSeq: seq++,
      state: 'idle', attackTimer: 0, attackPhase: 0, attackTarget: null,
      animT: Math.random() * 2, walkBob: 0,
      slot: { rank: 0, col: 0 }, slotPos: { x: opts.x, y: TF.GROUND_Y },
      moveTarget: null, selected: false,
      shieldWallOn: false, hasSpear: type === 'spearton',
      abilityCd: { leap: 0, rain: 0, charge: 0, hustle: 0, wall: 0 }, // (ت-5، إصلاح 04:52) حُذف حقل butt الميت — بقايا قدرة محذوفة لا يقرأها أي كود؛ wall: تهدئة تبديل جدار الدرع للاعب (م-3، دورة 0541)
      rainUntil: 0, hustleUntil: 0, chargeUntil: 0, chargeShockDone: false, leapBonus: false, // (م-2، إصلاح 05:41) chargeShockDone: صدمة أول هجوم تُستهلك مرة واحدة في الشحنة — انظر unitAttack
      bag: 0, spot: null, mineT: 0, mineCycleT: 0,
    };
    var cont = scene.add.container(opts.x, opts.y || TF.GROUND_Y);
    u.container = cont;
    // واجهة العرض الموحدة (UnitSprite): SVG rig أو إطارات حسب تهيئة js/data/frames.js
    var img = TF.createUnitSprite(scene, u, texKey);
    u.img = img;
    cont.add(img);
    // حلقة التحديد (للتحكم المباشر)
    u.selRing = scene.add.ellipse(0, -6, 120, 26, 0xffffff, 0).setStrokeStyle(3, 0xffd700);
    cont.add(u.selRing);
    // شريط الصحة الصغير — يظهر حين تتضرر فقط
    u.hpBg = scene.add.rectangle(0, -TF.SOLDIER_H - 22, 96, 12, 0x111111).setStrokeStyle(1, 0xffffff);
    u.hpBar = scene.add.rectangle(0, -TF.SOLDIER_H - 22, 92, 8, 0x2fae4e);
    u.hpBg.setVisible(false); u.hpBar.setVisible(false);
    cont.add(u.hpBg); cont.add(u.hpBar);
    cont.setDepth(10 + (opts.y || 0) / 1000);
    img.setInteractive({ useHandCursor: true });
    img.on('pointerdown', function (pointer) {
      if (battle && battle.onUnitClicked) battle.onUnitClicked(u, pointer);
    });
    u.refreshHpBar = function () {
      var f = Math.max(0, u.hp / u.maxHp);
      var show = u.alive && u.hp < u.maxHp;
      u.hpBg.setVisible(show); u.hpBar.setVisible(show);
      if (show) {
        u.hpBar.width = 92 * f;
        u.hpBar.x = -46 * (1 - f);
        u.hpBar.setFillStyle(f > 0.5 ? 0x2fae4e : f > 0.25 ? 0xf1c40f : 0xe74c3c);
      }
    };
    u.takeDamage = function (amount, kind) {
      if (!u.alive || u.dying) return;
      var dmg = amount;
      if (u.shieldWallOn) dmg *= (1 - u.stats.shieldWall); // جدار الدرع يقلل الضرر الوارد
      if (u.type === 'swordwrath' && battle.orderFor(side) === 'defend') dmg *= 0.6; // صدّ المبارز أثناء الدفاع
      u.hp -= dmg;
      u.img.setTintFill(0xffffff);
      scene.time.delayedCall(90, function () { if (u.img) u.img.clearTint(); });
      // (إصلاح 0847، §2): تمييز أرقام الضرر — الثقيل (≥ 50) أكبر 30% ولون
      // أشد، وإزاحة أفقية عشوائية ±15 بكسل وتفاوت مدة ±0.15 ث لكل رقم؛ كانت
      // كل الأرقام متطابقة فتتراكب كتلة واحدة في الزحام. بلا تغيير أرقام الضرر.
      var dmgShown = Math.round(dmg);
      battle.floatText(u.container.x, u.container.y - TF.SOLDIER_H - 40, '-' + dmgShown, dmgShown >= 50 ? '#ff9933' : '#ffdd55',
        { size: dmgShown >= 50 ? 34 : 26, dx: Math.random() * 30 - 15, dur: 900 + Math.random() * 300 - 150 });
      u.refreshHpBar();
      if (u.hp <= 0) u.die();
    };
    u.heal = function (amount) {
      if (!u.alive || u.dying) return;
      u.hp = Math.min(u.maxHp, u.hp + amount);
      u.refreshHpBar(); // يختفي الشريط عند امتلاء الصحة
    };
    u.die = function () {
      if (!u.alive) return;
      u.alive = false; u.dying = true;
      TF.sfx('unit-die');
      battle.onUnitDied(u);
      var dir = side === 'us' ? 1 : -1;
      // إطارات: تشغيل إطارات الموت ثم تلاشٍ (بلا سقوط دوراني — الإطار يصوّر السقوط)
      // القائد بلا إطارات موت (dieByCode): سقوط وتلاشٍ بالكود كالـ SVG
      // ح-2 (إصلاح 04:52): الجثة تُسقَط من battle.units — فلتر Battle.update
      // (u.alive || u.dying) يسقطها في الإطار التالي حين يصير dying=false؛
      // بلا هذا بقيت كل جثة في القائمة إلى الأبد (تضخم O(أحياء × الكل) في الصمود).
      // آمن: الأسهم الطائرة تُدمَّر حين target.alive === false (Battle.js:747)،
      // وonUnitDied وFormation.assign وnearestEnemy تفحص alive أصلاً.
      if (u.useFrames && !(u.frameCfg && u.frameCfg.dieByCode)) {
        TF.dieWithFrames(scene, u, function () { u.dying = false; cont.destroy(); });
        u.hpBg.setVisible(false); u.hpBar.setVisible(false); u.selRing.setVisible(false);
        return;
      }
      // SVG: سقوط وتلاشٍ تدريجي 2.6 ث (الدراسة: الموت 2.33–4.00 ث) — بلا قفزات، بلا دم
      scene.tweens.add({
        targets: cont, angle: 85 * dir, y: cont.y + 10, duration: 1300, ease: 'Quad.easeIn',
        onComplete: function () {
          scene.tweens.add({ targets: cont, alpha: 0, duration: 1300, onComplete: function () { u.dying = false; cont.destroy(); } }); // (ح-2، إصلاح 04:52) إسقاط الجثة من القائمة — انظر أعلاه
        }
      });
      u.hpBg.setVisible(false); u.hpBar.setVisible(false); u.selRing.setVisible(false);
    };
    // قدرة الوحدة (زر التحكم المباشر)
    u.useAbility = function () {
      if (!u.alive || u.dying) return;
      if (type === 'swordwrath' && u.abilityCd.leap <= 0) {
        u.abilityCd.leap = 5; u.leapBonus = true;
        // مزامنة الرفع مع السفر (م-1): كانت 0.7ث ثابتة مقابل سفر 1.49ث فينزلق 0.79ث على الأرض بعد الهبوط
        // (إصلاح 04:06) مدة الرفع من السرعة الفعلية لحظة القفز — الأساسية × حماسة 1.2 × هالة 1.15 —
        // لا من الأساسية وحدها، وإلا طفا المبارز ~0.42 ث / 70 بكسلاً بعد الوصول تحت الحماسة+الهالة.
        var effSpeed = u.stats.speedPx * (u.side === 'us' && battle.hamasaUntil > battle.elapsed ? 1.2 : 1) * (u.auraSpeedMult || 1); // (ح-4 تصميم، إصلاح 04:52) الحماسة لطرفنا فقط — كانت تسرّع العدو أيضاً
        var liftT = 260 / (effSpeed * 1.25); // زمن السفر 260 بكسل بسرعة المشي الفعلية ×1.25
        u.leapLiftT = liftT; u.leapLiftDur = liftT; // مدة القوس الكاملة — يقرأها TF.animateUnit و TF.animateUnitFrames
        var dir = side === 'us' ? 1 : -1;
        u.moveTarget = { x: cont.x + dir * 260, y: cont.y };
        if (side === 'us') TF.voice('allahu-akbar'); // صيحة طرفنا فقط (ح-1، دورة 0406): العدو صامت حتى يقرر علي صيغة صيحته
        TF.log('ability: swordsman leap');
      } else if (type === 'spearton') {
        // (م-6، دورة 07:25) تهدئة تبديل جدار الدرع في useAbility نفسها للطرفين —
        // كان الفحص للاعب فقط (1ث) فأي استدعاء لرمّاح عدو خارج ai.js يبدّل
        // الجدار بلا قيد (10 استدعاءات متتالية = 10 تبديلات). للعدو 2ث مطابقة
        // لمهلة ai.js بعد كل إنزال (ai.js:95)؛ والإنزال نفسه بلا قيد للعدو حتى
        // لا يتأخر إسقاط الجدار حين يقرره ai.js (ح-4، إصلاح 04:06). للاعب كما
        // قبل: 1ث بين رفع وإنزال (م-3، دورة 0541). حارس ai.js يبقى كما هو.
        // الزر يعرض التهدئة عبر abilityCdKey في Battle.js.
        var raising = !u.shieldWallOn;
        if (u.abilityCd.wall > 0 && (side === 'us' || raising)) return;
        u.abilityCd.wall = side === 'us' ? 1 : 2;
        u.shieldWallOn = !u.shieldWallOn;
        TF.sfx('shield-block');
        TF.log('ability: spearton shield wall ' + (u.shieldWallOn ? 'ON' : 'OFF'));
      } else if (type === 'archer' && u.abilityCd.rain <= 0) {
        u.abilityCd.rain = 30; u.rainUntil = battle.elapsed + 5;
        if (side === 'us') TF.voice('archers-fire'); // صيحة طرفنا فقط (ح-1، دورة 0406)
      } else if (type === 'horseman' && u.abilityCd.charge <= 0) {
        u.abilityCd.charge = 10; u.chargeUntil = battle.elapsed + 3.0; // (م-3، إصلاح 04:52) كانت 2.4ث فتنتهي قبل أول ضربة (وصول 2.15ث + تهيئة 0.60ث = 2.75ث)؛ 3.0ث تغطي الوصول + التهيئة + هامش إطارين
        u.chargeHitSeqs = []; // من صدمتهم الشحنة أثناء الحركة — لا يُضرَبون مجدداً عند أول هجوم
        u.chargeShockDone = false; // (م-2، إصلاح 05:41) صدمة أول هجوم تُستهلك مرة واحدة في كل شحنة جديدة
        TF.sfx('horse-charge'); if (side === 'us') TF.voice('horseman-charge'); // صوت الحوافر محايد للطرفين؛ الصيحة لطرفنا فقط (ح-1، دورة 0406)
        var dir2 = side === 'us' ? 1 : -1;
        // (م-3، إصلاح 05:41) مسافة الشحنة حسب بعد أقرب عدو قتالي أمام الفارس لا
        // 700 ثابتة — كان يقفز 700 بكسل حتى على هدف على بعد 100 بكسل فيتجاوزه
        // بـ ~600 ويعلق في مبارزة وحيدة ~7ث. يتوقف عند هدفه + 60 بكسلاً (ضمن
        // مدى سيفه 132 بكسلاً فيقاتله فوراً)؛ وبلا هدف قتالي أمامه تبقى 700 كما قبل.
        var chargeDist = 700;
        if (battle.units) {
          var bestD = Infinity;
          battle.units.forEach(function (o) {
            if (!o.alive || o.side === u.side || o.type === 'miner') return;
            var dd = (o.container.x - cont.x) * dir2;
            if (dd > 0 && dd < bestD) bestD = dd;
          });
          if (bestD !== Infinity) chargeDist = Math.min(700, bestD + 60);
        }
        u.moveTarget = { x: cont.x + dir2 * chargeDist, y: cont.y };
      } else if (type === 'miner' && u.abilityCd.hustle <= 0) {
        u.abilityCd.hustle = 60; u.hustleUntil = battle.elapsed + 30;
        TF.log('ability: miner hustle x2 30s');
      }
    };
    u.abilityName = function () {
      return { swordwrath: 'قفزة', spearton: u.shieldWallOn ? 'ألغِ جدار الدرع' : 'جدار الدرع', archer: 'سهام مركّزة', horseman: 'الشحنة', miner: 'همّة التعدين' }[type] || '—'; // (م-6، إصلاح 04:52) «وابل سهام» اسم بلا وابل — الأثر ×2.5 ضرر على السهم الواحد فقط؛ أُعيدت التسمية بما تفعله فعلاً بدل اختراع وابل بلا قرار تصميم
    };
    battle.units.push(u);
    return u;
  };

  // ---------- تحديث الوحدة (كل إطار، بـ delta time) ----------
  TF.updateUnit = function (u, dt, battle) {
    if (!u.alive || u.dying) return;
    var cont = u.container, stats = u.stats;
    u.animT += dt;
    if (u.leapLiftT > 0) u.leapLiftT -= dt;
    for (var k in u.abilityCd) if (u.abilityCd[k] > 0) u.abilityCd[k] -= dt;
    // هالة حامل الراية: +20% ضرر و+15% سرعة للوحدات القريبة (تُحسب لحظياً كل إطار، وتزول بخروجها من النطاق)
    // — هذه قيم النظام القديم الحي؛ الوثائق تقول +15%/+10% (قرار #1)، والنطاق هنا 5م × 88 = 440 بكسل مقابل 200 في الوثائق (قرار #10).
    // التراكم: الشفاء وحده يتراكم (كل حامل يشفي من حوله أدناه)؛ أما الضرر والسرعة فلا يتراكمان — يُعاد كتابتهما إلى 1.2/1.15 إن وُجد أي حامل قريب (تصحيح 04:06).
    var auraD = 1, auraS = 1;
    battle.units.forEach(function (o) {
      if (o.alive && o.side === u.side && o !== u && o.type === 'standard-bearer' &&
          Math.abs(o.container.x - cont.x) < o.stats.auraRangeM * TF.PX_PER_M) {
        auraD = TF.AURA_DMG_MULT; auraS = TF.AURA_SPEED_MULT;
      }
    });
    u.auraDmgMult = auraD; u.auraSpeedMult = auraS;
    var speed = stats.speedPx * (u.side === 'us' && battle.hamasaUntil > battle.elapsed ? 1.2 : 1) * auraS; // (ح-4 تصميم، إصلاح 04:52) حماسة الراية +20% سرعة لطرفنا فقط — كانت تسرّع جيش العدو أيضاً
    u.effSpeed = speed; // للاختبار (السرعة الفعلية بعد الهالة والحماسة)
    if (u.type === 'standard-bearer') {
      // هالة المعنويات: شفاء بطيء + تعزيز قريبين
      battle.units.forEach(function (o) {
        if (o.alive && o.side === u.side && o !== u && Math.abs(o.container.x - cont.x) < stats.auraRangeM * TF.PX_PER_M) {
          o.heal(stats.auraHeal * dt);
        }
      });
    }
    // --- العامل: دورة التعدين ---
    if (u.type === 'miner') { TF.updateMiner(u, dt, battle, speed); return; }
    // --- قتالي ---
    var dir = u.side === 'us' ? 1 : -1;
    // تحكم مباشر: هدف حركة معيّن (+25% سرعة للوحدة المتحكَّم بها)
    if (u.moveTarget) {
      u.attackTimer = 0; u.attackPhase = 0; // ح-3: بلا هجوم أثناء الحركة الموجَّهة — المؤقت القديم لا يلوّث أول اشتباك بعدها
      var ddx = u.moveTarget.x - cont.x;
      if (Math.abs(ddx) > 2) { // (ت-2، إصلاح 05:41) عتبة التوقف 2 بكسل بدل 8 — كانت الوحدة تتوقف قبل هدفها بـ 7 بكسلات؛ الخطوة تُقصّ بـ Math.min فتبلغ الهدف تماماً بلا اهتزاز حوله. عتبة مواقع الصفوف (10/8) بلا مسّ
        u.state = 'walk';
        cont.x += Math.sign(ddx) * Math.min(Math.abs(ddx), speed * 1.25 * dt);
        u.walkBob = Math.sin(u.animT * 3.49) * 6; // دورة مشي 1.8 ث (الدراسة: 1.67–2.00 ث)
        // الشحنة: ضرر صدم (80) لمن يعترض طريق الفارس أثناء الحركة — مرة واحدة لكل عدو في الشحنة الواحدة (ح-7)
        // (م-جديد-2، إصلاح 06:43) هذه الصيغة هي المرجع المُوحَّد: CHARGE_DMG × هالة
        // فقط (80 × 1.2 = 96 كحد أقصى) — وُحّد عليها فرع صدمة أول هجوم أدناه.
        if (u.type === 'horseman' && battle.elapsed < u.chargeUntil) {
          u.chargeHitSeqs = u.chargeHitSeqs || [];
          battle.units.forEach(function (o) {
            if (o.alive && o.side !== u.side && Math.abs(o.container.x - cont.x) < 120 && u.chargeHitSeqs.indexOf(o.spawnSeq) === -1) {
              u.chargeHitSeqs.push(o.spawnSeq);
              o.takeDamage(TF.CHARGE_DMG * (u.auraDmgMult || 1), 'charge');
            }
          });
        }
      } else { u.moveTarget = null; u.state = 'idle'; u.walkBob = 0; }
      TF.animateUnit(u);
      return;
    }
    // جدار الدرع: ثابت لا يتحرك
    if (u.shieldWallOn) {
      u.state = 'idle';
      var tgt = battle.nearestEnemy(u, stats.rangeM * TF.PX_PER_M);
      if (tgt) TF.unitAttack(u, tgt, dt, battle);
      else { u.attackTimer = 0; u.attackPhase = 0; } // ح-3: جدار بلا هدف — لا هجوم فيُصفَّر المؤقت
      TF.animateUnit(u);
      return;
    }
    // البحث عن هدف في المدى
    var range = stats.rangeM * TF.PX_PER_M;
    var target = battle.nearestEnemy(u, range);
    if (target) { TF.unitAttack(u, target, dt, battle); TF.animateUnit(u); return; }
    // لا هدف: التقدّم نحو موقع الصف (X و Y معاً — الصفوف تتفرق عمقياً ولا تتراكم)
    u.attackTimer = 0; u.attackPhase = 0; // ح-3: بلا هدف في المدى — المؤقت يُصفَّر فلا تضيع أول دورة بعد إعادة الاشتباك
    var destX = u.slotPos ? u.slotPos.x : cont.x;
    var destY = u.slotPos ? u.slotPos.y : cont.y;
    var anchor = battle.anchorFor(u.side);
    // الصف الأمامي يتقدم مع خط الجبهة؛ الوحدات خلفه تتبع صفوفها
    var dx = destX - cont.x, dy = destY - cont.y;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 8) {
      u.state = 'walk';
      // ح-2: الوحدة المتخلفة أكثر من 150 بكسلاً عن موقع صفها تسرع ×1.5 حتى تلحق —
      // فالرمّاح (80) وحامل الراية (70) لا يبقيان خلف مرساة تتقدم بسرعتهما نفسها.
      // (م-2، إصلاح 04:52) والمتخلفة أكثر من 500 بكسل (تعزيز متأخر مثلاً) تسرع ×2.5
      // حتى تلحق — فحامل راية يُدرَّب أثناء الهجوم كان يلحق صفه بعد ~26 ث.
      var lag = Math.sqrt(dx * dx + dy * dy);
      var catchMult = lag > (TF.ANCHOR_CATCHUP_FAR_LAG || 500) ? (TF.ANCHOR_CATCHUP_FAR_MULT || 2.5)
        : lag > (TF.ANCHOR_CATCHUP_LAG || 150) ? (TF.ANCHOR_CATCHUP_MULT || 1.5) : 1;
      var step = speed * catchMult * dt;
      var dist = lag;
      cont.x += (dx / dist) * Math.min(dist, step);
      cont.y += (dy / dist) * Math.min(dist, step);
      u.walkBob = Math.sin(u.animT * 3.49) * 6; // دورة مشي 1.8 ث (الدراسة: 1.67–2.00 ث)
    } else {
      u.state = 'idle'; u.walkBob = 0;
      // إن كان الصف الأمامي بعيداً عن أي عدو، ادفع المرساة للأمام (أمر الهجوم)
      if (battle.orderFor(u.side) === 'attack' && Math.abs(anchor - cont.x) < 200) {
        // يتقدم نحو راية العدو ببطء مع الصف — الصمود بلا راية عدو (enemyBanner = null):
        // الهدف البديل الطرف الأيمن للساحة (5200) فيلتقي الجيش بموجة العدو بدل التجمد (Q-01)
        var enemyBannerX = u.side === 'us' ? (battle.enemyBanner ? battle.enemyBanner.x : 5200) : battle.playerBanner.x;
        var step = dir * speed * 0.4 * dt;
        if (Math.abs(enemyBannerX - cont.x) > 260) cont.x += step;
      }
    }
    TF.animateUnit(u);
  };

  // توقيتات الدراسة (STUDY.md §10.1): مشي 1.67–2.00 ث، وقوف 2.67 ث، هجوم 1.33–1.67 ث،
  // موت 2.33–4.00 ث، تعدين 2.33 ث — كلها بـ delta time (u.animT يتراكم بالثواني).
  TF.WALK_FREQ = 3.49;   // 2π / 1.8 ث
  TF.IDLE_FREQ = 2.35;   // 2π / 2.67 ث
  TF.MINE_FREQ = 2.70;   // 2π / 2.33 ث
  TF.animateUnit = function (u) {
    // إطارات: تبديل الإطار حسب الحالة والتوقيت — باقي المنطق (الحركة، القتال) لا يتغير
    if (u.useFrames) { TF.animateUnitFrames(u); return; }
    var img = u.img, H = TF.SOLDIER_H;
    // القفز: رفع عن الأرض بقوس (يختفي الاتصال بالأرض عمداً فيُقرأ القفز فوراً)
    var liftDur = u.leapLiftDur || 0.7; // مدة القوس = مدة السفر (م-1) — 0.7 احتياطي لقدرة قديمة
    var lift = u.leapLiftT > 0 ? Math.sin((1 - u.leapLiftT / liftDur) * Math.PI) * 90 : 0;
    if (u.state === 'walk') {
      // خطوات متناسقة بدورة 1.8 ث — لا انزلاق: القدم تلامس الأرض مع كل خطوة
      img.y = -H / 2 + Math.abs(u.walkBob) * 0.4 - lift;
      img.setAngle(Math.sin(u.animT * TF.WALK_FREQ) * 3);
      img.x = 0;
    } else if (u.state === 'attack') {
      // الهجوم بثلاث مراحل: تهيئة بطيئة (ميلان للخلف) / ضربة سريعة ≤30% (اندفاع) / استرداد
      // لحظة الضربة = نهاية التهيئة windupEnd الخاصة بالوحدة (إصلاح 0847، §5 —
      // كانت hitAt/لحظة الضرر؛ والضرر نفسه ما زال على hitAt في unitAttack)
      // والضربة تنتهي عند windupEnd+0.30.
      var hitAt = (typeof TF.attackWindupEnd === 'function') ? TF.attackWindupEnd(u.type, u.leaderId) : 0.45;
      var strikeEnd = Math.min(0.95, hitAt + 0.30);
      var ph = u.attackPhase;
      if (ph < hitAt) { // تهيئة: ميلان بطيء للخلف (تمهيد)
        var k = ph / hitAt;
        img.setAngle(-7 * k);
        img.x = -10 * k * (u.side === 'us' ? 1 : -1);
        img.y = -H / 2 - 2 * k;
      } else if (ph < strikeEnd) { // الضربة: اندفاع سريع للأمام
        var k2 = (ph - hitAt) / (strikeEnd - hitAt);
        img.setAngle(6 * k2);
        img.x = 22 * k2 * (u.side === 'us' ? 1 : -1);
        img.y = -H / 2 - 14 * Math.sin(k2 * Math.PI);
      } else { // استرداد: عودة تدريجية للوضع الطبيعي
        var k3 = (ph - strikeEnd) / (1 - strikeEnd);
        img.setAngle(6 * (1 - k3));
        img.x = 22 * (1 - k3) * (u.side === 'us' ? 1 : -1);
        img.y = -H / 2 - 4 * (1 - k3);
      }
    } else if (u.state === 'mine') {
      // التعدين بدورة 2.33 ث: أرجحة معول إيقاعية
      img.setAngle(Math.sin(u.animT * TF.MINE_FREQ) * 8);
      img.y = -H / 2 + Math.abs(Math.sin(u.animT * TF.MINE_FREQ)) * 4;
      img.x = 0;
    } else {
      // وقوف بدورة 2.67 ث: تنفّس هادئ + تمايل خفيف عشوائي
      img.y = -H / 2 + Math.sin(u.animT * TF.IDLE_FREQ) * 2;
      img.setAngle(Math.sin(u.animT * TF.IDLE_FREQ * 0.5) * 1.5);
      img.x = 0;
    }
  };

  TF.updateMiner = function (u, dt, battle, speed) {
    var cont = u.container, econ = battle.economyFor(u.side);
    var dir = u.side === 'us' ? 1 : -1;
    if (!u.spot) {
      u.spot = econ.freeSpot();
      if (!u.spot) { u.state = 'idle'; TF.animateUnit(u); return; }
      u.spot.miners.push(u);
    }
    var hustle = battle.elapsed < u.hustleUntil ? 2 : 1;
    var controlled = battle.selected === u; // المتحكَّم به مباشرة يعدّن أسرع +25%
    if (u.state === 'toBanner' || (u.bag >= u.stats.bagCap)) {
      // العودة للراية لتفريغ الكيس (الصمود بلا راية عدو — الهدف البديل الطرف الأيمن، Q-01)
      // (إصلاح 0807 §3-ج — خطأ إشارة بلا قرار: كان «- 220 * dir» فيجعل نقطة
      // تفريغ عمّال العدو 5200 خلف رايتهم (4980+220) بدل 4760 أمامها نحو الميدان
      // — مرآة نقطة تفريغنا 520 = رايتنا 300 + 220)
      var bx = u.side === 'us' ? battle.playerBanner.x + 220 * dir : (battle.enemyBanner ? battle.enemyBanner.x + 220 * dir : 5200);
      var dx = bx - cont.x;
      if (Math.abs(dx) > 12) {
        u.state = 'walk'; cont.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
        u.walkBob = Math.sin(u.animT * 3.49) * 6; // دورة مشي 1.8 ث (الدراسة: 1.67–2.00 ث)
      } else {
        econ.deposit(u.bag);
        if (u.side === 'us') TF.sfx('gold-coin');
        u.bag = 0; u.state = 'idle';
      }
      TF.animateUnit(u); return;
    }
    // الذهاب للبقعة والتعدين
    var sx = u.spot.x;
    var ddx = sx - cont.x;
    if (Math.abs(ddx) > 14) {
      u.state = 'walk'; cont.x += Math.sign(ddx) * Math.min(Math.abs(ddx), speed * dt);
      u.walkBob = Math.sin(u.animT * 3.49) * 6; // دورة مشي 1.8 ث (الدراسة: 1.67–2.00 ث)
    } else {
      // (إصلاح 0847، §3): صوت المعول متزامن مع دورة التعدين البصرية 2.33 ث:
      // يقع عند 1.2 ث من الدورة (51.4% — حدث Mine في الأصل) داخل إطار الضربة
      // (0.78–1.56 ث)؛ كان كل 1.5 ث فينجرف عن الدورة البصرية ويقع في ذيلها.
      // يُصفَّر الطور عند بدء التعدين فيُسمَع أول ارتطام بعد 1.2 ث من البدء.
      if (u.state !== 'mine') u.mineCycleT = 0;
      u.state = 'mine';
      u.bag += u.stats.mineRate * hustle * (controlled ? 1.25 : 1) * dt;
      var prevCycle = u.mineCycleT || 0;
      u.mineCycleT = prevCycle + dt;
      if (u.mineCycleT >= 2.33) u.mineCycleT -= 2.33;
      if (prevCycle < 1.2 && u.mineCycleT >= 1.2) { if (u.side === 'us') TF.sfx('pickaxe'); }
      if (u.bag >= u.stats.bagCap) { u.bag = u.stats.bagCap; u.state = 'toBanner'; }
    }
    TF.animateUnit(u);
  };

  // ---------- الهجوم (استعداد / ضربة / استرداد — الضربة ≤ 30% من المدة) ----------
  TF.unitAttack = function (u, target, dt, battle) {
    u.state = 'attack';
    // النفير: سرعة هجوم الجيش +50% (المؤقت يتقدم أسرع) — لا مضاعفة ضرر
    var speedMult = (u.side === 'us' && battle.nafirUntil > battle.elapsed) ? 1.5 : 1;
    var prevTimer = u.attackTimer; // لحظة الضربة تُقاس بالمؤقت قبل الزيادة (ح-2: كان يُطرح dt وحده فيضيع ~30% من الضربات أثناء النفير)
    u.attackTimer += dt * speedMult;
    var total = u.stats.attackTime;
    // لحظة الضربة من hitAt الخاص بالوحدة (frames.js — م-2): كانت 0.45 ثابتة لكل الأسلحة
    var hitAt = (typeof TF.attackHitAt === 'function') ? TF.attackHitAt(u.type, u.leaderId) : 0.45;
    var windup = total * hitAt, strike = total * 0.30;
    u.attackPhase = Math.min(1, u.attackTimer / total);
    if (u.attackTimer >= windup && prevTimer < windup) {
      // لحظة الضربة
      // التحكم المباشر: الوحدة المحددة (battle.selected) ضررها +25%، ورمية رمحها 200 لا 100
      var controlled = battle.selected === u;
      var mult = (u.auraDmgMult || 1); // هالة الراية: +20% ضرر (النفير سرعة هجوم فقط — لا مضاعفة ضرر من أفعال الدعم)
      if (u.leapBonus) { mult *= 2; u.leapBonus = false; }
      if (u.rainUntil > battle.elapsed) mult *= 2.5;
      if (controlled) mult *= 1.25;
      if (u.type === 'archer') {
        battle.fireArrow(u, target, u.stats.dmg * mult);
        TF.sfx('arrow-shot');
      } else {
        var isBanner = target.isBanner === true;
        var dmg = u.stats.dmg * mult;
        if (u.type === 'horseman' && battle.elapsed < u.chargeUntil) {
          // الشحنة: ضرر صدم 80 لمن في 120 بكسل ولم تصدمهم الشحنة أثناء الحركة (ح-7)
          // (بلا حالة صعق/إسقاط — لا آلية لها في اللعبة إطلاقاً؛ وعبارة «يُسقط أرضاً» لا توجد حرفياً في أي وثيقة حيّة — إنما في ملحق أرشفة النظام القديم فقط، وقد أُضيف إليه في 04:06 أنها ملغاة. الصيغة الصحيحة هنا: «ضرر صدم 80» في الكود الحي مقابل 150 في الوثائق — فرع من القرار #1.)
          // (م-2، إصلاح 05:41) صدمة «أول هجوم» تُستهلك في أول ضربة فعلاً — كانت كل
          // ضربة داخل نافذة 3.0ث تصدم كل وافد جديد (موجة صدم ثانية 80 في الشحنة
          // القصيرة: ضربتان داخل النافذة). صدمة الحركة أثناء الشحنة باقية كما هي
          // عبر chargeHitSeqs، فلا يأخذ أي عدو أكثر من 80 ضرر صدم في الشحنة الواحدة.
          // (م-جديد-2، إصلاح 06:43) الصدمة هنا = صدمة الحركة تماماً: CHARGE_DMG ×
          // هالة فقط (80 × 1.2 = 96 كحد أقصى) — كانت تضرب mult كاملاً (هالة ×
          // تحكم مباشر × قفزة × سهام مركّزة) فتصل إلى 120 (وأكثر مع القفزة/السهام)
          // بينما صدمة الحركة 96 كحد أقصى لنفس «ضرر صدم 80» الموثق. التحكم
          // المباشر (+25%) والقفزة (×2) والسهام (×2.5) تبقى على ضربات الوحدة
          // نفسها (dmg أدناه) لا على الصدمة — فلا تغيير توازن في غير الصدمة.
          // (ت-3، 06:43 — توثيق نية، بلا تغيير سلوك): العلم يُستهلك في أول ضربة
          // حتى بلا ضحية في النطاق — الشحنة الواحدة تمنح محاولة صدم واحدة، لا
          // صدمة مضمونة؛ وافد يدخل النطاق بعدها لا يُصدم. هذا مطابق لنية إصلاح
          // 05:41 الموثقة («تُستهلك في أول ضربة فعلاً»)، فيبقى كما هو.
          if (!u.chargeShockDone) {
            u.chargeShockDone = true;
            u.chargeHitSeqs = u.chargeHitSeqs || [];
            battle.units.forEach(function (o) {
              if (o.alive && o.side !== u.side && Math.abs(o.container.x - u.container.x) < 120 && u.chargeHitSeqs.indexOf(o.spawnSeq) === -1) {
                u.chargeHitSeqs.push(o.spawnSeq);
                o.takeDamage(TF.CHARGE_DMG * (u.auraDmgMult || 1), 'charge');
              }
            });
          }
        }
        if (isBanner) target.takeDamage(dmg, false);
        else target.takeDamage(dmg, 'sword');
        TF.sfx(u.type === 'spearton' ? 'sword-clash' : 'sword-hit');
        // رمي الرمح مرة واحدة (الرمّاح) عند أول اشتباك بعيد: 100 للذكاء الاصطناعي / 200 للتحكم المباشر
        // (ح-1، إصلاح 04:52) كان الشرط «> 200 بكسل» مستحيلاً داخل مدى الرمّاح (1.6م = 140.8 بكسل)
        // فلم تُرمَ الرمية أبداً؛ الشرط الآن «> 100 بكسل» — تُرمى في أول هجوم حين يكون
        // الهدف على بعد 100–140.8 بكسل (أول اشتباك بعيد ضمن المدى الحالي).
        // وتضربها هالة الراية (+20% ضرر) كسائر ضربات الرمّاح (ح-3 تصميم: كانت بلا هالة).
        if (u.type === 'spearton' && u.hasSpear && target && !isBanner && Math.abs(target.container.x - u.container.x) > 100) {
          u.hasSpear = false;
          target.takeDamage(u.stats.spearThrow * (controlled ? 2 : 1) * (u.auraDmgMult || 1), 'spear');
          TF.sfx('spear-throw');
        }
      }
    }
    if (u.attackTimer >= total) { u.attackTimer = 0; u.attackPhase = 0; }
  };
})();
