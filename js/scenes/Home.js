// Home — الرئيسية: الحملة / الصمود / البطولة / الترقيات / الإعدادات / تطبيقاتنا + رصيد الدنانير
(function () {
  'use strict';
  // Home — الرئيسية: الحملة / الصمود / البطولة / الترقيات / الإعدادات / تطبيقاتنا + رصيد الدنانير
  TF.Home = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Home' }); },
    create: function () {
      this.add.image(960, 540, 'map').setDisplaySize(1920, 1080).setAlpha(0.45);
      this.add.rectangle(960, 540, 1920, 1080, 0x0d0a06, 0.45);
      TF.ui.title(this, 960, 280, 'توحيد وفتوحات', 84);
      this.add.text(960, 370, 'النصر أو الشهادة', { fontSize: '36px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5);
      TF.ui.dinarsText(this, 960, 440);
      var self = this;
      var buttons = [
        ['الحملة', function () { self.scene.start('Map'); }],
        ['الصمود', function () { self.scene.start('PreBattle', { regionId: 'hijaz', battleNo: 1, mode: 'survival', survivalWave: 1 }); }],
        ['البطولة', function () { self.scene.start('PreBattle', { regionId: TF.tournamentOpponent(1), battleNo: 1, mode: 'tournament', tournamentRound: 1 }); }],
        ['الترقيات', function () { self.scene.start('Upgrades'); }],
        ['الإعدادات', function () { self.scene.start('Settings'); }],
        ['عن اللعبة', function () { self.scene.start('About'); }],
        ['تطبيقاتنا', function () { self.showApps(); }]
      ];
      buttons.forEach(function (b, i) {
        var col = i % 2, row = Math.floor(i / 2);
        TF.ui.btn(self, 660 + col * 600, 520 + row * 115, 520, 88, b[0], b[1], { fontSize: 36 });
      });
      var best = TF.State.get();
      this.add.text(960, 1010, 'أفضل موجة صمود: ' + best.survivalBest + '   •   بطولات فزت بها: ' + best.tournamentWins, { fontSize: '28px', color: '#cccccc' }).setOrigin(0.5);
      // (ت-7، 0541): رقم الإصدار من ثابت واحد TF.VERSION (يُعرَّف في Boot.js)
      // فيُحدَّث مع كل نشر من موضع واحد بدل رقم مُعمَّى هنا.
      this.add.text(960, 1052, 'الإصدار ' + TF.VERSION, { fontSize: '22px', color: '#888888' }).setOrigin(0.5);
      // زر الصوت بأيقونة btn-sound (م-9، نقد 0256): تبديل سريع للصوت من الرئيسية
      // (الأيقونة كانت تُحمَّل بلا استعمال) — معتّم عند الكتم
      var sndIcon = this.add.image(70, 70, 'btn-sound').setDisplaySize(72, 72)
        .setAlpha(TF.State.get().settings.sound ? 1 : 0.45);
      sndIcon.setInteractive({ useHandCursor: true });
      sndIcon.on('pointerdown', function () {
        var st = TF.State.get();
        st.settings.sound = !st.settings.sound; TF.State.save(); TF.applySoundSettings();
        sndIcon.setAlpha(st.settings.sound ? 1 : 0.45);
      });
      TF.ambient('night-camp');
    },
    showApps: function () {
      var self = this;
      var closeAll;
      // (م-1، 0541): حاجب نقر شفاف بملء الشاشة خلف اللوحة — اللوحة نفسها
      // مستطيل غير تفاعلي (TF.ui.panel) فكان النقر على طرف سطر في القائمة يصل
      // لزر رئيسية خلفها فيبدأ الحملة/البطولة فجأة؛ الحاجب يبتلع كل نقر خارج
      // اللوحة (ويغلق النافذة)، واللوحة نفسها تفاعلية بمعالج فارغ فتبتلع النقر
      // عليها، وزر الإغلاق فوقهما جميعاً فيبقى يعمل.
      var blocker = this.add.rectangle(960, 540, 1920, 1080, 0x000000, 0).setInteractive();
      var p = TF.ui.panel(this, 960, 540, 900, 500);
      p.setInteractive();
      var t = this.add.text(960, 360, 'تطبيقاتنا', { fontSize: '48px', color: '#f5e9c8', fontStyle: 'bold' }).setOrigin(0.5);
      var list = this.add.text(960, 545, 'مساعد المسلم\nصديق المسلم\nسباق المعلومات\nسوق قرية أبو جرين\nمذكّر الأذان\nوكيل الهاتف\nفايب كودينغ', { fontSize: '30px', color: '#ffffff', align: 'center', lineSpacing: 10 }).setOrigin(0.5); // (ت-6، 0452): أُضيفت «فايب كودينغ» — كانت القائمة ناقصة؛ خط 30 وتباعد 10 فيتسع السطر السابع بلا ملامسة العنوان (y=360) ولا زر الإغلاق (y=740)
      var close = TF.ui.btn(this, 960, 740, 260, 80, 'إغلاق', function () { closeAll(); });
      closeAll = function () { blocker.destroy(); p.destroy(); t.destroy(); list.destroy(); close.destroy(); };
      blocker.on('pointerdown', function () { closeAll(); });
    }
  });
})();
