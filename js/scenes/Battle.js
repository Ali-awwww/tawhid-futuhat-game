// المعركة — المحرك الكامل: اقتصاد، تدريب (طابور واحد)، أوامر، تشكيل، تحكم مباشر،
// ذكاء اصطناعي، رماة قلعة، تعزيزات، أفعال دعم، قادة، شريط مصغّر، إيقاف مؤقت، أطوار.
(function () {
  'use strict';
  TF.Battle = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Battle' }); },
    init: function (data) {
      this.regionId = data.regionId || 'hijaz';
      this.battleNo = data.battleNo || 1;
      this.mode = data.mode || 'campaign'; // campaign | survival | tournament
      this.support = data.support || [];
      this.testMode = data.test || null;   // 'autotest' | 'formation'
      this.tournamentRound = data.tournamentRound || 1;
      this.survivalWave = data.survivalWave || 1;
    },
    preload: function () {
      var r = TF.regionById(this.regionId);
      this.region = r;
      this.load.image('bf-ai', 'assets/battlefields-ai/battlefield-' + r.aiKey + '.png');
      this.load.svg('bf-mine', 'assets/battlefields/' + r.bf + '/foreground-mine.svg');
      // ورقة إطارات قائد المنطقة (إن وُجدت — القسطنطينية SVG مؤقتاً بلا ورقة)
      if (r.leader && TF.LEADER_FRAMES && TF.LEADER_FRAMES.enabled && TF.LEADER_FRAMES.leaders[r.leader]) {
        this.load.spritesheet('frames-leader-' + r.leader, 'assets/frames/leaders/' + r.leader + '/frames.png', { frameWidth: 512, frameHeight: 512 });
      }
      var self = this;
      TF.UNIT_ORDER.forEach(function (id) {
        self.load.svg('enemy-' + id + '-' + r.enemy, 'assets/enemies/' + r.enemy + '/' + id + '.svg', { width: 200, height: 350 });
      });
      this.load.on('loaderror', function (f) { TF.log('battle asset failed: ' + f.key); });
    },
    create: function () {
      var self = this;
      this.elapsed = 0; this.over = false; this.paused = false;
      this.units = []; this.arrows = [];
      this.order = 'defend'; this.enemyOrder = 'defend';
      this.firstClashT = null; this.firstClashLag = null; // م-6: زمن أول ضرر متبادَل وتخلف الصفوف عنده
      this._attackHintShown = false; // ح-3: تلميح «اضغط هجوم» بعد أول مقاتل في الحجاز
      this._selectHintShown = false; // (ح-جديد-1، إصلاح 07:25) راية منفصلة لتلميح أول تحديد — كان تلميح التحديد الموازي يعيد استعمال _attackHintShown فيمنع تلميح «اضغط هجوم» (وتعليم النقر قرب الراية معه) إن حدّد اللاعب أي وحدة قبل اكتمال أول مقاتل
      this.nafirUntil = 0; this.tibabbaUntil = 0; this.hamasaUntil = 0;
      this.enemyBannerAttacked = false;
      this.usedSupport = {};
      this.selected = null;
      this.enemyStats = TF.enemyStatsFor(this.regionId, this.battleNo);
      this.testLog = [];
      TF.log('battle start: ' + this.region.name + ' #' + this.battleNo + ' mode=' + this.mode + ' tier=' + this.enemyStats.tier);

      // --- الخلفية: صورة AI قاعدة (parallax 0.3 — أبطأ من العالم) + طبقة مناجم SVG فوقها (سرعة العالم 1.0) ---
      // القاعدة TileSprite ثابتة في الشاشة (scrollFactor 0) وتتحرك tilePositionX بـ 0.3× الكاميرا؛
      // المناجم صور عالمية فوق بقع الذهب (الرسمة اليسرى لنا، ومقلوبة للعدو كالمنجم الأيمن في الأصل).
      this.aiBase = this.add.tileSprite(960, 540, 1920, 1080, 'bf-ai').setScrollFactor(0).setDepth(-10);
      this.drawGoldSpots();

      // --- الاقتصاد والرايتان ---
      this.playerEconomy = new TF.Economy('us', 300, 1);
      this.playerEconomy.bannerIncomeLvl = TF.State.upgradeLevel('banner', 'income');
      this.enemyEconomy = new TF.Economy('enemy', 4980, -1);
      var playerBannerHp = TF.playerBannerHp();
      this.playerBanner = new TF.Banner(this, { side: 'us', x: 300, maxHp: this.mode === 'survival' ? 1000 : playerBannerHp });
      this.enemyBanner = this.mode === 'survival' ? null : new TF.Banner(this, { side: 'enemy', x: 4980, maxHp: this.enemyStats.bannerHp, regionName: this.region.name });
      this.anchors = { us: 950, enemy: 4330 };

      // --- الكاميرا ---
      this.cameras.main.setBounds(0, 0, TF.BATTLEFIELD_W, 1080);
      this.cameras.main.setViewport(0, 0, 1920, 1080);
      this.cameras.main.scrollX = 0;
      this.setupCameraDrag();

      // --- طوابير التدريب (واحد لكل طرف) ---
      this.playerQueue = { current: null, remaining: 0, total: 0, list: [] };
      this.enemyQueue = { current: null, remaining: 0, total: 0, list: [] };

      // --- الذكاء الاصطناعي ---
      if (this.mode !== 'survival') {
        var leaderInOpening = this.battleNo === 3 && !!this.region.leader;
        this.ai = new TF.EnemyAI(this, {
          trainFactor: this.enemyStats.trainFactor, goldMult: this.enemyStats.goldMult,
          opening: this.mode === 'tournament' ? this.region.opening : this.region.opening,
          leaderId: this.region.leader, leaderAt: 120,
          leaderInOpening: leaderInOpening, tutorial: this.regionId === 'hijaz' && this.battleNo === 1
        });
      } else {
        this.waveRest = 0; this.waveActive = false; this.waveSpawned = 0; this.waveTotal = 0;
        this.startWave(this.survivalWave);
      }

      this.buildHUD();
      this.buildMinimap();
      // أجواء المنطقة الفعلية (ح-2): جو الأرض نفسها (صحراء/بحر/فجر) + طبقة
      // معركة بعيدة خافتة فوقه — لا 'battle-distant' وحده دائماً بعد اليوم.
      TF.ambient(this.region.ambient || 'battle-distant');
      // (ت-4 ب، دورة 0643) الطبقة تُضاف فقط إن كان جو المنطقة مختلفاً عنها —
      // وإلا عُزف الملف نفسه مرتين (رئيسي 0.5 + طبقة 0.25). نائم اليوم لأن كل
      // المناطق الـ 26 لها ambient (بحر/صحراء/فجر، لا battle-distant)، والحارس
      // يحميه إن فُقد الحقل أو ساوى الطبقة يوماً.
      if (this.region.ambient && this.region.ambient !== 'battle-distant') TF.ambientLayer('battle-distant');
      TF.startNasheeds(); // أناشيد المعارك — فقط إن فعّلها اللاعب من الإعدادات (مغلقة افتراضياً)
      if (this.regionId === 'hijaz' && this.battleNo === 1 && this.mode === 'campaign') {
        this.tutorialText('درّب عمالاً فوراً — الذهب 450 يكفي 3 عمال بالضبط');
      }
      if (this.testMode) this.setupTests();
      this._formationT = 0;
    },

    // ---------- helpers ----------
    // بقع الذهب: رسمة المنجم SVG من طبقة الخلفية فوق كل بقعة (بدل البلورات المرسومة بالكود)
    drawGoldSpots: function () {
      var self = this;
      [[300, 1], [4980, -1]].forEach(function (pair) {
        for (var i = 0; i < TF.GOLD_SPOTS; i++) {
          var x = pair[0] + pair[1] * (420 + i * 170);
          var m = self.add.image(x, TF.GROUND_Y, 'bf-mine').setDepth(-7);
          var h = 190 * (m.height / m.width); // الحفاظ على نسبة الرسمة الأصلية
          m.setScale(190 / m.width);
          m.y = TF.GROUND_Y - h / 2 + 8; // قاعدة الصخرة على خط الأرض
          if (pair[1] < 0) m.setFlipX(true); // منجم العدو معكوس كالأصل
        }
      });
    },
    economyFor: function (side) { return side === 'us' ? this.playerEconomy : this.enemyEconomy; },
    orderFor: function (side) { return side === 'us' ? this.order : this.enemyOrder; },
    setOrder: function (side, order) {
      // (م-3، 0452): أمر اللاعب لا يعمل أثناء الإيقاف — فرع العدو يبقى بلا حارس
      // عمداً لأن الذكاء الاصطناعي يستدعيه (ai.js) ولا يعمل أصلاً أثناء الإيقاف.
      if (side === 'us' && this.paused) return;
      if (side === 'us') {
        if (this.order === order) return;
        this.order = order;
        TF.voice(order === 'attack' ? 'allahu-akbar' : order === 'defend' ? 'order-defend' : 'order-rally');
        TF.log('order: ' + order);
        this.refreshOrderBtns();
      } else {
        this.enemyOrder = order;
      }
      // إعادة حساب الصفوف مع المرساة الجديدة
      this.updateAnchors(true);
    },
    anchorFor: function (side) { return this.anchors[side]; },
    updateAnchors: function (force, dt) {
      // المرساة: هجوم = تتقدم نحو راية العدو، دفاع = تثبت، تحصّن = ترجع للراية
      // التقدّم/التراجع بسرعة × delta time (بكسل/ث) — لا بعدد الإطارات ولا بعدد الاستدعاءات
      // (الصيغة القديمة +2/−2/+6/−6 لكل استدعاء كانت تعني 4 بكسل/ث فقط لأن الاستدعاء الدوري
      // كل 0.5 ث من زمن اللعبة، فزحف الجيش في بيئة بلا واجهة — ملاحظة QA-2 رقم 1).
      // الاستدعاءات الحدثية (أمر/تدريب/موت) تمرّر dt=0 فتعيد حساب الصفوف فقط بلا تقدّم.
      dt = dt || 0;
      var pb = this.playerBanner.x, eb = this.enemyBanner ? this.enemyBanner.x : 5200;
      // ح-2: سرعة هجوم المرساة لا تتجاوز أبطأ وحدة قتالية حية في ذلك الطرف —
      // فلا تتقدم المرساة 120 بكسل/ث بينما الرمّاح (80) وحامل الراية (70) خلفها.
      // (م-1، إصلاح 05:41) بلا وحدات قتالية حية تتجمد المرساة (سرعة هجوم 0) —
      // كان slowest = Infinity فيعطي min(120, ∞) = 120 فتزحف وحدها بلا جيش.
      // (م-1، إصلاح 04:52) والتراجع بالتحصّن مقيّد بالقيد نفسه ×1.5 — انظر fortUs/fortEn أدناه.
      var slowest = function (side) {
        var m = Infinity, self2 = this;
        self2.units.forEach(function (u) {
          if (u.alive && !u.dying && u.side === side && u.type !== 'miner' && u.stats && u.stats.speedPx) {
            m = Math.min(m, u.stats.speedPx);
          }
        });
        return m;
      };
      var slowestUs = slowest.call(this, 'us');
      var slowestEn = slowest.call(this, 'enemy');
      // (م-1، إصلاح 05:41) بلا جيش حي لا تتقدم المرساة وحدها: slowest = Infinity
      // يعني «لا أحد» لا «الأسرع» — فسرعة الهجوم 0 بدل min(120, ∞) = 120.
      // التراجع بالتحصّن يبقى 360 بلا جيش (يسحب خط الجبهة إلى الراية — مرغوب).
      var atkUs = slowestUs === Infinity ? 0 : Math.min(TF.ANCHOR_ATTACK_SPEED, slowestUs);
      var atkEn = slowestEn === Infinity ? 0 : Math.min(TF.ANCHOR_ATTACK_SPEED, slowestEn);
      // (م-1، إصلاح 04:52) التراجع بالتحصّن مقيّد كالهجوم: لا يتجاوز أبطأ سرعة قتالية حية ×1.5
      // (سرعة اللحاق) — كان 360 ثابتة فتفكك التشكيل بتخلف 853 بكسلاً وإعادة التئام 8 ث.
      var fortUs = Math.min(TF.ANCHOR_FORTIFY_SPEED, slowest.call(this, 'us') * (TF.ANCHOR_CATCHUP_MULT || 1.5));
      var fortEn = Math.min(TF.ANCHOR_FORTIFY_SPEED, slowest.call(this, 'enemy') * (TF.ANCHOR_CATCHUP_MULT || 1.5));
      if (this.order === 'attack') this.anchors.us = Math.min(this.anchors.us + atkUs * dt, eb - 700);
      else if (this.order === 'fortify') this.anchors.us = Math.max(this.anchors.us - fortUs * dt, pb + 350);
      else this.anchors.us = Math.max(this.anchors.us, pb + 650);
      if (this.enemyOrder === 'attack') this.anchors.enemy = Math.max(this.anchors.enemy - atkEn * dt, pb + 700);
      else if (this.enemyOrder === 'fortify') this.anchors.enemy = Math.min(this.anchors.enemy + fortEn * dt, eb - 350);
      else this.anchors.enemy = Math.min(this.anchors.enemy, eb - 650);
      TF.Formation.assign(this.units, 'us', this.anchors.us);
      TF.Formation.assign(this.units, 'enemy', this.anchors.enemy);
    },
    popUsed: function (side) {
      var n = 0;
      this.units.forEach(function (u) { if (u.alive && u.side === side) n += u.isLeader ? TF.LEADERS[u.leaderId].pop : TF.UNITS[u.type].pop; });
      return n;
    },
    spawnUnit: function (side, type, free, leaderId) {
      // (م-2، إصلاح 04:52) الوحدة القتالية تُدرَّب قرب الصف لا عند الراية حين يكون
      // الجيش متقدماً بعيداً (عند المرساة − 400) — فحامل راية يُدرَّب أثناء الهجوم
      // كان يظهر عند الراية ويلحق صفه بعد ~26 ث. العمال مستثنون: مكانهم عند الراية/المنجم.
      // (م-1، إصلاح 05:41) الظهور قرب الصف مشروط بأن يمسك الجيش صفه فعلاً: وحدة
      // قتالية حية على بعد 600 بكسل من المرساة — وإلا يظهر التعزيز عند الراية
      // (بعد مسح الجيش كانت المرساة تتقدم وحدها فيظهر التعزيز وحيداً في مرمى رماة العدو).
      // وقيد ثانٍ: لا يظهر التعزيز أقرب من 300 بكسل لأي عدو قتالي حي.
      // (م-جديد-1، إصلاح 06:43) نقطة الظهور الآمنة: لا يظهر أي مولود (قتالي أو
      // عامل) أقرب من 300 بكسل لأي عدو قتالي حي — حتى حين يقترب العدو من
      // الراية نفسها. القيد القديم (الدفع إلى «أقرب عدو − 300» بلا تجاوز
      // الراية +220) كان ينهار حينها: عدو عند 600 يفرض 300 < 520 فيختار
      // القيدُ حدَّ الراية، فيظهر المولود على بعد 80 بكسلاً فقط — داخل
      // مدى السيف (132). الترتيب الآن: (1) الدفع للخلف إلى «عدو − 300»
      // كما قبل ما دام أمام خط الراية (فيحفظ ظهور 2300 المعهود)؛ (2) إن
      // كان الأمام كله مكشوفاً، الظهور خلف الراية (راية − 220 لطرفنا)؛
      // (3) إن كان خلف الراية مكشوفاً أيضاً، الدفع أبعد عن أقرب عدو حتى
      // تمام 300 على جهة الراية البعيدة، مقيّداً بحافة الساحة — فإن استحال
      // الـ 300 هندسياً (عدو ملاصق لحافة الساحة) يُختار أبعد المرشحين.
      var bannerX = side === 'us' ? this.playerBanner.x : (this.enemyBanner ? this.enemyBanner.x : 5100);
      var safeDist = TF.SPAWN_SAFE_DIST_PX || 300;
      var self = this;
      var nearestFoe = function (xx) {
        var best = null, bestD = Infinity;
        self.units.forEach(function (u) {
          if (!u.alive || u.dying || u.side === side || u.type === 'miner') return;
          var d = Math.abs(u.container.x - xx);
          if (d < bestD) { bestD = d; best = u.container.x; }
        });
        return { x: best, d: bestD };
      };
      var safeSpawnX = function (xx) {
        if (nearestFoe(xx).d >= safeDist) return xx;
        var nf = nearestFoe(xx);
        var pushed = nf.x !== null ? (side === 'us' ? nf.x - safeDist : nf.x + safeDist) : xx;
        var frontLine = side === 'us' ? bannerX + 220 : bannerX - 220;
        if ((side === 'us' ? pushed >= frontLine : pushed <= frontLine) && nearestFoe(pushed).d >= safeDist) return pushed;
        var behindX = Math.max(20, Math.min((TF.BATTLEFIELD_W || 5280) - 20, side === 'us' ? bannerX - 220 : bannerX + 220));
        if (nearestFoe(behindX).d >= safeDist) return behindX;
        var nfB = nearestFoe(behindX);
        var farX = nfB.x !== null ? (side === 'us' ? nfB.x - safeDist : nfB.x + safeDist) : behindX;
        farX = Math.max(20, Math.min((TF.BATTLEFIELD_W || 5280) - 20, farX));
        return nearestFoe(farX).d >= nearestFoe(behindX).d ? farX : behindX;
      };
      var x;
      if (type === 'miner') x = side === 'us' ? this.playerBanner.x + 220 : (this.enemyBanner ? this.enemyBanner.x - 220 : 5100);
      else {
        var anchorX = this.anchors[side];
        var holdDist = TF.SPAWN_FRONT_HOLD_PX || 600;
        var frontHeld = false;
        this.units.forEach(function (u) {
          if (u.alive && !u.dying && u.side === side && u.type !== 'miner' && Math.abs(u.container.x - anchorX) <= holdDist) frontHeld = true;
        });
        if (frontHeld) x = side === 'us' ? Math.max(bannerX + 220, anchorX - 400) : Math.min(bannerX - 220, anchorX + 400);
        else x = side === 'us' ? bannerX + 220 : bannerX - 220;
      }
      x = safeSpawnX(x);
      var u = TF.createUnit(this, this, { side: side, type: type, x: x, leaderId: leaderId, enemyStats: side === 'enemy' ? this.enemyStats : null });
      if (type === 'miner') {
        var econ = this.economyFor(side);
        u.spot = econ.freeSpot();
        if (u.spot) u.spot.miners.push(u);
      }
      this.updateAnchors(true);
      return u;
    },
    nearestEnemy: function (u, range) {
      var best = null, bestD = range + 1;
      var ux = u.container.x;
      this.units.forEach(function (o) {
        if (!o.alive || o.side === u.side) return;
        var d = Math.abs(o.container.x - ux);
        if (d <= range && d < bestD) { best = o; bestD = d; }
      });
      if (best) return best;
      // راية العدو كهدف إن كانت في المدى
      var banner = u.side === 'us' ? this.enemyBanner : this.playerBanner;
      if (banner && !banner.destroyed) {
        var bd = Math.abs(banner.x - ux);
        if (bd <= range + 120) {
          var self = this;
          return {
            isBanner: true, container: { x: banner.x },
            takeDamage: function (dmg, isArrow) {
              var dealt = banner.takeDamage(dmg, isArrow);
              if (u.side === 'us') self.enemyBannerAttacked = true;
              return dealt;
            }
          };
        }
      }
      return null;
    },
    fireArrow: function (u, target, dmg) {
      var fromX = u.container.x + (u.side === 'us' ? 60 : -60);
      var fromY = u.container.y - 180;
      var arrow = this.add.rectangle(fromX, fromY, 26, 5, 0xd8c27a);
      arrow.setDepth(20);
      // (إصلاح 0847، §6): زاوية إطلاق أولية نحو الهدف — كان السهم قضيباً
      // أفقياً ثابتاً بلا زاوية إطلاق أبداً.
      var tx0 = target.container.x, ty0 = target.isBanner ? TF.GROUND_Y - 300 : target.container.y - 180;
      arrow.setAngle(Phaser.Math.RadToDeg(Math.atan2(ty0 - fromY, tx0 - fromX)));
      this.arrows.push({ obj: arrow, target: target, dmg: dmg, speed: 900, side: u.side });
    },
    // opts اختياري: { size, dur, dx } — لتمييز أرقام الضرر الثقيل وتفريق
    // الأرقام المتزامنة (إصلاح 0847، §2)؛ الافتراضات تطابق السلوك القديم.
    floatText: function (x, y, text, color, opts) {
      opts = opts || {};
      var size = opts.size || 26, dur = opts.dur || 900, dx = opts.dx || 0;
      var t = this.add.text(x + dx, y, text, { fontSize: size + 'px', color: color, fontStyle: 'bold', stroke: '#000', strokeThickness: 4 }).setDepth(30);
      this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: dur, onComplete: function () { t.destroy(); } });
    },
    onUnitClicked: function (u, pointer) {
      if (this.over || this.paused) return;
      if (u.side !== 'us' || !u.alive) return;
      if (this.selected) this.selected.selRing.setVisible(false);
      this.selected = u;
      u.selRing.setVisible(true);
      this.refreshAbilityBtn();
      // (م-3، 0725 — توثيق لا تغيير سلوك): النقر على وحدة عدو يحرّك المحددة
      // نحوها فتشتبك معها (هجوم موجَّه) — معالج pointerdown أدناه يضع moveTarget
      // عند موضع النقر أياً كان؛ تلميح مرة واحدة عند أول تحديد في المعركة.
      if (!this._selectHintShown) {
        this._selectHintShown = true;
        this.tutorialText('انقر على عدو لمهاجمته — أو على الأرض للتحرك');
      }
      TF.log('selected ' + u.type);
    },
    onUnitDied: function (u) {
      if (u.spot) {
        var i = u.spot.miners.indexOf(u);
        if (i !== -1) u.spot.miners.splice(i, 1);
      }
      if (this.selected === u) { this.selected = null; this.refreshAbilityBtn(); }
      if (u.isLeader) {
        TF.log('leader killed: ' + u.leaderId);
        this.floatText(u.container.x, u.container.y - 320, 'سقط القائد!', '#ff8866');
        // انخفاض معنويات العدو: ضرر جنوده −10%
        this.units.forEach(function (o) { if (o.alive && o.side === 'enemy' && !o.isLeader) o.stats.dmg *= 0.9; });
        this.leaderReward = TF.LEADERS[u.leaderId].reward;
      }
      this.updateAnchors(true); // إغلاق الصف تلقائياً
    },
    onBannerThird: function (side) {
      var self = this;
      this.floatText(side === 'us' ? this.playerBanner.x : this.enemyBanner.x, 300, 'وصلت التعزيزات!', '#7fe07f'); // (ت-2، إصلاح 04:52) كان «نحن هنا للمساعدة!» — جملة إسعافية تظهر أيضاً لتعزيزات العدو
      for (var i = 0; i < 3; i++) this.spawnUnit(side, 'swordwrath', true);
      TF.sfx('training-ready'); // (ت-2، دورة 0541) تنبيه وصول التعزيزات — ملف موجود، بلا توليد جديد
      TF.log('banner third: free reinforcements for ' + side);
    },
    onBannerDestroyed: function (side) {
      if (this.over) return;
      this.over = true;
      TF.stopAmbient();
      TF.stopNasheeds();
      if (side === 'enemy') this.endVictory();
      else this.endDefeat();
    },

    // ---------- التدريب (طابور واحد) ----------
    trainUnit: function (type) {
      if (this.over || this.paused) return false;
      var def = TF.UNITS[type];
      var unlocked = TF.regionUnlockedUnits();
      // بوابات الفتح تسري في الحملة والصمود معاً (وثيقة §8.1: الصمود بوحدات الحملة المفتوحة فقط — Q-06)؛ البطولة بلا بوابات
      if (unlocked.indexOf(type) === -1 && this.mode !== 'tournament') {
        TF.log('unit locked: ' + type);
        // (م-5، 0452): النقر على وحدة مقفلة كان صامتاً تماماً فيظن اللاعب الزر معطلاً —
        // يشرح التلميح أرض الفتح من unlocks نفسها (الشام للرامي، العراق للرمّاح،
        // بلاد فارس للفارس، مصر لحامل الراية).
        TF.sfx('button-click');
        var unlockRegion = null;
        TF.REGIONS.forEach(function (rg) { if (rg.unlocks === 'unit:' + type) unlockRegion = rg; });
        this.tutorialText(unlockRegion ? 'مقفلة — افتح أرض ' + unlockRegion.name + ' أولاً' : 'هذه الوحدة مقفلة بعد');
        return false;
      }
      var econ = this.playerEconomy;
      if (!econ.canAfford(def.cost)) { TF.sfx('support-reject'); this.tutorialText('لا يكفي الذهب — درّب عمالاً أكثر'); return false; } // (ت-3، دورة 0541) توحيد الرفض: كان button-click فقط
      if (this.popUsed('us') + def.pop > TF.POP_CAP) { TF.sfx('support-reject'); this.tutorialText('سقف السكان 50 ممتلئ'); return false; } // (ت-3، دورة 0541) توحيد الرفض: كان بلا صوت إطلاقاً
      if (type === 'miner' && !econ.freeSpot()) { TF.sfx('support-reject'); this.tutorialText('البقع ممتلئة — 8 عمال كحد أقصى'); return false; } // (م-2، دورة 07:25) رفض العامل التاسع: بلا بقعة حرة يقف العامل خاملاً عند الراية إلى الأبد — يُرفض قبل الخصم كما رفضي الذهب والسكان
      econ.spend(def.cost);
      this.playerQueue.list.push(type);
      TF.log('queued ' + type);
      return true;
    },
    processQueue: function (queue, side, dt) {
      if (!queue.current && queue.list.length > 0) {
        var type = queue.list.shift();
        var def = TF.UNITS[type];
        var factor = side === 'enemy' && this.ai ? this.ai.trainFactor : 1;
        var hamasa = side === 'us' && this.hamasaUntil > this.elapsed ? 0.5 : 1;
        queue.current = type;
        queue.total = def.trainTime * factor * hamasa;
        queue.remaining = queue.total;
      }
      if (queue.current) {
        queue.remaining -= dt;
        if (queue.remaining <= 0) {
          var done = queue.current;
          queue.current = null;
          // (م-2، دورة 07:25) سباق الطابور: قد تُحجز البقعة الأخيرة بين تدريب
          // العامل وظهوره (طابور عاملين وبقعة واحدة حرة) فيظهر بلا بقعة ويقف
          // خاملاً عند الراية — يُسترد الذهب ولا يظهر العامل أصلاً، كرفض
          // trainUnit نفسه. لطرفنا فقط: ذهب العدو داخلي ولا يراه اللاعب.
          if (done === 'miner' && side === 'us' && !this.playerEconomy.freeSpot()) {
            this.playerEconomy.deposit(TF.UNITS[done].cost);
            TF.sfx('support-reject'); this.tutorialText('البقع ممتلئة — 8 عمال كحد أقصى');
            TF.log('miner spawn refused: no free spot, refunded ' + TF.UNITS[done].cost);
          } else {
          var u = this.spawnUnit(side, done, false);
          if (side === 'us') {
            // ح-3: في الحجاز التعليمية، عند اكتمال أول مقاتل ذكّر اللاعب بزر الهجوم —
            // فلا يتبع تلميح «درّب عمالاً» حرفياً إلى الأبد بلا قتال.
            if (done !== 'miner' && !this._attackHintShown && this.regionId === 'hijaz' && this.battleNo === 1 && this.mode === 'campaign') {
              this._attackHintShown = true;
              // (ح-جديد-1، إصلاح 07:25) تعليم النقر المباشر: المرساة تتوقف قبل راية
              // العدو بـ 700 بكسل فلا يبلغها المشاة تلقائياً، والنقر قرب الراية هو
              // الطريق اليدوي الوحيد في المناطق 1–3 — نص فقط، بلا تغيير توازن.
              this.tutorialText('اضغط «هجوم» ليتقدّم جيشك نحو العدو — وللهجوم على الراية حدّد وحدة ثم انقر قرب الراية');
            }
            TF.sfx('training-ready'); // تنبيه اكتمال تدريب مخصص (نقرتان خفيفتان) — مميز عن صيحة الوحدة نفسها (م-1، دورة 0256)
            TF.voice(TF.UNITS[done].voice, { defer: true }); // (ت-1، دورة 0643) صيحة معلومة تميّز نوع الوحدة — تُؤجَّل حتى انقضاء فجوة الـ 200ms بدل أن تُبتلع
            this.floatText(u.container.x, u.container.y - 300, TF.UNITS[done].cry, '#ffffff');
          }
          TF.log('trained ' + done + ' (' + side + ')');
          }
        }
      }
    },

    // ---------- أفعال الدعم ----------
    useSupport: function (id) {
      // (م-3، 0452): أفعال الدعم لا تعمل أثناء الإيقاف — كان الحارس يفحص
      // usedSupport وover فقط فتُفعَّل النفير/الطبابة خلف لوحة الإيقاف.
      if (this.usedSupport[id] || this.over || this.paused) return;
      this.usedSupport[id] = true;
      var self = this;
      if (id === 'nafir') {
        // النفير: صيحة نفير ترفع سرعة هجوم الجيش +50% لمدة 10 ث — معنويات لا عبادة، ولا مضاعفة ضرر
        this.nafirUntil = this.elapsed + 10;
        TF.voice('support-nafir'); // صيحة «النفير!» + دقة طبل — ملف مخصص (ح-3)، لا حوافر الفارس بعد اليوم
        this.floatText(960, 300, 'النفير! سرعة الهجوم +50%', '#ffd700');
        TF.log('support: nafir attack speed +50% 10s');
      } else if (id === 'tibabba') {
        // الطبابة: علاج ميداني يشفي الوحدات تدريجياً خلال 10 ث (+50% من الصحة القصوى إجمالاً) — لا شفاء فوري. (الوثائق: +50 صحة ثابتة لكل وحدة — توحيد الصيغة قرار #8 لعلي)
        this.tibabbaUntil = this.elapsed + 10;
        TF.sfx('support-tibabba'); // سكب ماء خافت + نغمة هادئة (ح-3)
        this.floatText(960, 300, 'الطبابة — شفاء تدريجي', '#7fe07f');
        TF.log('support: tibabba gradual heal 10s');
      } else if (id === 'madad') {
        // المدد تُحسب في سقف السكان (50): تُرسَل الوحدات واحدة واحدة ما دام هناك مكان (إرسال جزئي — لا «الكل أو لا شيء»)؛ وإن امتلأ السكان كلياً لم يصل أحد ويُسترد الثمن وتُعاد خانة الدعم (إصلاح 04:06). التشكيلة 3+2 والقاعدة الجزئية هما النظام القديم الحي؛ الوثائق تقول 2+2 مع رفض كامل — توحيدهما قرار #5 لعلي
        var spawned = 0;
        var self2 = this;
        ['swordwrath', 'swordwrath', 'swordwrath', 'archer', 'archer'].forEach(function (t) {
          if (self2.popUsed('us') + TF.UNITS[t].pop <= TF.POP_CAP) { self2.spawnUnit('us', t, true); spawned++; }
        });
        // وصل المدد: صيحة + خطى مسير؛ وإن لم يصل أحد (السكان ممتلئ) طرقة رفض بدل الصيحة
        // واسترداد الثمن كاملاً — فلا يضيع 80 ديناراً بلا وحدات (م-3)
        if (spawned > 0) TF.voice('support-madad');
        else { TF.sfx('support-reject'); TF.State.addDinars(TF.SUPPORT.madad.price); this.usedSupport[id] = false; /* إصلاح 04:06: الرفض الكامل (لم يصل أحد) كان يستهلك خانة دعم رغم استرداد الثمن — تُعاد الخانة فيُتاح الفعل مجدداً */ }
        this.floatText(960, 300, spawned > 0 ? 'وصل المدد! (' + spawned + ' وحدات)' : 'السكان ممتلئ — لم يصل أحد، استُردت ' + TF.SUPPORT.madad.price + ' ديناراً', '#7fe07f');
        TF.log('support: madad spawned ' + spawned + '/5 (pop-counted)');
      } else if (id === 'hamasa') {
        // حماسة الراية (الكود الحي): تسريع تدريب 50% + سرعة حركة +20% لمدة 20 ث — السعر 15 ثابت في كل المصادر. (الوثائق: 30 ث تسريع تدريب فقط بلا سرعة — توحيد المدة والأثر قرار #6 لعلي)
        this.hamasaUntil = this.elapsed + 20;
        TF.sfx('support-hamasa'); // دقات طبل متصاعدة (ح-3)
        TF.voice('standard-bearer'); // صيحة الراية: «الراية مرفوعة! لا إله إلا الله!»
        this.floatText(960, 300, 'حماسة الراية! تدريب أسرع + سرعة +20%', '#ffd700'); // (ت-جديد-1، إصلاح 07:25) نص الطفو كان يخفي نصف الأثر (+20% سرعة حركة 20ث) — نص فقط، بلا تغيير توازن
      }
      this.refreshSupportBtns();
    },

    // ---------- الصمود ----------
    startWave: function (n) {
      this.survivalWave = n;
      var comp = n <= 15 ? TF.SURVIVAL_WAVES[n] : this.waveComp(n);
      this.waveTotal = 0;
      var self = this;
      Object.keys(comp).forEach(function (t) { self.waveTotal += comp[t]; });
      this.waveSpawned = 0; this.waveActive = true;
      this.waveQueue = [];
      Object.keys(comp).forEach(function (t) { for (var i = 0; i < comp[t]; i++) self.waveQueue.push(t); });
      this.waveTimer = 0;
      this.floatText(960, 300, 'الموجة ' + n + ' — ' + this.waveTotal + ' عدو', '#ff8866');
      TF.log('survival wave ' + n + ' total ' + this.waveTotal);
    },
    // تنبيه 04:06 (ح-3): هذه الصيغة تنفجر بعد الموجة 15 — الموجة 16 = 49 وحدة، 20 = 78، 30 = 152 (مقابل 33/41/61 بصيغة الوثائق 3+2(n−1))؛ والفارس +1 ثابت لا يتدرج، وحامل الراية لا يظهر أبداً. الاستبدال بصيغة الوثائق وإدخال حامل الراية من الموجة 10 عمل لاحق بعد قرار علي #1 — لا يُغيَّر السلوك هنا.
    waveComp: function (n) {
      var base = TF.SURVIVAL_WAVES[15];
      var extra = (n - 15) * 4;
      return { swordwrath: base.swordwrath + extra, archer: base.archer + Math.floor(extra / 2), spearton: base.spearton + Math.floor(extra / 3), horseman: base.horseman + 1 };
    },
    survivalWaveCleared: function () {
      var n = this.survivalWave;
      var dinars = TF.survivalWaveDinars(n); // 10 + 5 لكل موجة (الموجة 10 = 55)
      if (n === 5) dinars += 50; else if (n === 10) dinars += 100; else if (n === 15) dinars += 200;
      TF.State.addDinars(dinars);
      var s = TF.State.get();
      if (n > s.survivalBest) { s.survivalBest = n; TF.State.save(); }
      this.floatText(960, 300, 'صمدت! +' + dinars + ' دينار', '#ffd700');
      TF.sfx('flag-plant'); // (ت-2، دورة 0541) صوت صفاء الموجة — ملف موجود، بلا توليد جديد
      this.playerEconomy.deposit(150);
      this.waveRest = 10;
      this.waveActive = false;
      TF.log('wave cleared ' + n + ' +' + dinars + ' dinars');
    },

    // ---------- النهاية ----------
    endVictory: function () {
      var self = this;
      TF.sfx('victory'); TF.voice('slogan');
      var goldLeft = Math.floor(this.playerEconomy.gold);
      var conversion = TF.goldToDinars(goldLeft);
      var result = { mode: this.mode, regionId: this.regionId, battleNo: this.battleNo, tournamentRound: this.tournamentRound, goldLeft: goldLeft, conversion: conversion, leaderReward: this.leaderReward || 0, dinars: 0, opened: false };
      if (this.mode === 'campaign') {
        result.dinars = TF.BATTLE_DINARS[this.battleNo - 1] || 0; // (ح-1، 0643): معركة بلا مكافأة (كـ 4 الشبحية) تعطي 0 لا undefined فيفسد addDinars الرصيد بـ NaN
        var wasCompleted = TF.State.isCompleted(this.regionId); // قبل التسجيل: إعادة معركة في أرض مفتوحة
        // (إصلاح 0847 §3-أ): يُمرَّر رقم المعركة — بلا تمريره كان أي فوز يزيد
        // العدّاد فأكملت إعادة المعركة 1 الأرضَ كلها
        var opened = TF.State.addWin(this.regionId, this.battleNo);
        result.opened = opened;
        result.alreadyCompleted = wasCompleted && !opened; // لشاشة النصر: سطر «إعادة معركة» بدل عدّاد الفتح (ح-5)
        result.battlesLeft = 3 - TF.State.winsInRegion(this.regionId); // لسطر «بقيت N» في Victory.js (يُحسب من السجل لا من رقم المعركة)
        var r = this.region;
        // مكافأة الفرع الجانبي: +100 دينار عند فتح الأرض فقط (الفوز بالمعركة 3) — مرة واحدة، لا مع كل إعادة
        if (opened && r.unlocks.indexOf('dinars:') === 0) {
          var bonus = parseInt(r.unlocks.split(':')[1], 10);
          TF.State.addDinars(bonus);
          result.branchBonus = bonus;
        }
        // مكافأة قتل القائد: مرة واحدة لكل زعيم (إعادة المعركة بعد قتله لا تدفع مجدداً)
        if (result.leaderReward) {
          var sv = TF.State.get();
          if (sv.leadersKilled && sv.leadersKilled[r.leader]) { result.leaderReward = 0; }
          else { sv.leadersKilled = sv.leadersKilled || {}; sv.leadersKilled[r.leader] = true; TF.State.save(); }
        }
        TF.State.addDinars(result.dinars + conversion + result.leaderReward);
      } else if (this.mode === 'survival') {
        result.dinars = 0;
      } else if (this.mode === 'tournament') {
        result.dinars = this.tournamentRound === 4 ? TF.TOURNAMENT_WIN_DINARS : [100, 150, 200, 500][this.tournamentRound - 1];
        TF.State.addDinars(result.dinars + conversion);
        var st = TF.State.get();
        st.tournamentBest = Math.max(st.tournamentBest, this.tournamentRound);
        if (this.tournamentRound === 4) st.tournamentWins += 1;
        TF.State.save();
      }
      // نجوم الإنجاز (م-5): من صحة رايتنا المتبقية عند النصر — تُرسم في Victory.js
      result.stars = TF.starsFor(Math.max(0, this.playerBanner.hp / this.playerBanner.maxHp));
      // (إصلاح 0847 §3-ب): أفعال الدعم غير المستعملة تبقى مع اللاعب — في
      // البطولة تُمرَّر للدور التالي عبر Victory.js (لا تُشترى من جديد)
      result.supportLeft = (this.support || []).filter(function (id) { return !self.usedSupport[id]; });
      // م-3: حفظ أفضل نجوم لكل منطقة (لا تُمحى بإعادة اللعب أو إغلاق التطبيق)
      if (this.mode === 'campaign' && typeof result.stars === 'number') {
        TF.State.recordStars(this.regionId, result.stars);
      }
      TF.log('victory: dinars=' + result.dinars + ' conversion=' + conversion + ' opened=' + result.opened);
      this.time.delayedCall(2600, function () { self.scene.start('Victory', result); }); // يمهل انسحاب حامل الراية
    },
    endDefeat: function () {
      var self = this;
      TF.sfx('defeat');
      TF.log('defeat: no dinars, wins kept');
      this.time.delayedCall(2600, function () { // يمهل انسحاب حامل الراية
        self.scene.start('Defeat', { mode: self.mode, regionId: self.regionId, battleNo: self.battleNo, tournamentRound: self.tournamentRound });
      });
    },

    // ---------- HUD ----------
    buildHUD: function () {
      var self = this;
      // شريط علوي
      this.add.rectangle(960, 75, 1920, 150, 0x0d0a06, 0.85).setScrollFactor(0).setDepth(100);
      // أزرار التدريب الست
      this.trainBtns = {};
      var unlocked = TF.regionUnlockedUnits();
      TF.UNIT_ORDER.forEach(function (id, i) {
        var def = TF.UNITS[id];
        var x = 90 + i * 130, y = 75;
        var isUn = unlocked.indexOf(id) !== -1 || self.mode === 'tournament'; // الصمود مقيّد بوحدات الحملة المفتوحة (Q-06)
        var btn = self.add.container(x, y).setScrollFactor(0).setDepth(101);
        var bg = self.add.rectangle(0, 0, 112, 120, isUn ? 0x2b2118 : 0x333333).setStrokeStyle(2, 0xc9a227);
        var icon = self.add.image(0, -22, 'icon-' + def.tex).setDisplaySize(64, 64); // (م-1، 0725): أيقونة UI المربعة بمفتاح icon-unit-<id> لا unit-<id> — الأخير للجسم الكامل (احتياطي المعركة)
        var cost = self.add.text(0, 38, def.cost + ' ذهب', { fontSize: '20px', color: isUn ? '#ffd700' : '#aaaaaa', fontStyle: 'bold' }).setOrigin(0.5); // (ت-5، 0452): «ذ» وحدها غامضة (ذهب أم دينار؟) — الكلمة كاملة بخط 20 فتتسع «1500 ذهب» (97 بكسلاً) في زر 112؛ (ت-2، 0541): سعر المقفلة رمادي باهت لا ذهبي فيوحي بأنه غير قابل للشراء بعد
        var cd = self.add.text(0, -58, '', { fontSize: '24px', color: '#7fe07f', fontStyle: 'bold' }).setOrigin(0.5); // (ت-3، 0541): كان y=−62 بخط 26 فيلامس الرقم الحافة العلوية (y≈0)؛ أُنزل إلى −58 بخط 24 فيمتد y ‏5..29
        btn.add([bg, icon, cost, cd]);
        btn.setSize(112, 120);
        btn.setInteractive({ useHandCursor: true });
        btn.on('pointerdown', function () { self.trainUnit(id); });
        btn._bg = bg; btn._cd = cd; btn._locked = !isUn;
        if (!isUn) { var lock = self.add.image(0, -22, 'icon-lock').setDisplaySize(40, 40); btn.add(lock); }
        self.trainBtns[id] = btn;
      });
      // الذهب والسكان
      this.goldTxt = this.add.text(1500, 45, '', { fontSize: '34px', color: '#ffd700', fontStyle: 'bold' }).setScrollFactor(0).setDepth(101);
      this.popTxt = this.add.text(1500, 105, '', { fontSize: '28px', color: '#ffffff' }).setScrollFactor(0).setDepth(101);
      // أوامر الجيش
      this.orderBtns = {};
      [['attack', 'هجوم', 1010], ['defend', 'دفاع', 1180], ['fortify', 'تحصّن', 1350]].forEach(function (o) {
        var b = TF.ui.btn(self, o[2], 75, 150, 100, o[1], function () { self.setOrder('us', o[0]); }, { fontSize: 30 });
        b.setScrollFactor(0).setDepth(101);
        self.orderBtns[o[0]] = b;
      });
      this.refreshOrderBtns();
      // زر الإيقاف بأيقونة btn-pause (م-9، نقد 0256) بدل نص «II» — الأيقونة كانت تُحمَّل بلا استعمال
      var pauseBtn = this.add.container(1860, 75).setScrollFactor(0).setDepth(101);
      var pauseBg = this.add.rectangle(0, 0, 90, 100, 0x2b2118, 0.92).setStrokeStyle(3, 0xc9a227);
      var pauseIcon = this.add.image(0, 0, 'btn-pause').setDisplaySize(56, 56);
      pauseBtn.add([pauseBg, pauseIcon]);
      pauseBtn.setSize(90, 100);
      pauseBtn.setInteractive({ useHandCursor: true });
      pauseBtn.on('pointerover', function () { pauseBg.setFillStyle(0x4a3a22); });
      pauseBtn.on('pointerout', function () { pauseBg.setFillStyle(0x2b2118); });
      pauseBtn.on('pointerdown', function () { if (self.paused || self.over) return; TF.sfx('button-click'); self.showPause(); }); // (ت-1، 0541): كان الصوت يُعزف قبل الحارس فيُسمع نقر بلا فعل عند إعادة النقر وهو موقوف
      // شريطا صحة الرايتين أعلى الشاشة (أخضر لنا، أحمر للعدو) مع رقم الصحة
      // وتسمية صغيرة عند الطرف الخارجي لكل شريط (ت-6، 0541): كانا بلا تسمية
      // فيُفسَّران باللون وحده فلا يعرف اللاعب الجديد أيهما رايتنا.
      this.bannerBarUsBg = this.add.rectangle(760, 168, 380, 26, 0x222222).setScrollFactor(0).setDepth(101).setStrokeStyle(2, 0xffffff);
      this.bannerBarUs = this.add.rectangle(760, 168, 376, 20, 0x2fae4e).setScrollFactor(0).setDepth(101);
      this.bannerBarUsTxt = this.add.text(760, 200, '', { fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(101);
      this.add.text(558, 168, 'رايتنا', { fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(101);
      this.bannerBarEnBg = this.add.rectangle(1160, 168, 380, 26, 0x222222).setScrollFactor(0).setDepth(101).setStrokeStyle(2, 0xffffff);
      this.bannerBarEn = this.add.rectangle(1160, 168, 376, 20, 0xc0392b).setScrollFactor(0).setDepth(101);
      this.bannerBarEnTxt = this.add.text(1160, 200, '', { fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(101);
      // في الصمود بلا راية عدو فلا تسمية يميناً (الشريط الأحمر نفسه يُخفى في refreshHUD)
      if (this.enemyBanner) this.add.text(1362, 168, 'راية العدو', { fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(101);
      // عنوان المعركة
      var title = this.mode === 'survival' ? 'الصمود — الموجة ' + this.survivalWave
        : this.mode === 'tournament' ? 'البطولة — الدور ' + this.tournamentRound
        : this.region.name + ' — المعركة ' + this.battleNo;
      this.add.text(960, 245, title, { fontSize: '30px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#00000088', padding: { x: 12, y: 4 } }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
      // شريط أفعال الدعم السفلي + زر القدرة
      this.supportBtns = {};
      var sx = 120;
      this.support.forEach(function (id) {
        var sp = TF.SUPPORT[id];
        var b = TF.ui.btn(self, sx, 1010, 190, 90, sp.name, function () { self.useSupport(id); }, { fontSize: 28 });
        b.setScrollFactor(0).setDepth(101);
        self.supportBtns[id] = b;
        sx += 210;
      });
      this.abilityBtn = TF.ui.btn(this, 1740, 1010, 300, 90, 'قدرة الوحدة', function () {
        // (م-3، 0452): زر القدرة لا يعمل أثناء الإيقاف؛ (م-2، 0452): الضغط أثناء
        // التهدئة يشرح بدل الصمت — useAbility نفسها ترجع بصمت عند abilityCd > 0.
        if (self.paused || self.over) return;
        if (self.selected) {
          var cd = self.abilityCdLeft(self.selected);
          if (cd > 0) { self.tutorialText('القدرة غير جاهزة بعد (' + cd + 'ث)'); return; }
          self.selected.useAbility();
        }
        self.refreshAbilityBtn();
      }, { fontSize: 28 });
      this.abilityBtn.setScrollFactor(0).setDepth(101);
      this.abilityBtn.setVisible(false);
      this.selTxt = this.add.text(1560, 940, '', { fontSize: '26px', color: '#ffffff' }).setOrigin(0.5).setScrollFactor(0).setDepth(101); // (ت-1، 0406): كان y=960 فيلامس اسم الوحدة الحافة العلوية لزر القدرة (y=965)؛ رُفع إلى 940
      // تلميح تعليمي
      this.hintTxt = this.add.text(960, 900, '', { fontSize: '30px', color: '#ffffff', backgroundColor: '#000000aa', padding: { x: 14, y: 8 } }).setOrigin(0.5).setScrollFactor(0).setDepth(101).setVisible(false);
      // إدخال: نقر على الأرض لتحريك الوحدة المحددة؛ والنقر على وحدة عدو
      // يحرّكها نحوها أيضاً فتشتبك معها (هجوم موجَّه — م-3، 0725: موثَّق بتلميح
      // عند أول تحديد في onUnitClicked؛ إلغاؤه قرار تصميم يُسأل عنه علي)
      this.input.on('pointerdown', function (p) {
        if (self.over || self.paused) return;
        if (p.y < 260 || p.y > 950) return; // خارج منطقة اللعب (HUD)
        if (self.selected && self.selected.alive) {
          var worldX = p.x + self.cameras.main.scrollX;
          var tx = Phaser.Math.Clamp(worldX, 350, 4930);
          self.selected.moveTarget = { x: tx, y: TF.GROUND_Y };
          // (إصلاح 0847، §1): علامة أمر تحريك — دائرة ذهبية تتلاشى في 0.5 ث
          // عند نقطة الأمر؛ كان النقر على الأرض بلا أي رد فعل بصري.
          if (self._moveMarker) { self._moveMarker.destroy(); self._moveMarker = null; }
          if (self._moveMarkerDot) { self._moveMarkerDot.destroy(); self._moveMarkerDot = null; }
          var mk = self.add.circle(tx, TF.GROUND_Y, 26, 0xc9a227, 0.25).setStrokeStyle(3, 0xffd700).setDepth(15);
          var dot = self.add.circle(tx, TF.GROUND_Y, 5, 0xffd700, 0.9).setDepth(15);
          self._moveMarker = mk; self._moveMarkerDot = dot;
          self.tweens.add({ targets: [mk, dot], alpha: 0, scale: 1.3, duration: 500, onComplete: function () { mk.destroy(); dot.destroy(); if (self._moveMarker === mk) self._moveMarker = null; if (self._moveMarkerDot === dot) self._moveMarkerDot = null; } });
        }
      });
    },
    refreshOrderBtns: function () {
      var self = this;
      Object.keys(this.orderBtns).forEach(function (k) {
        var b = self.orderBtns[k];
        b._bg.setFillStyle(self.order === k ? 0x2fae4e : 0x2b2118);
      });
    },
    refreshSupportBtns: function () {
      var self = this;
      Object.keys(this.supportBtns).forEach(function (id) {
        var b = self.supportBtns[id];
        if (self.usedSupport[id]) b.setEnabled(false);
      });
    },
    refreshAbilityBtn: function () {
      if (!this.selected || !this.selected.alive) { this.abilityBtn.setVisible(false); this.selTxt.setText(''); return; }
      // (م-5، إصلاح 04:52) القائد وحامل الراية بلا قدرة (abilityName '—') — يُخفى الزر
      // بدل عرضه ميتاً بلا وظيفة؛ الهالة سلبية فلا قدرة تُخترع لهما هنا.
      if (this.selected.abilityName() === '—') { this.abilityBtn.setVisible(false); this.selTxt.setText(TF.UNITS[this.selected.type] ? TF.UNITS[this.selected.type].name : 'القائد'); return; }
      this.abilityBtn.setVisible(true);
      // (م-2، 0452): تسمية القدرة مع ثواني التهدئة المتبقية + تريّث رمادي أثناءها —
      // تُحدَّث كل إطار من refreshAbilityCooldown لأن التهدئة تنقص في update.
      this.abilityBtn._txt.setText(this.abilityBtnLabel(this.selected));
      this.abilityBtn.fitText(); // (ت-9، 0541): إعادة الملاءمة بعد تغيير التسمية — setText وحده كان يتجاوزها
      this.abilityBtn.setGreyed(this.abilityCdLeft(this.selected) > 0);
      this._abilityLabel = this.abilityBtn._txt.text;
      this.selTxt.setText(TF.UNITS[this.selected.type] ? TF.UNITS[this.selected.type].name : 'القائد');
    },
    // مفتاح التهدئة لكل نوع — يطابق abilityCd في units.js حرفياً
    // (قفزة 5ث، سهام مركّزة 30ث، شحنة 10ث، همّة 60ث؛ جدار الدرع 1ث للاعب — م-3، دورة 0541).
    abilityCdKey: function (type) {
      return { swordwrath: 'leap', archer: 'rain', horseman: 'charge', miner: 'hustle', spearton: 'wall' }[type] || null;
    },
    abilityCdLeft: function (u) {
      var k = this.abilityCdKey(u.type);
      if (!k || !u.abilityCd) return 0;
      return Math.max(0, Math.ceil(u.abilityCd[k]));
    },
    abilityBtnLabel: function (u) {
      var n = u.abilityName();
      var cd = this.abilityCdLeft(u);
      return cd > 0 ? n + ' (' + cd + 'ث)' : n;
    },
    // تحديث عدّاد التهدئة كل إطار — يغيّر النص واللون فقط عند تغيّر الثانية المعروضة
    refreshAbilityCooldown: function () {
      if (!this.abilityBtn || !this.abilityBtn.visible || !this.selected || !this.selected.alive) return;
      var label = this.abilityBtnLabel(this.selected);
      if (label !== this._abilityLabel) {
        this._abilityLabel = label;
        this.abilityBtn._txt.setText(label);
        this.abilityBtn.fitText(); // (ت-9، 0541): إعادة الملاءمة بعد تغيير التسمية
        this.abilityBtn.setGreyed(this.abilityCdLeft(this.selected) > 0);
      }
    },
    tutorialText: function (msg) {
      this.hintTxt.setText(msg).setVisible(true);
      var self = this;
      // (ت-2، 0452): إلغاء مؤقت الإخفاء السابق قبل جدولة الجديد — تلميح ثانٍ
      // كان يخفيه مؤقت الأول قبل أوانه.
      if (this._hintTimer) this._hintTimer.remove(false);
      this._hintTimer = this.time.delayedCall(4000, function () { if (self.hintTxt) self.hintTxt.setVisible(false); });
    },

    // ---------- الشريط المصغّر ----------
    buildMinimap: function () {
      var self = this;
      this.minimap = this.add.graphics().setScrollFactor(0).setDepth(102);
      this.minimapBg = this.add.rectangle(960, 1040, 560, 44, 0x000000, 0.6).setScrollFactor(0).setDepth(101).setStrokeStyle(2, 0xc9a227);
      // تسمية الشريط المصغّر (م-8، 0406): كان بلا أي تسمية فلا يعرف اللاعب الجديد
      // أنه قابل للنقر أو ماذا يمثل؛ فوق الشريط مباشرة (y≈990) بلا تداخل مع الأزرار
      this.add.text(960, 990, 'الخريطة — اضغط للانتقال', { fontSize: '20px', color: '#f5e9c8', backgroundColor: '#00000088', padding: { x: 10, y: 3 } }).setOrigin(0.5).setScrollFactor(0).setDepth(101);
      this.minimapZone = this.add.zone(960, 1040, 560, 44).setInteractive({ useHandCursor: true }).setScrollFactor(0).setDepth(103);
      this.minimapZone.on('pointerdown', function (p) {
        // (م-3، 0452): الشريط المصغّر لا يحرّك الكاميرا أثناء الإيقاف.
        if (self.paused || self.over) return;
        var frac = Phaser.Math.Clamp((p.x - 680) / 560, 0, 1);
        self._camTargetX = frac * (TF.BATTLEFIELD_W - 1920);
      });
    },
    drawMinimap: function () {
      var g = this.minimap;
      g.clear();
      var x0 = 680, w = 560, y0 = 1018, h = 44;
      var sx = w / TF.BATTLEFIELD_W;
      g.fillStyle(0x3a2f1d, 1); g.fillRect(x0, y0, w, h);
      g.fillStyle(0x2fae4e, 1); g.fillRect(x0 + 300 * sx - 3, y0 + 8, 6, 28);
      if (this.enemyBanner) { g.fillStyle(0xc0392b, 1); g.fillRect(x0 + 4980 * sx - 3, y0 + 8, 6, 28); }
      var self = this;
      this.units.forEach(function (u) {
        if (!u.alive) return;
        g.fillStyle(u.side === 'us' ? 0xffffff : 0xff5555, 1);
        g.fillCircle(x0 + u.container.x * sx, y0 + 22, 3);
      });
      g.lineStyle(2, 0xffd700, 1);
      g.strokeRect(x0 + this.cameras.main.scrollX * sx, y0 + 2, 1920 * sx, h - 4);
    },

    setupCameraDrag: function () {
      // سحب سلس: الكاميرا تتبع هدفاً (lerp بـ delta time) لا تقفز مع المؤشر
      var self = this, dragging = false, lastX = 0;
      this._camTargetX = 0;
      this.input.on('pointerdown', function (p) {
        // (م-3، 0452): لا يبدأ السحب أثناء الإيقاف (الحركة نفسها كانت محروسة أصلاً).
        if (!self.paused && p.y > 260 && p.y < 950) { dragging = true; lastX = p.x; }
      });
      this.input.on('pointermove', function (p) {
        if (!dragging || self.paused) return;
        self._camTargetX = Phaser.Math.Clamp(self._camTargetX - (p.x - lastX), 0, TF.BATTLEFIELD_W - 1920);
        lastX = p.x;
      });
      this.input.on('pointerup', function () { dragging = false; });
    },

    // ---------- الإيقاف المؤقت ----------
    showPause: function () {
      if (this.over || this.paused) return;
      this.paused = true;
      this.tweens.pauseAll();
      var self = this;
      this.pausePanel = this.add.container(960, 540).setScrollFactor(0).setDepth(200);
      var bg = this.add.rectangle(0, 0, 800, 700, 0x1a140d, 0.97).setStrokeStyle(4, 0xc9a227);
      var t = this.add.text(0, -250, 'إيقاف مؤقت', { fontSize: '56px', color: '#f5e9c8', fontStyle: 'bold' }).setOrigin(0.5);
      this.pausePanel.add([bg, t]);
      var mkBtn = function (y, label, cb) {
        var b = TF.ui.btn(self, 0, y, 420, 80, label, cb, { fontSize: 32 });
        b.setScrollFactor(0);
        self.pausePanel.add(b);
        return b;
      };
      mkBtn(-140, 'استئناف', function () { self.hidePause(); });
      mkBtn(-40, 'إعادة المعركة', function () {
        TF.stopNasheeds();
        // الإعادة تُبقي أفعال الدعم المشتراة (دُفع ثمنها عند بدء المعركة) والموجة الحالية في الصمود (Q-16)
        self.scene.restart({ regionId: self.regionId, battleNo: self.battleNo, mode: self.mode, support: self.support.slice(), tournamentRound: self.tournamentRound, survivalWave: self.survivalWave });
      });
      mkBtn(60, 'الخروج للخريطة', function () { TF.stopAmbient(); TF.stopNasheeds(); self.scene.start('Map'); });
      var snd = TF.State.get().settings.sound;
      var sndBtn = mkBtn(160, snd ? 'الصوت: مفعّل' : 'الصوت: مكتوم', function () {
        var s = TF.State.get();
        s.settings.sound = !s.settings.sound; TF.State.save(); TF.applySoundSettings();
        sndBtn._txt.setText(s.settings.sound ? 'الصوت: مفعّل' : 'الصوت: مكتوم');
        sndBtn.fitText(); // (ت-1، 0643): إعادة الملاءمة بعد تغيير التسمية
      });
      // مفتاح أناشيد المعارك (صوت بشري فقط — مغلقة افتراضياً): يفعّلها/يوقفها فوراً داخل المعركة
      var nsLabel = function () { return 'الأناشيد: ' + (TF.State.get().settings.nasheeds ? 'مفعّلة' : 'مغلقة'); };
      var nsBtn = mkBtn(240, nsLabel(), function () {
        var on = !TF.State.get().settings.nasheeds;
        TF.State.setNasheeds(on); TF.applySoundSettings();
        nsBtn._txt.setText(nsLabel());
        nsBtn.fitText(); // (ت-1، 0643): إعادة الملاءمة بعد تغيير التسمية
        if (on) TF.startNasheeds(); else TF.stopNasheeds();
      });
      this.pausePanel.add(this.add.text(0, 310, 'مستوى الصوت: ' + Math.round(TF.State.get().settings.volume * 100) + '٪  (من الإعدادات)', { fontSize: '26px', color: '#cccccc' }).setOrigin(0.5));
    },
    hidePause: function () {
      if (!this.paused) return;
      this.paused = false;
      if (this.pausePanel) { this.pausePanel.destroy(); this.pausePanel = null; }
      this.tweens.resumeAll();
    },

    // ---------- التحديث ----------
    update: function (time, delta) {
      var dt = Math.min(delta / 1000, 0.1); // delta time — ثوانٍ
      // (ت-1، إصلاح 05:41) الخنق كان 0.05ث فتسير اللعبة بنصف السرعة تحت 20 إطار/ث؛
      // 0.1ث يبقي الزمن حقيقياً حتى 10 إطار/ث — الحركة خطية بلا فيزياء قفزات
      // (أكبر خطوة للإطار 0.1ث ≈ 33 بكسلاً للفارس، ونصف قطر صدمة الشحنة 120
      // بكسلاً فلا اختراق)، وسقف وضع الاختبار 0.5ث بلا تغيير. يبقى قياس معدل
      // الإطارات حياً على جهاز مطلوباً قبل أي رفع آخر للسقف.
      // في وضع الاختبار فقط: تسريع وقت اللعبة ×10 (العرض البرمجي بطيء تحت SwiftShader)
      if (this.testMode) dt = Math.min(dt * 10, 0.5);
      // الاختبار يعمل حتى بعد انتهاء المعركة (خطوة التحقق الأخيرة بعد النصر — وإلا مات الاختبار مع update)
      if (this.testMode && !this.paused) this.runTests(dt);
      if (this.over || this.paused) return;
      this.elapsed += dt;
      this.playerEconomy.update(dt);
      this.enemyEconomy.update(dt);
      // الطبابة: شفاء تدريجي +5% من الصحة القصوى كل ثانية لمدة 10 ث (+50% إجمالاً)
      if (this.tibabbaUntil > this.elapsed) {
        this.units.forEach(function (u) { if (u.alive && u.side === 'us') u.heal(u.maxHp * 0.05 * dt); });
      }
      this.processQueue(this.playerQueue, 'us', dt);
      this.processQueue(this.enemyQueue, 'enemy', dt);
      if (this.ai) this.ai.update(dt);
      // الصمود: إرسال الموجة + الراحة بين الموجات
      if (this.mode === 'survival') this.updateSurvival(dt);
      // رماة القلعة: كل 3 محصّنة = رامٍ واحد، بحد أقصى 6
      this._castleT = (this._castleT || 0) + dt;
      if (this._castleT > 1.67) { this._castleT = 0; this.castleArchers(); }
      // تحديث الوحدات
      var self = this;
      this.units.slice().forEach(function (u) { TF.updateUnit(u, dt, self); });
      // إزالة الميتة من القائمة
      this.units = this.units.filter(function (u) { return u.alive || u.dying; });
      // م-6: أول اشتباك — أول لحظة تتضرر فيها أي وحدة حية، مع تخلف الصفوف عندها
      if (this.firstClashT === null) {
        var clashed = false;
        this.units.forEach(function (u) { if (u.alive && u.hp < u.maxHp) clashed = true; });
        if (clashed) {
          this.firstClashT = this.elapsed;
          var lag = 0;
          this.units.forEach(function (u) {
            if (u.alive && u.side === 'us' && u.type !== 'miner' && u.slotPos) {
              lag = Math.max(lag, u.slotPos.x - u.container.x);
            }
          });
          this.firstClashLag = Math.round(lag);
          TF.log('firstClash at ' + this.firstClashT.toFixed(1) + 's lag=' + this.firstClashLag + 'px');
        }
      }
      // الأسهم
      this.updateArrows(dt);
      // إعادة حساب الصفوف دورياً (المرساة تتحرك) — يُمرَّر الفاصل المتراكم كـ delta time
      // فيتقدّم الجيش 120 بكسل/ث من زمن اللعبة على أي معدل إطارات
      this._formationT += dt;
      if (this._formationT > 0.5) { var _ft = this._formationT; this._formationT = 0; this.updateAnchors(false, _ft); }
      // الكاميرا: تقريب سلس نحو هدف السحب (delta time)
      if (this._camTargetX !== undefined) {
        var cx = this.cameras.main.scrollX;
        this.cameras.main.scrollX = cx + (this._camTargetX - cx) * Math.min(1, dt * 12);
      }
      // Parallax: قاعدة AI تتحرك بـ 0.3× سرعة الكاميرا (أبطأ)، وطبقة المناجم والوحدات بسرعة العالم الكاملة
      if (this.aiBase) this.aiBase.tilePositionX = this.cameras.main.scrollX * 0.3;
      // HUD
      this.refreshHUD();
      // فحص نهاية الصمود: كل الأعداء ماتوا والموجة نشطة
      if (this.mode === 'survival' && this.waveActive && this.waveSpawned >= this.waveTotal && this.enemiesAlive() === 0) {
        this.survivalWaveCleared();
      }
    },
    enemiesAlive: function () {
      var n = 0;
      this.units.forEach(function (u) { if (u.alive && u.side === 'enemy') n++; });
      return n;
    },
    updateSurvival: function (dt) {
      if (this.waveRest > 0) {
        this.waveRest -= dt;
        if (this.waveRest <= 0) this.startWave(this.survivalWave + 1);
        return;
      }
      if (!this.waveActive) return;
      this.waveTimer += dt;
      if (this.waveSpawned < this.waveTotal && this.waveTimer > 0.8) {
        this.waveTimer = 0;
        var type = this.waveQueue[this.waveSpawned++];
        var u = this.spawnUnit('enemy', type, true);
        u.container.x = 5100; // تدخل من الطرف الأيمن
        // موجات متقدمة: صحة وضرر +5% لكل موجة بعد السادسة
        if (this.survivalWave >= 6) {
          var bonus = 0.05 * (this.survivalWave - 5);
          u.maxHp = u.hp = Math.round(u.maxHp * (1 + bonus));
          if (this.survivalWave >= 11) u.stats.dmg = Math.round(u.stats.dmg * (1 + 0.05 * (this.survivalWave - 10)));
        }
      }
    },
    castleArchers: function () {
      var self = this;
      [['us', this.playerBanner], ['enemy', this.enemyBanner]].forEach(function (pair) {
        var side = pair[0], banner = pair[1];
        if (!banner || banner.destroyed) return;
        var garrisoned = 0;
        self.units.forEach(function (u) { if (u.alive && u.side === side && self.orderFor(side) === 'fortify' && u.type !== 'miner') garrisoned++; }); // تنبيه 04:06: حامل الراية يُعدّ هنا ضمن المحصّنين خلافاً لـ SKILL.md §4 («لا يمكن تحصينه») — توحيده قرار #1
        var archers = Math.min(6, Math.floor(garrisoned / 3)); // رماة القلعة: سقف 6 (وثيقة §6/§10) — إصلاح 02:56
        for (var i = 0; i < archers; i++) {
          var dummy = { container: { x: banner.x, y: TF.GROUND_Y }, side: side, stats: { dmg: 10 }, type: 'archer' };
          var target = self.nearestEnemy(dummy, 8 * TF.PX_PER_M);
          if (target) self.fireArrow(dummy, target, 10);
        }
      });
    },
    updateArrows: function (dt) {
      var self = this;
      this.arrows = this.arrows.filter(function (a) {
        if (!a.target || (a.target.alive === false && !a.target.isBanner)) { a.obj.destroy(); return false; }
        var tx = a.target.isBanner ? a.target.container.x : a.target.container.x;
        var ty = a.target.isBanner ? TF.GROUND_Y - 300 : a.target.container.y - 180;
        var dx = tx - a.obj.x, dy = ty - a.obj.y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        var step = a.speed * dt;
        if (dist <= step + 10) {
          if (a.target.isBanner) a.target.takeDamage(a.dmg, true);
          else if (a.target.alive) { a.target.takeDamage(a.dmg, 'arrow'); TF.sfx('arrow-hit'); }
          a.obj.destroy();
          return false;
        }
        a.obj.x += (dx / dist) * step;
        a.obj.y += (dy / dist) * step;
        // (إصلاح 0847، §6): السهم يدور مع مساره كل إطار — كان أفقياً ثابتاً.
        a.obj.setAngle(Phaser.Math.RadToDeg(Math.atan2(dy, dx)));
        return true;
      });
    },
    refreshHUD: function () {
      this.goldTxt.setText('ذهب: ' + Math.floor(this.playerEconomy.gold) + '  ◆');
      this.popTxt.setText('السكان: ' + this.popUsed('us') + '/' + TF.POP_CAP);
      // عدّاد تهدئة زر القدرة (م-2، 0452): يُحدَّث كل إطار مع باقي الـ HUD
      this.refreshAbilityCooldown();
      // عدّاد التدريب فوق زر الوحدة
      var self = this;
      TF.UNIT_ORDER.forEach(function (id) {
        var btn = self.trainBtns[id];
        if (!btn) return;
        var isCurrent = self.playerQueue.current === id;
        btn._cd.setText(isCurrent ? Math.ceil(self.playerQueue.remaining) + 'ث' : '');
        var afford = self.playerEconomy.gold >= TF.UNITS[id].cost;
        btn._bg.setFillStyle(!btn._locked && afford ? 0x2b2118 : 0x555555);
      });
      // شريطا الرايتين
      var pf = Math.max(0, this.playerBanner.hp / this.playerBanner.maxHp);
      this.bannerBarUs.width = 376 * pf;
      this.bannerBarUs.x = 760 - 188 * (1 - pf);
      this.bannerBarUsTxt.setText(Math.ceil(this.playerBanner.hp) + ' / ' + this.playerBanner.maxHp);
      if (this.enemyBanner) {
        var ef = Math.max(0, this.enemyBanner.hp / this.enemyBanner.maxHp);
        this.bannerBarEn.width = 376 * ef;
        this.bannerBarEn.x = 1160 - 188 * (1 - ef);
        this.bannerBarEnTxt.setText(Math.ceil(this.enemyBanner.hp) + ' / ' + this.enemyBanner.maxHp);
      } else {
        // الصمود بلا راية عدو: أخفِ شريطها الأحمر (كان يبقى ممتلئاً فيوحي براية عدو كاملة) وأبقِ رقم الموجة
        this.bannerBarEn.setVisible(false);
        this.bannerBarEnBg.setVisible(false);
        this.bannerBarEnTxt.setText('الموجة ' + this.survivalWave);
      }
      this.drawMinimap();
    },

    // ---------- الاختبارات (autotest / formation-test) ----------
    setupTests: function () {
      var self = this;
      window.__TF_TEST = { mode: this.testMode, phase: 'started', checks: {}, log: [] };
      window.__TF_TEST.log.push('battle created: ' + this.region.name);
      this._testT = 0; this._testStep = 0;
      // كتابة النتائج في DOM ليقرأها المتصفح بلا واجهة
      var div = document.createElement('div');
      div.id = 'tf-test';
      div.style.display = 'none';
      document.body.appendChild(div);
    },
    testDone: function (pass, detail) {
      window.__TF_TEST.phase = pass ? 'PASS' : 'FAIL';
      window.__TF_TEST.detail = detail;
      var div = document.getElementById('tf-test');
      if (div) div.textContent = JSON.stringify(window.__TF_TEST);
      document.title = pass ? 'TF-TEST-PASS' : 'TF-TEST-FAIL';
      TF.log('TEST ' + (pass ? 'PASS' : 'FAIL') + ': ' + detail);
    },
    runTests: function (dt) {
      var self = this;
      this._testT += dt;
      var T = window.__TF_TEST;
      if (this.testMode === 'autotest') {
        if (this._testStep === 0 && this._testT > 1) {
          this._testStep = 1; TF.log('autotest step 1: train miner');
          this.trainUnit('miner');
          T.checks.minerQueued = this.playerQueue.list.length + (this.playerQueue.current ? 1 : 0) > 0;
        }
        if (this._testStep === 1 && this._testT > 5) {
          this._testStep = 2; TF.log('autotest step 2: swordsmen + attack');
          var miners = this.units.filter(function (u) { return u.side === 'us' && u.type === 'miner' && u.alive; });
          T.checks.minerSpawned = miners.length >= 1;
          this.trainUnit('swordwrath');
          this.trainUnit('swordwrath');
          this.setOrder('us', 'attack');
        }
        if (this._testStep === 2 && this._testT > 8) {
          this._testStep = 3; TF.log('autotest step 2: aura — spawn bearer + swordsman');
          // حامل راية + مبارز قربه مباشرة (داخل نطاق الهالة 5م = 440 بكسل — الوثائق تقول 200 بكسل، قرار #10)
          this._auraBearer = this.spawnUnit('us', 'standard-bearer', true);
          this._auraSword = this.spawnUnit('us', 'swordwrath', true);
          this._auraBearer.container.x = 950;
          this._auraSword.container.x = 1000;
        }
        // (م-4، إصلاح 04:52) الضربة اليدوية هنا كانت تلوّث قياس firstClash:
        // تسجيل أول اشتباك يتحسس أي hp<maxHp فيُسجَّل ≈11ث قبل التماس الحقيقي (≈13.5ث).
        // فلا تُوجَّه الضربة إلا بعد تسجيل اشتباك حقيقي (أو بعد 55ث كحد أقصى لئلا يتعطل الاختبار).
        if (this._testStep === 3 && this._testT > 11 && (this.firstClashT !== null || this._testT > 55)) {
          this._testStep = 4; TF.log('autotest step 3: aura — check mults + real hit');
          var sw = this._auraSword;
          T.checks.auraDmg = sw && sw.auraDmgMult; // يجب 1.2 (النظام القديم الحي — بعد قرار #1: 1.15)
          T.checks.auraSpeed = sw && sw.effSpeed; // يجب 161 (140×1.15 — النظام القديم؛ بعد #1: 220 = 200×1.10)
          // تحقق الضرر الفعلي: ضربة يدوية على رمّاح عدو بعيد (خارج المدى التلقائي)
          var tgt = this.spawnUnit('enemy', 'spearton', true);
          tgt.container.x = 3000;
          sw.attackTimer = sw.stats.attackTime * 0.45 - 0.008;
          TF.unitAttack(sw, tgt, 0.016, this);
          T.checks.auraHitDmg = Math.round(400 - tgt.hp); // يجب 24 (20×1.2 — النظام القديم؛ بعد #1: 9 = 8×1.15)
          // أبعد المبارز عن النطاق
          sw.container.x = 2600; sw.slotPos = { x: 2600, y: 880 };
        }
        if (this._testStep === 4 && this._testT > 14) {
          this._testStep = 5; TF.log('autotest step 4: aura — cleared after leaving');
          T.checks.auraDmgAfterLeave = this._auraSword && this._auraSword.auraDmgMult; // يجب 1
          T.checks.auraSpeedAfterLeave = this._auraSword && this._auraSword.effSpeed; // يجب 140 (النظام القديم؛ بعد #1: 200)
        }
        if (this._testStep === 5 && this._testT > 25) {
          // م-6: انتظر أول اشتباك حقيقي قبل إنهاء المعركة (حتى 55 ث) — وإلا قيس
          // زمنٌ بلا قتال. سجّل زمنه وتخلف الصفوف عنده.
          if (this.firstClashT === null && this._testT <= 55) { /* انتظر الاشتباك */ }
          else {
            this._testStep = 6; TF.log('autotest step 5: damage enemy banner');
            var swords = this.units.filter(function (u) { return u.side === 'us' && u.type === 'swordwrath' && u.alive; });
            T.checks.swordsmenSpawned = swords.length >= 1;
            T.checks.gold = Math.floor(this.playerEconomy.gold);
            T.checks.unitsTotal = this.units.length;
            T.checks.enemyBannerHp = this.enemyBanner.hp;
            T.checks.playerBannerHp = this.playerBanner.hp;
            T.checks.firstClashT = this.firstClashT === null ? null : Math.round(this.firstClashT * 10) / 10;
            T.checks.firstClashLag = this.firstClashLag;
            // إصابة راية العدو مباشرة للتحقق من شريطها يصل صفراً والنصر
            this.enemyBanner.takeDamage(this.enemyBanner.maxHp + 10, false);
          }
        }
        if (this._testStep === 6 && (this.over || this._testT > 58)) {
          this._testStep = 7;
          T.checks.victoryTriggered = this.over === true;
          // تنبيه 04:06 (م-10): هذه القيم تثبّت النظام القديم الحي (هالة 1.2/161/24، فارس 260/20) — وأي تحويل للكود إلى النظام الجديد بقرار #1 يجب أن يحدّثها معه في نفس التعديل (إلى 1.15/220/9 و320/15)، وإلا فشل الاختبار الذاتي بعد التحويل.
          var pass = T.checks.minerSpawned && T.checks.swordsmenSpawned && T.checks.victoryTriggered
            && T.checks.auraDmg === 1.2 && T.checks.auraSpeed === 161 && T.checks.auraHitDmg === 24
            && T.checks.auraDmgAfterLeave === 1 && T.checks.auraSpeedAfterLeave === 140
            && T.checks.firstClashT !== null && T.checks.firstClashT <= 60
            && T.checks.firstClashLag !== null && T.checks.firstClashLag <= 150;
          this.testDone(pass, JSON.stringify(T.checks));
        }
      } else if (this.testMode === 'formation') {
        if (this._testStep === 0 && this._testT > 1) {
          this._testStep = 1; TF.log('formation step 1: spawn 12 swordsmen');
          // 12 مبارزاً دفعة واحدة (اختبار التشكيل)
          for (var i = 0; i < 12; i++) this.spawnUnit('us', 'swordwrath', true);
          // تحقق حسابي من نظام الضرر الموحّد
          T.checks.hitsSwordVsSpear = TF.hitsToKill(400, 20); // يجب 20 (النظام القديم: سيف 20؛ بعد #1: 50 = 400÷8)
          T.checks.hitsSpearVsSword = TF.hitsToKill(80, 30);  // يجب 3 (النظام القديم: رمح 30؛ بعد #1: 8 = 80÷10)
          T.checks.horsemanSpeed = TF.UNITS.horseman.speedPx; // يجب 260 (النظام القديم؛ بعد #1: 320)
          T.checks.horsemanTrain = TF.UNITS.horseman.trainTime; // يجب 20 (النظام القديم؛ بعد #1: 15)
        }
        if (this._testStep === 1 && this._testT > 3) {
          this._testStep = 2; TF.log('formation step 2: rows + kill front');
          T.checks.rowsBefore = TF.Formation.rowsOf(this.units, 'us', 'swordwrath'); // يجب [4,4,4]
          // اقتل واحداً من الصف الأول
          var front = this.units.filter(function (u) { return u.side === 'us' && u.type === 'swordwrath' && u.alive && u.slot && u.slot.rank === 0; })[0];
          if (front) { front.hp = 1; front.takeDamage(100, 'sword'); T.checks.killedFront = true; }
        }
        if (this._testStep === 2 && this._testT > 6) {
          this._testStep = 3; TF.log('formation step 3: verify');
          T.checks.rowsAfter = TF.Formation.rowsOf(this.units, 'us', 'swordwrath'); // يجب [4,4,3] — الصف مغلق
          // تحقق عدّاد الدم: اضرب رمّاحاً 19 مرة فيبقى بضربة واحدة (نظام الضربات القديم → الآن صحة/ضرر) — بعد قرار #1 تُعاد صياغته: الضربة 8 لا 20، أي 49 ضربة × 8 = 392 من 400 → يبقى 8، والضربة الخمسون تقتل
          var sp = this.spawnUnit('us', 'spearton', true);
          var hitsLeft = sp.maxHp;
          for (var k = 0; k < 19; k++) sp.takeDamage(20, 'sword'); // 19×20=380 من 400 → يبقى 20
          T.checks.speartonHpAfter19 = Math.round(sp.hp); // يجب 20
          T.checks.speartonAliveAfter19 = sp.alive;
          sp.takeDamage(20, 'sword'); // الضربة العشرون
          T.checks.speartonDeadAfter20 = !sp.alive;
          T.checks.rowsAfterDeath = TF.Formation.rowsOf(this.units, 'us', 'spearton');
          T.checks.singlePass = JSON.stringify(T.checks.rowsBefore) === '[4,4,4]'
            && JSON.stringify(T.checks.rowsAfter) === '[4,4,3]'
            && T.checks.hitsSwordVsSpear === 20 && T.checks.hitsSpearVsSword === 3
            && T.checks.horsemanSpeed === 260 && T.checks.horsemanTrain === 20
            && T.checks.speartonHpAfter19 === 20 && T.checks.speartonAliveAfter19 === true && T.checks.speartonDeadAfter20 === true;
          this._testStep = 4;
        }
        if (this._testStep === 4 && this._testT > 8) {
          this._testStep = 5; TF.log('formation step 4: mixed spawn 2 spearton + 4 archers');
          // الحالة المختلطة: رمّاح + رماة + مبارزون — اختبار الـ 12 مبارزاً وحده لا يكشف عيب الترتيب أبداً (ح1)
          for (var i = 0; i < 2; i++) this.spawnUnit('us', 'spearton', true);
          for (var j = 0; j < 4; j++) this.spawnUnit('us', 'archer', true);
          var compact = function (rows) { return rows.filter(function (v) { return v; }); };
          T.checks.mixedSpearton = compact(TF.Formation.rowsOf(this.units, 'us', 'spearton')); // يجب [2] في الصف 0
          T.checks.mixedSword = compact(TF.Formation.rowsOf(this.units, 'us', 'swordwrath')); // يجب [4,4,3] في الصفوف 1-3
          T.checks.mixedArcher = compact(TF.Formation.rowsOf(this.units, 'us', 'archer')); // يجب [4] في الصف 4
          // ترتيب الصفوف: كل رمّاح أمام كل مبارز، وكل مبارز أمام كل رامٍ (العيب الأصلي: الرمّاح خلف الرماة)
          var ranks = function (type) { return self.units.filter(function (u) { return u.side === 'us' && u.type === type && u.alive; }).map(function (u) { return u.slot.rank; }); };
          var spR = ranks('spearton'), swR = ranks('swordwrath'), arR = ranks('archer');
          T.checks.mixedOrder = Math.max.apply(null, spR) < Math.min.apply(null, swR) && Math.max.apply(null, swR) < Math.min.apply(null, arR);
        }
        if (this._testStep === 5 && this._testT > 10) {
          this._testStep = 6; TF.log('formation step 5: kill front swordsman in mixed formation');
          var swords = this.units.filter(function (u) { return u.side === 'us' && u.type === 'swordwrath' && u.alive; });
          var minRank = Math.min.apply(null, swords.map(function (u) { return u.slot.rank; })); // أدنى صف للمبارزين (1 مع وجود رمّاحين) — لا 0 ثابتاً
          var front = swords.filter(function (u) { return u.slot.rank === minRank; })[0];
          if (front) { front.hp = 1; front.takeDamage(100, 'sword'); T.checks.mixedKilledFront = true; }
        }
        if (this._testStep === 6 && this._testT > 13) {
          this._testStep = 7; TF.log('formation step 6: verify mixed');
          var compact2 = function (rows) { return rows.filter(function (v) { return v; }); };
          T.checks.mixedSwordAfter = compact2(TF.Formation.rowsOf(this.units, 'us', 'swordwrath')); // يجب [4,4,2] — الصف مغلق
          var pass = T.checks.singlePass
            && JSON.stringify(T.checks.mixedSpearton) === '[2]'
            && JSON.stringify(T.checks.mixedSword) === '[4,4,3]'
            && JSON.stringify(T.checks.mixedArcher) === '[4]'
            && T.checks.mixedOrder === true
            && T.checks.mixedKilledFront === true
            && JSON.stringify(T.checks.mixedSwordAfter) === '[4,4,2]';
          this.testDone(pass, JSON.stringify(T.checks));
        }
      }
    }
  });
})();
