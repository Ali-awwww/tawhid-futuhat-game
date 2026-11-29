// النصر — دنانير الفوز + سطر التحويل + «فُتحت الأرض!» بعد المعركة 3
(function () {
  'use strict';
  TF.Victory = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Victory' }); },
    init: function (data) { this.result = data; },
    create: function () {
      var r = this.result;
      // الخلفية 1920×1280 (نسبة 3:2) تُعرض بنسبة أبعادها الطبيعية فيُقصّ أعلاها وأسفلها 100 بكسل
      // بدل ضغطها عمودياً ~16% (م-5/ت-1: كان setDisplaySize(1920, 1080) يمدّ الشمس والراية والتلال)
      this.add.image(960, 540, 'victory-bg').setDisplaySize(1920, 1280);
      // خلفية داكنة خلف العنوان: «النصر!» أبيض فوق بقعة الشمس الساطعة في الصورة فلا يُقرأ (Q-11)
      this.add.rectangle(960, 180, 760, 150, 0x000000, 0.55);
      TF.ui.title(this, 960, 180, 'النصر!', 96);
      // نجوم الإنجاز 1–3 من صحة الراية المتبقية (م-5، TF.starsFor) — ذهبي مملوء / باهت فارغ
      if (typeof r.stars === 'number') {
        for (var si = 0; si < 3; si++) {
          this.add.text(960 + (si - 1) * 72, 278, si < r.stars ? '★' : '☆', { fontSize: '56px', color: si < r.stars ? '#ffd700' : '#555555', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5);
        }
      }
      var region = r.mode === 'campaign' ? TF.regionById(r.regionId) : null;
      var y = 330;
      var lines = [];
      if (r.mode === 'campaign') {
        // (ح-1، 0643): BATTLE_DINARS فيه 3 معارك فقط — إعادة الفوز بالمعركة 3 ثم
        // «المعركة التالية» كانت تقود لمعركة 4 غير موجودة فيعرض السطر «+undefined دينار»
        // ويفسد addDinars الرصيد (NaN)؛ || 0 يحرس السطر حتى لو وُصل لمعركة شبحية قديمة.
        lines.push('الفوز بالمعركة ' + r.battleNo + ': +' + (TF.BATTLE_DINARS[r.battleNo - 1] || 0) + ' دينار');
        if (r.branchBonus) lines.push('مكافأة الفرع الجانبي: +' + r.branchBonus + ' دينار');
        if (r.leaderReward) lines.push('قتل القائد: +' + r.leaderReward + ' دينار');
        lines.push('ذهب متبقٍ ' + r.goldLeft + ' ← +' + r.conversion + ' دنانير');
        if (r.opened) lines.push('فُتحت الأرض! ' + region.name + ' — تحرّرت الأرض التالية');
        else if (r.alreadyCompleted) lines.push('إعادة معركة في أرض مفتوحة — الانتصارات السابقة محفوظة');
        // (إصلاح 0847 §3-أ): المتبقي يُحسب من سجل المعارك الفائزة فعلاً لا من
        // رقم المعركة — فإعادة المعركة 1 بعد الفوز بـ 1 و2 لا تعني «بقيت معركتان»
        else if (typeof r.battlesLeft === 'number') lines.push(r.battlesLeft === 1 ? 'انتصار! بقيت معركة واحدة لفتح الأرض' : 'انتصار! بقيت ' + r.battlesLeft + ' معارك لفتح الأرض');
        else lines.push('انتصار! بقيت ' + (r.battleNo === 2 ? 'معركة واحدة' : 'معركتان') + ' لفتح الأرض');
      } else if (r.mode === 'tournament') {
        lines.push('الفوز في الدور ' + r.tournamentRound + ': +' + r.dinars + ' دينار');
        lines.push('ذهب متبقٍ ' + r.goldLeft + ' ← +' + r.conversion + ' دنانير');
        if (r.tournamentRound === 4) lines.push('بطل الفتوحات!');
      } else {
        // (ت-4، 0725 — فرع ميت معلَّق لا محذوف، بانتظار قرار علي #11): «انتصار
        // في الصمود» لا يصل إليه أي مسار — الصمود بلا راية عدو فلا يُستدعى
        // endVictory أبداً وشاشة النصر لا تُفتح في الصمود إطلاقاً؛ إن قُرر نصر
        // للصمود يوماً يُعاد هذا السطر.
        // lines.push('انتصار في الصمود');
      }
      lines.forEach(function (ln, i) {
        this.add.text(960, y + i * 62, ln, { fontSize: '36px', color: '#ffffff', fontStyle: 'bold', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5);
      }, this);
      if (r.opened) TF.sfx('flag-plant');
      TF.ui.dinarsText(this, 960, y + lines.length * 62 + 40);
      var self = this;
      if (r.mode === 'campaign' && r.opened) {
        TF.ui.btn(this, 660, 900, 420, 95, 'الخريطة', function () { self.scene.start('Map'); }, { fontSize: 34 });
        TF.ui.btn(this, 1260, 900, 420, 95, 'الأرض التالية', function () { // (ت-7، 0452): كانت «العب التالية» فتلتبس بـ «المعركة التالية» — هذه تنقل للأرض التالية فعلاً
          var next = TF.regionById(r.regionId);
          var nid = next.order < 26 ? TF.REGIONS[next.order].id : null;
          if (nid) self.scene.start('PreBattle', { regionId: nid, battleNo: 1 });
          else self.scene.start('Map');
        }, { fontSize: 34 });
      } else if (r.mode === 'campaign') {
        // (ح-1، 0643): «المعركة التالية» تُعرض فقط إن وُجدت معركة تالية في الأرض —
        // BATTLE_DINARS[r.battleNo] هو مكافأة المعركة r.battleNo+1؛ بعد المعركة 3
        // لا معركة تالية فيُعرض «إعادة المعركة» + «الخريطة» بدل زر يقود للعدم.
        if (typeof TF.BATTLE_DINARS[r.battleNo] === 'number') {
          TF.ui.btn(this, 660, 900, 420, 95, 'المعركة التالية', function () {
            self.scene.start('PreBattle', { regionId: r.regionId, battleNo: r.battleNo + 1 });
          }, { fontSize: 34 });
          TF.ui.btn(this, 1260, 900, 420, 95, 'الخريطة', function () { self.scene.start('Map'); }, { fontSize: 34 });
        } else {
          TF.ui.btn(this, 660, 900, 420, 95, 'إعادة المعركة', function () {
            self.scene.start('PreBattle', { regionId: r.regionId, battleNo: r.battleNo });
          }, { fontSize: 34 });
          TF.ui.btn(this, 1260, 900, 420, 95, 'الخريطة', function () { self.scene.start('Map'); }, { fontSize: 34 });
        }
      } else if (r.mode === 'tournament' && r.tournamentRound < 4) {
        TF.ui.btn(this, 960, 900, 460, 95, 'الدور التالي', function () {
          var opp = TF.tournamentOpponent(r.tournamentRound + 1); // خصم الدور التالي بمستواه (وثيقة §8.2 — Q-04)
          // (إصلاح 0847 §3-ب): الدعم غير المستعمل يبقى للدور التالي — لا يُشترى
          // من جديد ولا يضيع بين الأدوار
          self.scene.start('Battle', { regionId: opp, battleNo: 1, mode: 'tournament', support: r.supportLeft || [], tournamentRound: r.tournamentRound + 1 });
        }, { fontSize: 34 });
      } else {
        TF.ui.btn(this, 960, 900, 420, 95, 'الرئيسية', function () { self.scene.start('Home'); }, { fontSize: 34 });
      }
    }
  });

  // الهزيمة — «خسرنا المعركة» + حاول مجدداً، بلا خسارة موارد (الانتصارات السابقة تبقى)
  // (0406: العنوان القديم حُذف — كان يوحي بسقوط الراية والصورة تُظهرها سليمة مرفوعة)
  TF.Defeat = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Defeat' }); },
    init: function (data) { this.data2 = data; },
    create: function () {
      this.add.image(960, 540, 'defeat-bg').setDisplaySize(1920, 1080);
      TF.ui.title(this, 960, 300, 'خسرنا المعركة', 96);
      var d = this.data2;
      var msg = d.mode === 'survival' ? 'صمدت حتى الموجة ' + (TF.State.get().survivalBest) + ' — حاول مجدداً'
        : 'خسارة المعركة — لا تخسر دنانير، وانتصاراتك السابقة في الأرض تبقى'; // (ت-8، 0452): كانت «لا دنانير للخسارة» فتُقرأ «لا توجد دنانير لتخسرها» — 993 بكسلاً بخط 34 فتتسع
      this.add.text(960, 450, msg, { fontSize: '34px', color: '#ffffff', stroke: '#000', strokeThickness: 5 }).setOrigin(0.5);
      var self = this;
      // (م-1، 0541/0643 — قرار علي معلّق، لا يُغيَّر السلوك هنا): «حاول مجدداً» في
      // البطولة يعود للرئيسية ولا يعيد الدور، وزر «الخريطة» المجاور يخرج من البطولة
      // أيضاً — فلا طريق من شاشة الهزيمة نفسها للعودة إلى الدور نفسه؛ على اللاعب
      // إعادة البطولة من الدور 1 عبر الرئيسية.
      // (ت-3، 0725 — قرار علي معلّق، لا يُغيَّر السلوك هنا): «حاول مجدداً» في
      // الصمود يعيد من الموجة 1 — لا يُمرَّر survivalWave هنا (Battle.js:15
      // افتراضيه 1) ورسالة الهزيمة نفسها تقول «صمدت حتى الموجة X» فتوحي بإعادة
      // من حيث وصل اللاعب؛ إما تمرير الموجة أو توثيق الإعادة من 1 كتصميم.
      TF.ui.btn(this, 660, 700, 420, 95, 'حاول مجدداً', function () {
        // (إصلاح 0847 §3-ب): إعادة الصمود تمرّ بالتجهيز فيشتري اللاعب الدعم من جديد
        if (d.mode === 'survival') self.scene.start('PreBattle', { regionId: 'hijaz', battleNo: 1, mode: 'survival', survivalWave: 1 });
        else if (d.mode === 'tournament') self.scene.start('Home');
        else self.scene.start('PreBattle', { regionId: d.regionId, battleNo: d.battleNo });
      }, { fontSize: 34 });
      TF.ui.btn(this, 1260, 700, 420, 95, 'الخريطة', function () { self.scene.start('Map'); }, { fontSize: 34 });
    }
  });
})();
