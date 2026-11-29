// Boot — تحميل الأصول المشتركة (المسارات المتداخلة الرسمية فقط) ثم Splash
(function () {
  'use strict';
  window.TF = window.TF || {};
  // رقم إصدار اللعبة — ثابت واحد يقرأه سطر الإصدار في الرئيسية (ت-7، 0541)؛
  // يُحدَّث هنا مع كل نشر جديد. Boot.js يُحمَّل قبل كل المشاهد (index.html)
  // فالثابت موجود قبل أن تقرأه الرئيسية وقت الإنشاء.
  TF.VERSION = '1.5.5';
  // معاملات URL للاختبار: ?autotest=1 ?formation-test=1
  var q = {};
  try {
    location.search.replace(/[?&]+([^=&]+)=([^&]*)/gi, function (m, k, v) { q[k] = decodeURIComponent(v); });
  } catch (e) {}
  TF.PARAMS = q;

  // أدوات واجهة مشتركة
  // الخط المعلن للعبة (م-5، 0406): Noto Sans Arabic للعربية + DejaVu (مقتطع
  // للرموز ★ ☆ ✓ ● ○ ◆ ← − — ...) — @font-face محلية في index.html، وBoot.create
  // ينتظر تحميلها قبل أول مشهد فيه نص.
  // (ت-3، 0643): اعتماد صامت على DejaVu — اللاتينية A–Z وa–z وعلامتا + و/ والقوسان
  // () غائبة كلياً من Noto Sans Arabic (عادي/عريض) فتُصيَّر من المقتطع عبر مكدس
  // الخطوط؛ عند أي إعادة بناء لمقتطع DejaVu (ت-9، 0452) يجب إبقاء اللاتينية و+ و/
  // و() فيه وإلا انكسرت نصوص حية بصمت («CC BY 3.0» في «عن اللعبة»، «+150 دينار»،
  // «8000 / 8000»، «السكان: 50/50»). والحرف U+2026 (علامة الحذف الأفقية) غائب من
  // الخطوط الأربعة كلها — لا يُستعمل في أي نص حي (استُبدل بثلاث نقاط عادية «...» في
  // التعليقين الوحيدين اللذين كان فيهما: هنا وindex.html — ت-9، 0452).
  // (إصلاح 04:06 — عطل إقلاع: كان السطر TF.ui.font = ... هنا قبل تعريف TF.ui
  // نفسه في السطر 31 فيرمي TypeError ويمنع اللعبة من الإقلاع إطلاقاً؛
  // نُقل الإسناد إلى ما بعد تعريف TF.ui مباشرةً أدناه.)
  // حقن الخط في كل نصوص Phaser تلقائياً: كل add.text يمر عبر
  // GameObjectFactory.text فيُضاف fontFamily إن لم يُحدَّد (حارس: إن تغيّر
  // مصنع Phaser تبقى مساعدات TF.ui أدناه تحمل الخط صراحةً)
  if (typeof Phaser !== 'undefined' && Phaser.GameObjects && Phaser.GameObjects.GameObjectFactory
      && Phaser.GameObjects.GameObjectFactory.prototype.text) {
    (function () {
      var _addText = Phaser.GameObjects.GameObjectFactory.prototype.text;
      Phaser.GameObjects.GameObjectFactory.prototype.text = function (x, y, text, style) {
        style = style || {};
        if (!style.fontFamily) style.fontFamily = TF.ui.font;
        return _addText.call(this, x, y, text, style);
      };
    })();
  }
  TF.ui = {
    btn: function (scene, x, y, w, h, text, cb, opts) {
      opts = opts || {};
      var bg = scene.add.rectangle(0, 0, w, h, opts.color || 0x2b2118, 0.92).setStrokeStyle(3, opts.border || 0xc9a227);
      if (opts.radius) { /* مستطيل بزوايا — Phaser rectangle بلا نصف قطر؛ نستخدم graphics إن لزم */ }
      var fs = opts.fontSize || 34;
      var t = scene.add.text(0, 0, text, { fontSize: fs + 'px', fontFamily: TF.ui.font, color: opts.textColor || '#f5e9c8', fontStyle: 'bold', align: 'center' }).setOrigin(0.5);
      var c = scene.add.container(x, y, [bg, t]);
      c.setSize(w, h);
      c.setInteractive({ useHandCursor: true });
      c.on('pointerover', function () { if (!c._greyed) bg.setFillStyle(opts.hoverColor || 0x4a3a22); });
      c.on('pointerout', function () { bg.setFillStyle(c._greyed ? 0x555555 : (opts.color || 0x2b2118)); });
      // (ت-1، 0541): لا صوت نقر لزر لا يعمل أثناء الإيقاف — الصوت كان يُعزف
      // قبل استدعاء cb فيرجع حارس الإيقاف بلا فعل بعد أن سُمع النقر؛ أزرار
      // لوحة الإيقاف نفسها (داخل حاوية pausePanel) تبقى بصوتها لأنها مقصودة
      // أن تعمل أثناء الإيقاف.
      c.on('pointerdown', function () { if (!(scene.paused && !c.parentContainer)) TF.sfx('button-click'); if (cb) cb(); });
      c._bg = bg; c._txt = t;
      // (ت-9، 0541): الملاءمة دالة على الزر نفسه — تسميات تُضبط لاحقاً عبر
      // _txt.setText مباشرة (مثل تسمية زر القدرة في Battle.js) كانت تتجاوز
      // الملاءمة لأنها كانت عند الإنشاء فقط؛ fitText تُستدعى بعد كل تغيير
      // تسمية فتعيد القياس من الحجم الأساسي ثم تصغّر حتى يتسع النص.
      c._baseFs = fs; c._w = w;
      c.fitText = function () {
        var f = c._baseFs;
        c._txt.setFontSize(f);
        while (f > 16 && c._txt.width > c._w - 16) { f -= 2; c._txt.setFontSize(f); }
      };
      // ملاءمة النص لعرض الزر (م-5، نقد 0256): تصغير تدريجي حتى يتسع النص
      // لعرض الزر (بحد أدنى 16) — بلا فيض خارج الزر مهما طالت التسمية
      c.fitText();
      c.setEnabled = function (en) {
        c._enabled = en;
        if (en) c._greyed = false;
        bg.setFillStyle(en ? (opts.color || 0x2b2118) : 0x555555);
        bg.setStrokeStyle(3, en ? (opts.border || 0xc9a227) : 0x777777);
        t.setColor(en ? (opts.textColor || '#f5e9c8') : '#aaaaaa');
        if (en) c.setInteractive({ useHandCursor: true }); else c.disableInteractive();
      };
      // رمادي لكنه يستقبل النقر (Q-08): يبقى الزر قابلاً للنقر فيعرض رسالة «لا يكفي رصيدك» بدل التعطيل الكامل
      c.setGreyed = function (grey) {
        c._greyed = !!grey;
        bg.setFillStyle(grey ? 0x555555 : (opts.color || 0x2b2118));
        bg.setStrokeStyle(3, grey ? 0x777777 : (opts.border || 0xc9a227));
        t.setColor(grey ? '#aaaaaa' : (opts.textColor || '#f5e9c8'));
      };
      c._greyed = false;
      c._enabled = true;
      return c;
    },
    panel: function (scene, x, y, w, h, color) {
      var bg = scene.add.rectangle(x, y, w, h, color || 0x1a140d, 0.94).setStrokeStyle(4, 0xc9a227);
      return bg;
    },
    // منزلق مستوى صوت (سحب أفقي): مسار + تعبئة ذهبية + مقبض.
    // value ابتدائي 0..1، وonChange(v) يُستدعى عند كل تغيير أثناء السحب.
    // يعيد { container, setValue(v), getValue() }.
    slider: function (scene, x, y, w, value, onChange, opts) {
      opts = opts || {};
      var trackH = 14, handleR = 15;
      var c = scene.add.container(x, y);
      var track = scene.add.rectangle(0, 0, w, trackH, 0x3a2f1e).setStrokeStyle(2, 0xc9a227);
      var fill = scene.add.rectangle(-w / 2, 0, 0, trackH, 0xc9a227).setOrigin(0, 0.5);
      var handle = scene.add.circle(0, 0, handleR, 0x2b2118).setStrokeStyle(3, 0xc9a227);
      c.add([track, fill, handle]);
      var st = { value: Math.max(0, Math.min(1, value)), dragging: false };
      var render = function () {
        fill.width = Math.max(0, st.value * w);
        handle.x = -w / 2 + st.value * w;
      };
      var setFromPointer = function (p) {
        st.value = Math.max(0, Math.min(1, (p.x - (x - w / 2)) / w));
        render();
        if (onChange) onChange(st.value);
      };
      render();
      // منطقة لمس واسعة فوق المسار كله (بما فيه المقبض) — 44 بكسلاً لا 52
      // (ت-3، 0452): صفوف المنزلقات متباعدة 45 بكسلاً في Upgrades.js فتداخلت
      // مناطق اللمس 7 بكسلات؛ 44 < 45 فلا تداخل.
      track.setInteractive(new Phaser.Geom.Rectangle(-w / 2, -22, w, 44), Phaser.Geom.Rectangle.Contains);
      track.on('pointerdown', function (p) { st.dragging = true; setFromPointer(p); });
      scene.input.on('pointermove', function (p) { if (st.dragging) setFromPointer(p); });
      scene.input.on('pointerup', function () { st.dragging = false; });
      return {
        container: c,
        setValue: function (v) { st.value = Math.max(0, Math.min(1, v)); render(); },
        getValue: function () { return st.value; }
      };
    },
    title: function (scene, x, y, text, size) {
      return scene.add.text(x, y, text, { fontSize: (size || 64) + 'px', fontFamily: TF.ui.font, color: '#f5e9c8', fontStyle: 'bold', align: 'center' }).setOrigin(0.5); // بلا stroke — الـ stroke يضاعف الحروف العربية في Canvas
    },
    dinarsText: function (scene, x, y) {
      var s = TF.State.get();
      return scene.add.text(x, y, 'الدنانير: ' + s.dinars + '  ◆', { fontSize: '32px', fontFamily: TF.ui.font, color: '#ffd700', fontStyle: 'bold', backgroundColor: '#00000088', padding: { x: 12, y: 6 } }).setOrigin(0.5);
    }
  };
  // الخط المعلن — بعد تعريف TF.ui (انظر التعليق أعلاه): كل مساعدات TF.ui
  // تقرأ TF.ui.font وقت الاستدعاء، فيبقى الخط سارياً بعد هذا الإسناد.
  TF.ui.font = '"Noto Sans Arabic", "DejaVu Sans", sans-serif';

  TF.Boot = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Boot' }); },
    preload: function () {
      var self = this;
      this.load.image('splash', 'assets/splash/splash-1920x1080.png');
      this.load.image('map', 'assets/map/map.png');
      this.load.image('victory-bg', 'assets/screens/victory-ai.png'); // صورة AI بلا نصوص — كل النصوص من الكود (إصلاح ح2)
      this.load.image('defeat-bg', 'assets/screens/defeat-ai.png'); // خلفية عاصفة نظيفة + حامل راية بالعلم الأبيض سليماً مرفوعاً مدمج فيها (إصلاح ح-1، دورة 0256) — بلا سارية فارغة؛ النصوص والأزرار من الكود
      // (ح-1، 0725): الرايتان viewBox ‏400×800 (نسبة 0.5 عمودية) فمقاس التحميل
      // يجب أن يطابق النسبة نفسها — كان {300,190} فيحوّل محمّل SVG المحتوى إلى
      // شريط 95×190 داخل النسيج (meet) فتُعرض الراية شريطاً 60 بكسلاً بسارية
      // شعرية و«الله أكبر» مضغوطة غير مقروءة؛ {200,400} يملأ النسيج بالمحتوى
      // فيبقى العرض 190×380 صحيحاً بمقياس موحّد، ويعود نص علم العدو (41,−287)
      // ممركزاً على القماش (مركزه +42.5، −286.7).
      this.load.svg('banner-ours', 'assets/banners/our-banner.svg', { width: 200, height: 400 });
      this.load.svg('banner-enemy', 'assets/banners/enemy-banner.svg', { width: 200, height: 400 });
      // (ت-1، 0725): علم الفتح viewBox ‏60×80 (نسبة 0.75) — كان يُحمَّل 64×64
      // فيُضغط عمودياً إلى 75%؛ {48,64} يطابق النسبة.
      this.load.svg('flag-marker', 'assets/map/flag-marker.svg', { width: 48, height: 64 });
      this.load.svg('icon-game', 'assets/icon/icon.svg', { width: 128, height: 128 });
      // أيقونات الواجهة
      // (م-1، 0725): أيقونات الوحدات المربعة تُحمَّل بمفاتيح مميزة icon-unit-<id>
      // لا بمفتاح unit-<id> نفسه — كان المفتاح مكرراً مع SVG الجسم الكامل أدناه
      // فيرفض TextureManager التسجيل الثاني بخطأ «Texture key already in use»
      // ويفوز من يكتمل تحميله أولاً فيتشوّه أحد السطحين (أزرار التدريب أو احتياطي
      // المعركة)؛ الملفات في assets/ui/ ما زالت unit-<id>.svg كما هي.
      ['miner', 'swordwrath', 'archer', 'spearton', 'horseman', 'standard-bearer'].forEach(function (id) {
        self.load.svg('icon-unit-' + id, 'assets/ui/unit-' + id + '.svg', { width: 96, height: 96 });
      });
      ['order-attack', 'order-defend', 'order-fortify', 'btn-pause', 'btn-sound',
       'support-nafir', 'support-tibabah', 'support-reinforcements', 'support-banner',
       'icon-gold', 'icon-dinar', 'icon-lock', 'icon-flag'].forEach(function (k) {
        self.load.svg(k, 'assets/ui/' + k + '.svg', { width: 96, height: 96 });
      });
      // وحدات جيشنا (SVG كاملة الجسم)
      TF.UNIT_ORDER.forEach(function (id) {
        self.load.svg(TF.UNITS[id].tex, 'assets/' + TF.UNITS[id].art, { width: 200, height: 350 });
      });
      // إطارات الصور (sprite frames): تُحمَّل فقط للوحدات المفعّلة في js/data/frames.js؛
      // غياب الملف = تحذير فقط، وتعود الوحدة تلقائياً إلى SVG (TF.createUnitSprite يفحص textures.exists)
      Object.keys(TF.FRAMES || {}).forEach(function (type) {
        var cfg = TF.FRAMES[type];
        if (cfg.enabled) self.load.spritesheet('frames-' + type, cfg.sheet, { frameWidth: cfg.frameWidth, frameHeight: cfg.frameHeight });
      });
      // شعارات المناطق
      TF.REGIONS.forEach(function (r) {
        self.load.svg('emblem-' + r.id, 'assets/map/emblems/' + r.emblem + '.svg', { width: 120, height: 120 });
      });
      // قادة المناطق الكبرى
      ['fares', 'misr', 'room', 'constantinople'].forEach(function (r) {
        self.load.svg('leader-' + r, 'assets/leaders/' + r + '/leader.svg', { width: 260, height: 420 });
      });
      this.load.on('loaderror', function (f) { TF.log('asset failed: ' + f.key + ' ' + f.url); });
    },
    create: function () {
      TF.applySoundSettings();
      TF.log('boot complete; autotest=' + (TF.PARAMS.autotest || '0') + ' formation-test=' + (TF.PARAMS['formation-test'] || '0'));
      var self = this;
      var start = function () {
        if (TF.PARAMS.scene) { self.scene.start(TF.PARAMS.scene); return; }
        if (TF.PARAMS.autotest === '1' || TF.PARAMS['formation-test'] === '1') {
          self.scene.start('Battle', { regionId: 'hijaz', battleNo: 1, mode: 'campaign', support: [], test: TF.PARAMS['formation-test'] === '1' ? 'formation' : 'autotest' });
        } else {
          self.scene.start('Splash');
        }
      };
      // انتظار تحميل الخطوط المعلنة قبل أول مشهد فيه نص (م-5، 0406): بلا انتظار
      // قد تُرسم نصوص Splash بخط الجهاز الاحتياطي؛ مهلة 3 ثوانٍ كحد أقصى حتى
      // لا يعلق التشغيل أبداً إن فشل التحميل (والبديل حينها خط الجهاز كما قبل)
      if (document.fonts && document.fonts.load) {
        var done = false;
        var go = function () { if (!done) { done = true; start(); } };
        try {
          Promise.all([
            document.fonts.load('700 32px "Noto Sans Arabic"', 'النصر'),
            document.fonts.load('400 32px "Noto Sans Arabic"', 'النصر'),
            document.fonts.load('700 32px "DejaVu Sans"', '★☆✓'),
            document.fonts.load('400 32px "DejaVu Sans"', '★☆✓')
          ]).then(go, go);
        } catch (e) { go(); }
        setTimeout(go, 3000);
      } else start();
    }
  });
})();
