// الرايتان — وثيقة التوازن §10 + الخطوط الحمراء
// رايتنا: علم أبيض «الله أكبر» على سارية فوق قاعدة حجرية.
// راية العدو: علم قماشي باسم أرضه. مقاومة −70% ضد الأسهم.
// عند الثلث: تعزيزات مجانية (3 مبارزين). عند سقوط الراية (وصول صحتها إلى صفر): رجل يحملها وينسحب بها — لا تُدمَّر ولا تُمزَّق أبداً ولا تُداس أبداً.
(function () {
  'use strict';
  window.TF = window.TF || {};
  TF.Banner = function (scene, opts) {
    this.scene = scene;
    this.side = opts.side;           // 'us' | 'enemy'
    this.x = opts.x;
    this.y = TF.GROUND_Y;
    this.maxHp = opts.maxHp;
    this.hp = opts.maxHp;
    this.regionName = opts.regionName || '';
    this.reinforced = false;        // تعزيزات الثلث أُرسلت؟
    this.destroyed = false;
    this._lastFlutterAt = 0;        // خنق صوت الخفق: مرة كل 0.5 ث كحد أقصى لكل راية
    this._lastShakeAt = 0;          // خنق اهتزاز الكاميرا مثل الصوت (ت-4: كان يهتز عند كل إصابة)
    var c = scene.add.container(this.x, this.y);
    this.container = c;
    // الراية كاملة من فن الرسّام (سارية + قاعدة حجرية + علم قماشي — viewBox ‏400×800)
    var flagKey = this.side === 'us' ? 'banner-ours' : 'banner-enemy';
    this.flag = scene.add.image(0, -195, flagKey);
    this.flag.setDisplaySize(190, 380);
    c.add(this.flag);
    if (this.side === 'enemy') {
      // اسم الأرض مكتوباً على علم العدو (فوق قماش العلم — مركزه ≈ (41, -287))
      // لون ذهبي #e8c15a: نفس ذهبي النص المخبوز الذي أُزيل من enemy-banner.svg (نقد 0406 ح-1) —
      // الأسود #111111 على القماش العنابي #722626 كان شبه غير مقروء (تباين ~1.5:1).
      this.flagText = scene.add.text(41, -287, this.regionName, {
        fontSize: '22px', color: '#e8c15a', fontStyle: 'bold', align: 'center'
      }).setOrigin(0.5);
      // (فجوة 6، 0847): قماش العلم 78.38px فقط — الأسماء الطويلة (القسطنطينية +48.9، ما وراء النهر +32.1…)
      // كانت تفيض عنه؛ يُصغَّر الخط تدريجياً حتى يتسع الاسم داخل القماش (22px كحد أقصى، 12px كحد أدنى).
      var _fs = 22;
      while (this.flagText.width > 76 && _fs > 12) { _fs -= 1; this.flagText.setFontSize(_fs); }
      c.add(this.flagText);
    }
    if (this.side === 'us') {
      // اسم رايتنا مكتوب في فن العلم نفسه؛ نص احتياطي صغير تحت السارية
      var lbl = scene.add.text(0, 30, 'راية التوحيد', { fontSize: '22px', color: '#ffffff', backgroundColor: '#00000088', padding: { x: 8, y: 2 } }).setOrigin(0.5);
      c.add(lbl);
    }
    // شريط الصحة فوق الراية
    this.hpBarBg = scene.add.rectangle(0, -440, 260, 22, 0x222222).setStrokeStyle(2, 0xffffff);
    this.hpBar = scene.add.rectangle(0, -440, 256, 16, this.side === 'us' ? 0x2fae4e : 0xc0392b);
    this.hpText = scene.add.text(0, -470, '', { fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
    c.add(this.hpBarBg); c.add(this.hpBar); c.add(this.hpText);
    this.refreshBar();
  };
  TF.Banner.prototype.refreshBar = function () {
    var f = Math.max(0, this.hp / this.maxHp);
    this.hpBar.width = 256 * f;
    this.hpBar.x = -128 * (1 - f);
    this.hpText.setText(Math.ceil(this.hp) + ' / ' + this.maxHp);
  };
  TF.Banner.prototype.takeDamage = function (amount, isArrow) {
    if (this.destroyed) return 0;
    var dmg = isArrow ? amount * 0.3 : amount;   // مقاومة −70% ضد الأسهم
    this.hp -= dmg;
    // صوت خفق/اهتزاز قماش عند إصابة جنود الراية — خفق حقيقي مولَّد
    // (banner-flutter.wav: رفرفة بطيئة + طرقة سارية — بلا أي تمزيق؛
    //  الملف القديم banner-tear.wav حُذف 2026-11-29 لأنه كان تمزيقاً حرفياً).
    // خنق: مرة كل 0.5 ث كحد أقصى لكل راية حتى لا يتراكب الصوت عند كل ضربة.
    var _now = Date.now();
    if (!this._lastFlutterAt || _now - this._lastFlutterAt >= 500) {
      this._lastFlutterAt = _now;
      TF.sfx('banner-flutter');
    }
    this.refreshBar();
    // اهتزاز الكاميرا مخنوق 0.5 ث مثل الصوت (ت-4: كان يهتز عند كل إصابة راية)
    if (_now - this._lastShakeAt >= 500) {
      this._lastShakeAt = _now;
      this.scene.cameras.main.shake(80, 0.003);
    }
    if (!this.reinforced && this.hp <= this.maxHp / 3 && this.hp > 0) {
      this.reinforced = true;
      if (this.scene.onBannerThird) this.scene.onBannerThird(this.side);
    }
    if (this.hp <= 0) { this.hp = 0; this.destroy(); }
    return dmg;
  };
  TF.Banner.prototype.destroy = function () {
    if (this.destroyed) return;
    this.destroyed = true;
    // الراية لا تُدمَّر أبداً على الشاشة: لا تمزيق ولا دوس — حاملها يحملها فوراً
    // وينسحب بها خلف الصفوف، وتنتهي المعركة (فوز إن كانت راية العدو، هزيمة إن كانت رايتنا).
    this.flag.setVisible(false);
    if (this.flagText) this.flagText.setVisible(false);
    var scene = this.scene;
    var dir = this.side === 'us' ? -1 : 1; // نحن ننسحب يساراً، العدو يميناً (خلف صفوفه)
    var carrier = scene.add.image(this.x, this.y - 130, 'unit-standard-bearer'); // حامل الراية نفسه يحملها — لا عامل بمعوله (م7)
    carrier.setDisplaySize(130, 260); // نسبة صورة حامل الراية 400×800
    if (this.side === 'enemy') carrier.setFlipX(true);
    var flagKey = this.side === 'us' ? 'banner-ours' : 'banner-enemy';
    var flag = scene.add.image(this.x + 60 * -dir, this.y - 280, flagKey);
    flag.setDisplaySize(95, 190); // الراية محمولة قائمةً أثناء الانسحاب
    TF.log('banner at zero: carrier withdraws with the flag (never torn, never trampled)');
    scene.tweens.add({ targets: [carrier, flag], x: '+=' + (900 * dir), duration: 2600, onComplete: function () { carrier.destroy(); flag.destroy(); } });
    if (this.scene.onBannerDestroyed) this.scene.onBannerDestroyed(this.side);
  };
})();
