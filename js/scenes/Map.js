// خريطة الحملة — 26 منطقة: مقفلة / متاحة / مفتوحة (علم أبيض مغروس)
(function () {
  'use strict';
  TF.MapScene = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Map' }); },
    create: function () {
      this.add.image(960, 540, 'map').setDisplaySize(1920, 1080);
      TF.ui.dinarsText(this, 1650, 70);
      var self = this;
      var back = TF.ui.btn(this, 150, 70, 200, 70, '← الرئيسية', function () { self.scene.start('Home'); }, { fontSize: 28 });
      // التمرير الثاني للأسماء والنجوم (م-6، 0452): تُرسم بعد العقد والأعلام والأقفال
      // كلها فتبقى الأسماء دائماً فوق الأعلام (علم العراق كان يخفي وسط «البحرين»،
      // وعلم القسطنطينية طرف «بلاد الروم»).
      var labels = [];
      TF.REGIONS.forEach(function (r) {
        var opened = TF.State.isCompleted(r.id);
        var avail = TF.regionAvailable(r.id);
        var x = r.x, y = r.y + 60;
        // عقدة المنطقة — تعبئة معتمة تماماً (ح-1، 0452، الجانب الكودي): كانت 0.9
        // فتشفّ حروف الاسم المخبوز في map.png من داخل الدائرة نفسها بنسبة 10%؛
        // 1.0 تخفي الشبح الداخلي. وأُزيل المخبوز نفسه كاملاً بإعادة تصدير
        // map.png بلا region-label (0452) وبلا نصّي العنوان (0541).
        var circle = self.add.circle(x, y, 42, opened ? 0x2fae4e : avail ? 0xc9a227 : 0x555555, 1).setStrokeStyle(3, 0xffffff);
        var emb = self.add.image(x, y, 'emblem-' + r.id).setDisplaySize(58, 58);
        // المقفلة أغمق بلون تعبئة داكن بدل الشفافية — الشفافية كانت تعيد إظهار
        // الاسم المخبوز من تحت العقدة (ح-1).
        if (!avail) { emb.setAlpha(0.35); circle.setFillStyle(0x333333, 1); }
        labels.push({ x: x, y: y, r: r });
        if (opened) {
          // علم الفتح يمين العقدة (ت-2 أُعيد فحصه 0406: التداخل المزعوم ~6×16 مع عقدة
          // البحرين كان قياساً ضد المربع المحيط؛ العقدة دائرة نصف قطرها 42 وأقرب نقطة
          // من العلم لمركز البحرين على بُعد 44.4 بكسل — فلا تداخل بصري أصلاً)
          // (ت-2، 0643): كان العلم عند (x+34, y−34) فلامست زاويته العلوية اليسرى
          // الطرف الأيمن لصف النجوم (~17×9 بكسلات: العلم y ‏−56..−12 والنجوم تنتهي
          // y ‏−47)؛ نُقل إلى (x+40, y−20) فيمتد y ‏−42..+2 بفجوة ~5 بكسلات عن النجوم
          // (مقاسة بالخط الحقيقي DejaVu 22: عرض «★★★» 59.2 بكسلاً) — بلا تلامس.
          // (ت-1، 0725): العرض بنسبة viewBox الصحيحة 33×44 (كان 44×44 على نسيج
          // 64×64 فيُضغط العلم عمودياً إلى 75%) — الامتداد العمودي y ‏−42..+2
          // كما هو فالفجوة 5 بكسلات عن النجوم باقية (ت-2، 0643).
          self.add.image(x + 40, y - 20, 'flag-marker').setDisplaySize(33, 44);
        }
        if (!avail) {
          self.add.image(x, y, 'icon-lock').setDisplaySize(40, 40);
        }
        // منطقة اللمس هي العقدة الدائرية نفسها (م-1، 0406): منطقة مستطيلة 110×110
        // كانت تتداخل في 5 أزواج (أقربها البحرين–العراق ~24 بكسل) فيفتح النقر بطاقة
        // المنطقة الخطأ؛ وحتى 84×84 مربعة تتداخل في البحرين–العراق (40×10) لأن
        // التداخل مستطيل لا قطري — فلا يكفي تصغير المستطيل. الحل: hitArea دائرية
        // صريحة (Phaser.Geom.Circle) بنصف قطر العقدة 42: أقرب مركزين على بُعد
        // 86 بكسل > 84 فلا تتداخل أي منطقتين أبداً (تحقق عددياً). ملاحظة: إحداثيات
        // الـ hitArea نسبية للزاوية العليا اليسرى للحدود (pointWithinHitArea يضيف
        // displayOrigin) فمركز الدائرة (42,42) لا (0,0). الصور فوق العقدة
        // (شعار/قفل/علم) ليست تفاعلية فلا تحجب النقر
        circle.setInteractive({ hitArea: new Phaser.Geom.Circle(42, 42, 42), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
        circle.on('pointerdown', function () {
          if (!avail) {
            TF.sfx('button-click');
            // رسالة واحدة قابلة لإعادة الاستخدام تختفي بعد 2.5 ثانية (م-7، 0406):
            // كان كل نقرة تنشئ نصاً جديداً بلا حذف فيتراكم
            if (self._lockedMsg) self._lockedMsg.destroy();
            // (ت-2، 0452): إلغاء مؤقت الإخفاء السابق قبل جدولة الجديد — نقرة ثانية
            // كان مؤقت الأولى يدمّر رسالتها قبل أوانها.
            if (self._lockedTimer) self._lockedTimer.remove(false);
            self._lockedMsg = self.add.text(960, 1000, 'هذه الأرض مقفلة — افتح الأرض السابقة أولاً', { fontSize: '30px', color: '#ff8888', backgroundColor: '#000000aa', padding: { x: 14, y: 8 } }).setOrigin(0.5).setDepth(50);
            self._lockedTimer = self.time.delayedCall(2500, function () { if (self._lockedMsg) { self._lockedMsg.destroy(); self._lockedMsg = null; } });
            return;
          }
          self.scene.start('RegionCard', { regionId: r.id });
        });
      });
      // التمرير الثاني (م-6، 0452): نجوم الصعوبة وأسماء Canvas فوق كل شيء —
      // map.png بلا أي نص مخبوز بعد إعادة التصدير (أسماء المناطق أُزيلت في
      // 0452، ونصّا العنوان في 0541)، فأسماء Canvas هي المقروءة الوحيدة.
      labels.forEach(function (L) {
        var stars = '★'.repeat(L.r.tierInfo.stars) + '☆'.repeat(3 - L.r.tierInfo.stars);
        self.add.text(L.x, L.y - 58, stars, { fontSize: '22px', color: '#ffd700', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5);
        self.add.text(L.x, L.y - 92, L.r.name, { fontSize: '24px', color: '#ffffff', fontStyle: 'bold', stroke: '#000000', strokeThickness: 5 }).setOrigin(0.5);
      });
      // وسيلة إيضاح + عدّاد تقدّم (م-7، 0452): ألوان العقد والنجوم بلا تفسير قبل اليوم.
      // وسيلة الإيضاح أعلى الوسط (y=40 — أعلى اسم منطقة عند y=155 (بلاد الترك؛
      // القسطنطينية وحدها عند 177) فلا تصادم — صحّح الرقم في 0643، كان 177)،
      // والعدّاد أسفل اليسار بعيداً عن رسالة القفل (وسط y=1000) وزر الرئيسية.
      // (ت-8، 0541): ترتيب RTL — القارئ العربي يمسح من اليمين: «مفتوحة» أولاً
      // يميناً، والنقطة الملوّنة يمين تسميتها (كالرصاصة في قائمة عربية)؛ فجوة 8
      // داخل الزوج (تسمية/نقطة) و24 بين الأزواج ليبقى الاقتران واضحاً. تُبنى
      // القائمة بترتيب العرض من اليسار إلى اليمين (النجوم يساراً).
      (function () {
        var legY = 40;
        var items = [];
        var dot = function (color, gapAfter) { var c = self.add.circle(0, legY, 9, color).setStrokeStyle(2, 0xffffff).setDepth(1); items.push({ obj: c, w: 18, isText: false, gapAfter: gapAfter }); return c; };
        var lab = function (txt, color, gapAfter) { var t = self.add.text(0, legY, txt, { fontSize: '24px', color: color || '#ffffff', fontStyle: 'bold', stroke: '#000000', strokeThickness: 4 }).setOrigin(0, 0.5).setDepth(1); items.push({ obj: t, w: t.width, isText: true, gapAfter: gapAfter }); return t; };
        lab('★ النجوم: الصعوبة', '#ffd700', 24);
        lab('مقفلة', null, 8); dot(0x555555, 24);
        lab('متاحة', null, 8); dot(0xc9a227, 24);
        lab('مفتوحة', null, 8); dot(0x2fae4e, 0);
        var total = 0;
        items.forEach(function (it, i) { total += it.w + (i < items.length - 1 ? it.gapAfter : 0); });
        var x = 960 - total / 2;
        items.forEach(function (it, i) {
          // النص أصله يسار (0, 0.5) فيوضع عند x؛ الدائرة مركزها فيوضع عند x+9
          it.obj.x = it.isText ? x : x + 9;
          x += it.w + (i < items.length - 1 ? it.gapAfter : 0);
        });
        self.add.rectangle(960, legY, total + 32, 40, 0x000000, 0.55).setDepth(0);
      })();
      var openedCount = 0;
      TF.REGIONS.forEach(function (r) { if (TF.State.isCompleted(r.id)) openedCount++; });
      self.add.text(30, 1035, 'فُتحت ' + openedCount + ' من 26', { fontSize: '24px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#00000088', padding: { x: 12, y: 6 } }).setOrigin(0, 0.5);
      // خط التقدم: أرقام الترتيب بجانب العقد
      // الخريطة تعرض كل المناطق الـ 26 معاً فلا جو منطقة واحد يناسبها —
      // تبقى night-camp (المعسكر بين المعارك)؛ وجو المنطقة يُسمع داخل معركتها (ح-2).
      TF.ambient('night-camp');
    }
  });
})();
