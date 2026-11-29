// ذكاء العدو — وثيقة التوازن §3 + مواصفات علي
// يبدأ بتدريب عاملين ثم وحدات قتالية، ويهاجم حين يجمع 6 وحدات أو حين تُهاجَم رايته،
// ويدافع (يرجع للراية) حين تقل صحة رايته عن النصف. الصعوبة تزيد مع المناطق
// (معامل زمن التدريب ومضاعف الذهب ومكافآت الصحة/الضرر من TF.enemyStatsFor).
(function () {
  'use strict';
  window.TF = window.TF || {};
  TF.EnemyAI = function (battle, opts) {
    this.battle = battle;
    this.trainFactor = opts.trainFactor || 1;
    this.goldMult = opts.goldMult || 1;
    this.opening = opts.opening || [];
    this.leaderId = opts.leaderId || null;
    this.leaderSpawned = false;
    this.leaderAt = opts.leaderAt || 120; // يظهر القائد بعد 120 ث (إلا في المعركة 3 فيظهر افتتاحياً)
    this.tutorial = !!opts.tutorial;      // الحجاز تعليمية: العدو لا يهاجم في الدقيقة الأولى، ثم يتقدم بعد 60 ث (ح-3)
    this.order = 'defend';
    this._decideT = 0;
    this._cycle = 0;
    // (إصلاح 0847 §3-هـ): دورة التدريب كانت ثابتة حرفياً من 8 خطوات
    // (مبارز، مبارز، رامٍ، مبارز، رمّاح، رامٍ، مبارز، فارس) فيعدّها اللاعب
    // ويعرف تشكيلة العدو سلفاً بالكامل؛ تُخلط مرة لكل معركة (Fisher-Yates)
    // بالتكوين نفسه والأوزان نفسها — فلا توازن يتغير ولا مفاجأة تُفقد.
    // القرار #70 معلّق لعلي (خلط؟ قاعدة ردّ واحدة؟ توثيق الدورة قصداً؟).
    var _base = ['swordwrath', 'swordwrath', 'archer', 'swordwrath', 'spearton', 'archer', 'swordwrath', 'horseman'];
    if (battle.region.tier >= 3) _base.push('standard-bearer');
    for (var _i = _base.length - 1; _i > 0; _i--) {
      var _j = Math.floor(Math.random() * (_i + 1));
      var _t = _base[_i]; _base[_i] = _base[_j]; _base[_j] = _t;
    }
    this._cycleOrder = _base;
    // اقتصاد العدو الخاص (ذهب × مضاعف المستوى)
    this.econ = battle.enemyEconomy;
    this.econ.gold = Math.round(TF.START_GOLD * this.goldMult);
    // الجيش الافتتاحي يظهر فوراً
    var self = this;
    this.opening.forEach(function (pair) {
      for (var i = 0; i < pair[1]; i++) self.battle.spawnUnit('enemy', pair[0], true);
    });
    if (this.leaderId && opts.leaderInOpening) {
      this.battle.spawnUnit('enemy', 'leader', true, this.leaderId);
      this.leaderSpawned = true;
    }
  };
  TF.EnemyAI.prototype.minersCount = function () {
    var n = 0;
    this.battle.units.forEach(function (u) { if (u.alive && u.side === 'enemy' && u.type === 'miner') n++; });
    return n;
  };
  TF.EnemyAI.prototype.combatCount = function () {
    var n = 0;
    this.battle.units.forEach(function (u) { if (u.alive && u.side === 'enemy' && u.type !== 'miner') n++; });
    return n;
  };
  TF.EnemyAI.prototype.update = function (dt) {
    var b = this.battle;
    if (b.over) return;
    // ظهور القائد بعد 120 ث
    if (this.leaderId && !this.leaderSpawned && b.elapsed >= this.leaderAt) {
      this.battle.spawnUnit('enemy', 'leader', true, this.leaderId);
      this.leaderSpawned = true;
      TF.log('leader spawned: ' + this.leaderId);
    }
    this._decideT += dt;
    if (this._decideT < 0.5) return;
    this._decideT = 0;
    // --- قرار الهجوم/الدفاع ---
    var bannerFrac = b.enemyBanner.hp / b.enemyBanner.maxHp;
    if (this.tutorial) {
      // الحجاز التعليمية: لا يهاجم في الدقيقة الأولى ليتعلم اللاعب التعدين والتدريب،
      // لكنه يتقدم بعد 60 ث إن لم يهاجم اللاعب (ح-3، إصلاح 04:06) — فالمعركة الأولى
      // تبدأ حتماً ولا تتجمد إلى الأبد بأمر الدفاع الافتراضي.
      this.order = b.elapsed >= (TF.TUTORIAL_ATTACK_AFTER_S || 60) ? 'attack' : 'defend';
    } else if (bannerFrac < 0.5) {
      this.order = 'fortify'; // رايته تحت النصف: يرجع للدفاع عنها
    } else if (this.combatCount() >= 6 || b.enemyBannerAttacked) {
      this.order = 'attack';  // 6 وحدات أو رايته تُهاجم
    } else {
      this.order = 'defend';
    }
    b.setOrder('enemy', this.order);
    // --- قدرات العدو (م-2): يستخدم ما يملكه اللاعب حين يتوفر الهدف وتنتهي التهدئة ---
    // (الحجاز التعليمية مستثناة: عدوها لا يهاجم أصلاً؛ وصيحات القدرات الكلامية مقيّدة بطرفنا فقط في units.js ‏useAbility — ح-1، دورة 0406 — فقدرات العدو صامتة حتى يقرر علي صيغة صيحته؛ أصوات الأسلحة المحايدة فقط تُسمع للطرفين)
    if (!this.tutorial) {
      b.units.forEach(function (u) {
        if (!u.alive || u.dying || u.side !== 'enemy') return;
        var nearestD = Infinity;
        b.units.forEach(function (o) {
          if (o.alive && o.side === 'us') nearestD = Math.min(nearestD, Math.abs(o.container.x - u.container.x));
        });
        if (u.type === 'spearton') {
          // جدار الدرع حين يشتد الاشتباك قربه
          if (!u.shieldWallOn && nearestD < 250 && b.elapsed >= (u._wallCooldownUntil || 0)) {
            u.useAbility();
            u._wallRaisedAt = b.elapsed; u._wallNoEnemyT = 0;
          } else if (u.shieldWallOn) {
            // ح-4 (إصلاح 04:06): الجدار يُنزَّل — لا يبقى مرفوعاً إلى الأبد:
            // (أ) لا عدو قريب (< 400 بكسل) لمدة ثانيتين، أو (ب) مضت 8 ثوانٍ مرفوعاً
            // فيعيد الرمّاح التموضع مع جيشه بدل التجمد تمثالاً بقية المعركة.
            if (nearestD >= (TF.SHIELD_WALL_CLEAR_RANGE || 400)) u._wallNoEnemyT = (u._wallNoEnemyT || 0) + 0.5;
            else u._wallNoEnemyT = 0;
            var raisedAt = (typeof u._wallRaisedAt === 'number') ? u._wallRaisedAt : b.elapsed;
            var wallAge = b.elapsed - raisedAt;
            if (u._wallNoEnemyT >= (TF.SHIELD_WALL_CLEAR_S || 2) || wallAge >= (TF.SHIELD_WALL_MAX_S || 8)) {
              u.useAbility(); // تبديل: إنزال الجدار
              u._wallRaisedAt = null; u._wallNoEnemyT = 0;
              u._wallCooldownUntil = b.elapsed + 2; // مهلة قبل رفعه مجدداً
            }
          }
        } else if (u.type === 'archer') {
          // سهام مركّزة حين يكون رماة العدو في مرمى رماة اللاعب
          if (u.abilityCd.rain <= 0 && nearestD < 8 * TF.PX_PER_M) u.useAbility();
        } else if (u.type === 'horseman') {
          // الشحنة حين يقترب هدف في طريقها
          if (u.abilityCd.charge <= 0 && nearestD < 700) u.useAbility();
        } else if (u.type === 'swordwrath') {
          // القفزة حين يقترب هدف
          if (u.abilityCd.leap <= 0 && nearestD < 300) u.useAbility();
        }
      });
    }
    // --- التدريب (طابور واحد مثل اللاعب) ---
    if (b.enemyQueue.current) return; // مشغول بتدريب وحدة
    var miners = this.minersCount();
    var targetMiners = this.tutorial ? 1 : 2;
    var next = null;
    if (miners < targetMiners) next = 'miner';
    else {
      // دورة وحدات قتالية: مبارزون ورماة ورمّاحون ثم فارس (+ حامل راية في المناطق المتأخرة — م-2) — مخلوطة لكل معركة (إصلاح 0847 §3-هـ)
      var cycle = this._cycleOrder || ['swordwrath', 'swordwrath', 'archer', 'swordwrath', 'spearton', 'archer', 'swordwrath', 'horseman'];
      next = cycle[this._cycle % cycle.length];
      this._cycle++;
      // لا فارس قبل فتحه منطقياً في المناطق المتأخرة فقط
      if (next === 'horseman' && b.region.tier < 3) next = 'swordwrath';
      if (next === 'spearton' && b.region.tier < 2) next = 'archer';
      // حامل راية واحد حي كحد أقصى للعدو
      if (next === 'standard-bearer') {
        var hasBearer = false;
        b.units.forEach(function (u) { if (u.alive && u.side === 'enemy' && u.type === 'standard-bearer') hasBearer = true; });
        if (hasBearer) next = 'swordwrath';
      }
    }
    var def = TF.UNITS[next];
    var cost = def.cost;
    if (this.econ.gold < cost) return; // ينتظر الذهب
    var pop = b.popUsed('enemy') + def.pop;
    if (pop > TF.POP_CAP) return;
    this.econ.spend(cost);
    b.enemyQueue.list.push(next);
    TF.log('enemy AI queues ' + next);
  };
})();
