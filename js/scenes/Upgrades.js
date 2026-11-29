// الترقيات — تُشترى بالدنانير (50/150/300) + قسم الأشكال البديلة التجميلية (200)
(function () {
  'use strict';
  TF.Upgrades = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Upgrades' }); },
    create: function () {
      this.add.rectangle(960, 540, 1920, 1080, 0x14100a);
      TF.ui.title(this, 960, 70, 'الترقيات', 60);
      this.dinarsTxt = TF.ui.dinarsText(this, 960, 140);
      this.msg = this.add.text(960, 190, '', { fontSize: '28px', color: '#ff8888' }).setOrigin(0.5);
      var self = this;
      // عمودان: 17 خط ترقية في 9+8 صفوف (كل صف سطران: الاسم فوق والوصف تحته) — كان عموداً واحداً يفيض عن الشاشة (ح3)
      var ROW_H = 56, TOP_Y = 235;
      TF.UPGRADE_LINES.forEach(function (line, idx) {
        var col = idx < 9 ? 0 : 1; // العمود الأيسر 9 صفوف، الأيمن 8
        var row = col === 0 ? idx : idx - 9;
        var colX = col === 0 ? 80 : 1000;
        var rowY = TOP_Y + row * ROW_H;
        var unitName = line.unit === 'banner' ? 'الراية' : TF.UNITS[line.unit].name;
        var lvl = TF.State.upgradeLevel(line.unit, line.line);
        var maxLvl = TF.State.maxUpgradeLevel(line.unit, line.line);
        var cost = TF.State.upgradeCost(line.unit, line.line);
        // قطعة المعدات: اسم المستوى التالي عند الشراء (أو الأعلى عند الاكتمال، أو الأول إن كان مقفلاً)
        var gear = TF.gearName(line.unit, line.line, maxLvl === 0 ? 1 : (cost === null ? 3 : lvl + 1));
        self.add.text(colX, rowY - 10, unitName + ' — ' + gear, { fontSize: '26px', color: maxLvl === 0 ? '#888888' : '#ffffff', fontStyle: 'bold' }).setOrigin(0, 0.5);
        // نص الوصف: المقفل يذكر أرض الفتح، والمحدود بالمستوى يذكر أرض المستوى التالي —
        // بلا علامتي «» حول اسم الأرض: علامة الإغلاق في نهاية السطر كانت تظهر في أوله بفعل الاتجاه الثنائي (Q-17)
        var descTxt = line.desc;
        var gateRegion = TF.LINE_UNLOCKS[line.unit + ':' + line.line];
        if (maxLvl === 0 && gateRegion) {
          descTxt = 'مقفلة — تُفتح بفتح أرض ' + TF.regionById(gateRegion).name;
        } else if (lvl >= maxLvl && maxLvl < 3) {
          var nextRegion = TF.LINE_LEVEL_UNLOCKS[line.unit + ':' + line.line + ':' + (maxLvl + 1)];
          if (nextRegion) descTxt = line.desc + ' — المستوى ' + (maxLvl + 1) + ' بفتح أرض ' + TF.regionById(nextRegion).name;
        }
        self.add.text(colX, rowY + 16, descTxt, { fontSize: '20px', color: maxLvl === 0 ? '#888888' : '#bbbbbb' }).setOrigin(0, 0.5);
        var pips = '●'.repeat(lvl) + '○'.repeat(3 - lvl);
        self.add.text(colX + 560, rowY - 10, pips, { fontSize: '26px', color: '#ffd700' }).setOrigin(0.5, 0.5);
        var label = maxLvl === 0 ? 'مقفلة' : (lvl >= 3 ? 'مكتمل ✓' : (lvl >= maxLvl ? 'مقفلة مؤقتاً' : cost + ' دينار'));
        var btn = TF.ui.btn(self, colX + 700, rowY, 170, 44, label, function () {
          if (TF.State.buyUpgrade(line.unit, line.line)) {
            TF.sfx('purchase'); // صوت شراء مخصص — لا رنين وصول الذهب (ت-2، دورة 0256)
            self.scene.restart();
          } else {
            self.msg.setText('لا يكفي رصيدك');
          }
        }, { fontSize: 22 });
        if (cost === null) btn.setEnabled(false);
        else if (TF.State.get().dinars < cost) btn.setGreyed(true); // رمادي لكنه يستقبل النقر فيعرض «لا يكفي رصيدك» (Q-08)
      });
      // الأشكال البديلة التجميلية — عمودان أيضاً (3 صفوف × 2)
      var skinsY = TOP_Y + 9 * ROW_H + 28;
      this.add.text(960, skinsY, '— الأشكال البديلة (تجميلية فقط — بلا أي ميزة قتالية — 200 دينار للشكل) —', { fontSize: '26px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5);
      TF.UNIT_ORDER.forEach(function (id, idx) {
        var col = idx < 3 ? 0 : 1;
        var row = col === 0 ? idx : idx - 3;
        var colX = col === 0 ? 80 : 1000;
        var rowY = skinsY + 42 + row * 50;
        var owned = !!TF.State.get().skins[id];
        var active = TF.State.get().activeSkins[id] === 'alt';
        self.add.image(colX + 20, rowY, 'icon-' + TF.UNITS[id].tex).setDisplaySize(40, 40); // (م-1، 0725): أيقونة UI المربعة بمفتاح icon-unit-<id> لا unit-<id> — (فجوة 4، 0847): 40×40 مربعة بلا تمدد عمودي
        self.add.text(colX + 50, rowY, TF.UNITS[id].name + ' — ' + TF.SKINS[id].name, { fontSize: '24px', color: '#ffffff' }).setOrigin(0, 0.5);
        var label = !owned ? 'شراء: 200 دينار' : active ? 'مفعّل ✓ — للأساسي' : 'تفعيل الشكل';
        var btn = TF.ui.btn(self, colX + 640, rowY, 240, 44, label, function () {
          if (!owned) {
            if (TF.State.buySkin(id)) { TF.sfx('purchase'); self.scene.restart(); } // صوت شراء مخصص (ت-2، دورة 0256)
            else self.msg.setText('لا يكفي رصيدك');
          } else {
            TF.State.setSkin(id, active ? 'default' : 'alt');
            self.scene.restart();
          }
        }, { fontSize: 20 });
        if (!owned && TF.State.get().dinars < 200) btn.setGreyed(true); // رمادي لكنه يستقبل النقر فيعرض «لا يكفي رصيدك» (Q-08)
      });
      TF.ui.btn(this, 960, 1020, 300, 70, '← الرئيسية', function () { self.scene.start('Home'); }, { fontSize: 30 });
    }
  });

  // الإعدادات — الصوت (كتم الكل/مستوى عام/مستوى كل قناة/أناشيد) + إعادة تعيين الحفظ
  // كل القراءة والكتابة عبر واجهة TF_AUDIO فقط (TF.applySoundSettings) — بلا منطق صوت محلي هنا.
  TF.Settings = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Settings' }); },
    create: function () {
      this.add.rectangle(960, 540, 1920, 1080, 0x14100a);
      TF.ui.title(this, 960, 120, 'الإعدادات', 64);
      var self = this;
      var s = TF.State.get().settings;
      var sndBtn = TF.ui.btn(this, 960, 270, 480, 90, s.sound ? 'الصوت: مفعّل' : 'الصوت: مكتوم', function () {
        var st = TF.State.get();
        st.settings.sound = !st.settings.sound; TF.State.save(); TF.applySoundSettings();
        sndBtn._txt.setText(st.settings.sound ? 'الصوت: مفعّل' : 'الصوت: مكتوم');
        sndBtn.fitText(); // (ت-1، 0643): إعادة الملاءمة بعد تغيير التسمية
      }, { fontSize: 34 });
      var volTxt = this.add.text(960, 385, 'مستوى الصوت: ' + Math.round(s.volume * 100) + '٪', { fontSize: '32px', color: '#ffffff' }).setOrigin(0.5);
      TF.ui.btn(this, 760, 465, 120, 80, '−', function () {
        var st = TF.State.get();
        st.settings.volume = Math.max(0, (st.settings.volume - 0.1)); TF.State.save(); TF.applySoundSettings();
        volTxt.setText('مستوى الصوت: ' + Math.round(st.settings.volume * 100) + '٪');
      }, { fontSize: 40 });
      TF.ui.btn(this, 1160, 465, 120, 80, '+', function () {
        var st = TF.State.get();
        st.settings.volume = Math.min(1, (st.settings.volume + 0.1)); TF.State.save(); TF.applySoundSettings();
        volTxt.setText('مستوى الصوت: ' + Math.round(st.settings.volume * 100) + '٪');
      }, { fontSize: 40 });
      // مستويات القنوات: مؤثرات/أصوات/أجواء/أناشيد — كل قناة مستوى منفصل 0..100% يُحفظ محلياً
      // ويُدفع لمحرك الصوت عبر TF.applySoundSettings (setChannelVolume — يضيفه مهندس الصوت في audio.js).
      this.add.text(960, 540, '— مستويات القنوات —', { fontSize: '30px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5);
      var CH_NAMES = { sfx: 'المؤثرات', voice: 'الأصوات', ambient: 'الأجواء', nasheed: 'الأناشيد' };
      ['sfx', 'voice', 'ambient', 'nasheed'].forEach(function (ch, i) {
        var rowY = 595 + i * 45;
        self.add.text(560, rowY, CH_NAMES[ch], { fontSize: '30px', color: '#ffffff' }).setOrigin(0.5);
        var pct = self.add.text(1230, rowY, Math.round(TF.State.channelVolume(ch) * 100) + '٪', { fontSize: '30px', color: '#ffffff' }).setOrigin(0, 0.5);
        TF.ui.slider(self, 960, rowY, 400, TF.State.channelVolume(ch), function (v) {
          TF.State.setChannelVolume(ch, v); TF.applySoundSettings();
          pct.setText(Math.round(TF.State.channelVolume(ch) * 100) + '٪');
        });
      });
      // أناشيد المعارك: صوت بشري فقط بلا آلات — اختيارية ومغلقة افتراضياً، ولا تُشغَّل إلا بالتفعيل هنا
      var nsLabel = function () { return 'أناشيد المعارك (صوت بشري فقط، بلا آلات): ' + (TF.State.get().settings.nasheeds ? 'مفعّلة' : 'مغلقة'); };
      var nsBtn = TF.ui.btn(this, 960, 810, 800, 80, nsLabel(), function () {
        TF.State.setNasheeds(!TF.State.get().settings.nasheeds); TF.applySoundSettings();
        nsBtn._txt.setText(nsLabel());
        nsBtn.fitText(); // (ت-1، 0643): إعادة الملاءمة بعد تغيير التسمية
      }, { fontSize: 30 });
      var resetArmed = false; // تأكيد بنقرتين: النقرة الأولى تسليح فقط، الثانية تمسح فعلاً (ت5)
      var resetBtn = TF.ui.btn(this, 960, 905, 560, 80, 'إعادة تعيين التقدم', function () {
        if (!resetArmed) {
          resetArmed = true;
          resetBtn._txt.setText('تأكيد المسح؟ اضغط مجدداً');
          resetBtn.fitText(); // (ت-1، 0643): إعادة الملاءمة بعد تغيير التسمية
          return;
        }
        TF.State.reset();
        // (م-4، 0452): إعادة بناء الشاشة فوراً فتُقرأ كل العناصر من الحالة الجديدة
        // (زر الصوت، مستوى الصوت، منزلقات القنوات، الأناشيد) — كان الزر يغيّر
        // تسميته فقط فتبقى الشاشة تعرض قيماً قديمة كاذبة حتى المغادرة والعودة.
        // resetArmed يُصفَّر ضمناً لأن إعادة البناء تعيد create من جديد، فيعود
        // تأكيد النقرتين؛ ويُدفع الصوت الافتراضي لمحرك الصوت فوراً.
        TF.applySoundSettings();
        self.scene.restart();
      }, { fontSize: 32, color: 0x5a2020 });
      TF.ui.btn(this, 960, 1000, 300, 70, '← الرئيسية', function () { self.scene.start('Home'); }, { fontSize: 30 });
    }
  });
})();
