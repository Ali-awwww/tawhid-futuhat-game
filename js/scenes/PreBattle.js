// التجهيز قبل المعركة — شراء أفعال الدعم بالدنانير (فعلان كحد أقصى)
(function () {
  'use strict';
  // التجهيز قبل المعركة — شراء أفعال الدعم بالدنانير (فعلان كحد أقصى)
  TF.PreBattle = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'PreBattle' }); },
    init: function (data) {
      this.regionId = data.regionId; this.battleNo = data.battleNo || 1; this.chosen = [];
      // (إصلاح 0847 §3-ب): التجهيز لم يكن للحملة فقط — الصمود والبطولة يدخلان
      // من هنا أيضاً فيشتري اللاعب الدعم بالدنانير قبل أصعب محتوى في اللعبة
      // (كان الدخول من الرئيسية بـ support: [] مباشرة بلا أي مسار شراء).
      // القرار #67 معلّق لعلي (تجهيز قبل الوضعين؟ شراء داخل المعركة؟ توثيق
      // المنع قصداً؟) — هذا التنفيذ خيار (أ) وقابل للتراجع بسطرين في Home.js.
      this.mode = data.mode || 'campaign';
      this.tournamentRound = data.tournamentRound || 1;
      this.survivalWave = data.survivalWave || 1;
    },
    create: function () {
      var r = TF.regionById(this.regionId);
      this.add.image(960, 540, 'map').setDisplaySize(1920, 1080).setAlpha(0.3);
      this.add.rectangle(960, 540, 1920, 1080, 0x000000, 0.6);
      TF.ui.panel(this, 960, 540, 1200, 820);
      TF.ui.title(this, 960, 220, 'تجهيز المعركة', 60);
      var sub = this.mode === 'survival' ? 'الصمود — الموجة ' + this.survivalWave
        : this.mode === 'tournament' ? 'البطولة — الدور ' + this.tournamentRound + ' ضد ' + r.name
        : r.name + ' — المعركة ' + this.battleNo + '  •  ' + r.tierInfo.name + ' ' + '★'.repeat(r.tierInfo.stars);
      this.add.text(960, 290, sub, { fontSize: '32px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5);
      this.dinarsTxt = TF.ui.dinarsText(this, 960, 350);
      this.add.text(960, 400, 'أفعال الدعم (تُستهلك في هذه المعركة فقط — فعلان كحد أقصى):', { fontSize: '28px', color: '#dddddd' }).setOrigin(0.5);
      var unlocked = TF.regionUnlockedSupport();
      var self = this;
      this.supportBtns = {};
      Object.keys(TF.SUPPORT).forEach(function (id, i) {
        var sp = TF.SUPPORT[id];
        var x = 540 + i * 280, y = 560; // 4 أزرار بعرض 260 داخل اللوحة (360–1560): تمتد 410–1510 فلا تفيض (Q-09)
        var isUnlocked = unlocked.indexOf(id) !== -1;
        var afford = TF.State.get().dinars >= sp.price;
        var btn = TF.ui.btn(self, x, y, 260, 170, '', function () { self.toggleSupport(id); }, { fontSize: 26 });
        var icon = self.add.image(x, y - 50, sp.icon).setDisplaySize(64, 64); // أصغر وأعلى: كان يلامس الاسم (ت2)
        var nm = self.add.text(x, y + 10, sp.name, { fontSize: '30px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
        var pr = self.add.text(x, y + 50, isUnlocked ? sp.price + ' دينار' : 'مقفلة — افتح أرضها', { fontSize: '24px', color: isUnlocked ? '#ffd700' : '#999999' }).setOrigin(0.5);
        btn._extra = [icon, nm, pr];
        // (ت-4، 0452): الزر المعطَّل كان يرمّد خلفيته فقط فتبقى أيقونته ملوّنة زاهية
        // فوق زر رمادي — تُعتَّم الأيقونة ويُرمَّد الاسم معه.
        if (!isUnlocked) { btn.setEnabled(false); icon.setAlpha(0.4); nm.setColor('#999999'); }
        else if (!afford) btn.setGreyed(true); // رمادي لكنه يستقبل النقر فيعرض «لا يكفي رصيدك» (Q-08)
        self.supportBtns[id] = btn;
      });
      // (إصلاح 0847 §3-ب): في البطولة يبقى الفعل غير المستعمل للدور التالي
      // (يُمرَّر عبر Victory.js)؛ وفي الصمود يبقى للموجات التالية في الجولة نفسها.
      this.add.text(960, 680, this.mode === 'campaign' ? 'أفعال الدعم المشتراة تُستهلك في هذه المعركة فقط، سواء فزت أو خسرت.' : 'الفعل يُستهلك عند استعماله فقط — وما لم يُستعمل يبقى معك في الأدوار/الموجات التالية.', { fontSize: '26px', color: '#aaaaaa' }).setOrigin(0.5);
      this.msg = this.add.text(960, 730, '', { fontSize: '28px', color: '#ff8888' }).setOrigin(0.5);
      TF.ui.btn(this, 760, 880, 380, 95, 'ابدأ المعركة', function () {
        // خصم ثمن الأفعال المختارة
        self.chosen.forEach(function (id) { TF.State.spendDinars(TF.SUPPORT[id].price); });
        var data = { regionId: self.regionId, battleNo: self.battleNo, mode: self.mode, support: self.chosen.slice() };
        if (self.mode === 'tournament') data.tournamentRound = self.tournamentRound;
        if (self.mode === 'survival') data.survivalWave = self.survivalWave;
        self.scene.start('Battle', data);
      }, { fontSize: 36 });
      TF.ui.btn(this, 1160, 880, 380, 95, '← رجوع', function () {
        if (self.mode === 'campaign') self.scene.start('RegionCard', { regionId: self.regionId });
        else self.scene.start('Home');
      }, { fontSize: 36 });
    },
    toggleSupport: function (id) {
      var i = this.chosen.indexOf(id);
      if (i !== -1) { this.chosen.splice(i, 1); this.supportBtns[id]._bg.setFillStyle(0x2b2118); this.msg.setText(''); return; } // (ت-5، 0541): إلغاء الاختيار يمسح الرسالة أيضاً — «فعلان كحد أقصى» كانت تبقى بعد زوال سببها
      if (this.chosen.length >= TF.SUPPORT_MAX) { this.msg.setText('فعلان كحد أقصى في المعركة الواحدة'); return; }
      var sp = TF.SUPPORT[id];
      // الرصيد يُخصم عند بدء المعركة؛ هنا نتحقق فقط
      var spent = 0;
      this.chosen.forEach(function (c) { spent += TF.SUPPORT[c].price; });
      if (TF.State.get().dinars - spent < sp.price) { this.msg.setText('لا يكفي رصيدك'); return; }
      this.chosen.push(id);
      this.supportBtns[id]._bg.setFillStyle(0x2fae4e);
      this.msg.setText('');
    }
  });
})();
