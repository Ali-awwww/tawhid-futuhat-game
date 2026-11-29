// بطاقة المنطقة — الاسم، الشعار، النجوم واسم الصعوبة، 3 خانات معارك، المكافأة، زر العب
(function () {
  'use strict';
  // بطاقة المنطقة — الاسم، الشعار، النجوم واسم الصعوبة، 3 خانات معارك، المكافأة، زر العب
  TF.RegionCard = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'RegionCard' }); },
    init: function (data) { this.regionId = data.regionId; },
    create: function () {
      var r = TF.regionById(this.regionId);
      this.add.image(960, 540, 'map').setDisplaySize(1920, 1080).setAlpha(0.35);
      this.add.rectangle(960, 540, 1920, 1080, 0x000000, 0.55);
      TF.ui.panel(this, 960, 540, 1100, 820); // أطول 60px: الأزرار كانت تخرج عن حافته السفلية (ت3)
      this.add.image(960, 300, 'emblem-' + r.id).setDisplaySize(150, 150);
      TF.ui.title(this, 960, 420, r.name, 64);
      var stars = '★'.repeat(r.tierInfo.stars) + '☆'.repeat(3 - r.tierInfo.stars);
      // م-3: نجوم الصعوبة (من المستوى) + أفضل نجوم حققها اللاعب في هذه الأرض إن وُجدت
      var best = TF.State.bestStars(r.id);
      var starsLine = stars + '  •  ' + r.tierInfo.name + (best > 0 ? '  •  نجومك: ' + '★'.repeat(best) + '☆'.repeat(3 - best) : '');
      this.add.text(960, 490, starsLine, { fontSize: '36px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5);
      this.add.text(960, 540, 'الأرض ' + r.order + ' من 26  •  راية العدو: ' + r.tierInfo.bannerHp + ' صحة', { fontSize: '28px', color: '#dddddd' }).setOrigin(0.5);
      if (r.leader) {
        this.add.text(960, 585, 'معركة قائد: ' + TF.LEADERS[r.leader].name, { fontSize: '30px', color: '#ff8866', fontStyle: 'bold' }).setOrigin(0.5);
      }
      // 3 خانات معارك — إصلاح 0847 §3-أ: الخانة تُضاء بفوز معركتها هي لا بعدد
      // انتصارات الأرض (كان wins > i فيُضاء الكل بعد إعادة المعركة 1)
      var next = TF.nextBattleNo(r.id);
      var self = this;
      var labels = ['المعركة 1', 'المعركة 2', 'المعركة 3'];
      labels.forEach(function (lb, i) {
        var x = 660 + i * 300;
        var done = TF.State.hasWonBattle(r.id, i + 1);
        var isNext = next === i + 1;
        var box = self.add.rectangle(x, 680, 240, 110, done ? 0x2fae4e : 0x333333, 0.9).setStrokeStyle(3, done ? 0xffffff : 0xc9a227);
        self.add.text(x, 660, lb, { fontSize: '30px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
        var sub = done ? '✓ فزت بها' : (isNext ? '← التالية' : 'بعد الفوز بالسابقة'); // (ت-10، 0452): الخانة المقفلة كانت «—» بلا سبب — التلميح يشرح أنها تُفتح بالفوز بالسابقة (169 بكسلاً بخط 22 في خانة 240)
        self.add.text(x, 705, sub, { fontSize: (done || isNext) ? '26px' : '22px', color: done ? '#ffffff' : '#ffd700' }).setOrigin(0.5);
        // خانة قابلة للنقر: إعادة أي معركة مفتوحة (م-8) — الفائزة بها أو التالية؛ المقفلة لا تُفتح بالنقر
        if (done || isNext) {
          box.setInteractive({ useHandCursor: true });
          box.on('pointerdown', function () { self.scene.start('PreBattle', { regionId: r.id, battleNo: i + 1 }); });
        }
      });
      // ما يفتحه الفوز بالأرض: الفتح الرئيسي (وحدة/فعل دعم/دنانير/لقب) + خطوط الترقية التي تبوّبها (انظر §4 و§6)
      var unlockTxt = {
        'unit:miner+unit:swordwrath': 'الوحدتان الافتتاحيتان: العامل + المبارز',
        'unit:archer': 'الفوز يفتح وحدة: الرامي',
        'unit:spearton': 'الفوز يفتح وحدة: الرمّاح',
        'unit:horseman': 'الفوز يفتح وحدة: الفارس',
        'unit:standard-bearer': 'الفوز يفتح وحدة: حامل الراية',
        'support:nafir': 'الفوز يفتح فعل الدعم: النفير',
        'support:tibabba': 'الفوز يفتح فعل الدعم: الطبابة',
        'support:madad': 'الفوز يفتح فعل الدعم: المدد',
        'support:hamasa': 'الفوز يفتح فعل الدعم: حماسة الراية',
        'dinars:100': '+100 دينار إضافية (فرع جانبي — مرة واحدة)',
        'title': 'الفوز يكمل الحملة — لقب «فاتح القسطنطينية»'
      }[r.unlocks] || '';
      var lines = TF.linesUnlockedBy(r.id);
      if (lines.length) {
        var linesTxt = 'يفتح خط ترقية: ' + lines.map(function (l) {
          return TF.lineDisplayName(l.key) + (l.level > 1 ? ' (المستوى ' + l.level + ')' : '');
        }).join(' + ');
        unlockTxt = unlockTxt ? unlockTxt + '  •  ' + linesTxt : linesTxt;
      }
      // مكافأة الفتح الحقيقية = دنانير المعارك الثلاث (50+75+150=275) + مكافأة الفرع الجانبي إن وجدت (م5: كانت 275 ثابتة حتى لأراضي +100)
      var branchBonus = 0;
      if (r.unlocks && r.unlocks.indexOf('dinars:') === 0) branchBonus = parseInt(r.unlocks.split(':')[1], 10) || 0;
      var rewardTotal = 275 + branchBonus;
      var rewardTxt = 'مكافأة الفتح: ' + rewardTotal + ' ديناراً (50 + 75 + 150' + (branchBonus ? ' + ' + branchBonus : '') + ')';
      // سطران بدل سطر واحد: السطر المدمج كان يفيض عن الشاشة في أراضي الفرع الجانبي (م5)
      if (unlockTxt) this.add.text(960, 768, unlockTxt, { fontSize: '24px', color: '#cccccc' }).setOrigin(0.5);
      this.add.text(960, 802, rewardTxt, { fontSize: '24px', color: '#cccccc' }).setOrigin(0.5);
      if (next === 0) {
        this.add.text(960, 830, '✓ هذه الأرض مفتوحة بالكامل — يمكنك إعادة أي معركة منها', { fontSize: '24px', color: '#7fe07f' }).setOrigin(0.5); // (ت-4، 0541): كان y=836 فالفجوة مع الزرين (حافتهما 850) بكسلان فقط؛ رُفع إلى 830 فالفجوة 8
      }
      TF.ui.btn(this, 760, 895, 360, 90, 'العب', function () {
        self.scene.start('PreBattle', { regionId: r.id, battleNo: next === 0 ? 1 : next });
      }, { fontSize: 36 });
      TF.ui.btn(this, 1160, 895, 360, 90, '← الخريطة', function () { self.scene.start('Map'); }, { fontSize: 36 });
    }
  });
})();
