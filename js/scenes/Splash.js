// Splash — خلفيتها خريطة الحملة، وفي الوسط الراية البيضاء واسم اللعبة والشعار
(function () {
  'use strict';
  TF.Splash = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'Splash' }); },
    create: function () {
      // الخلفية خريطة الحملة معتمة، والعنوان والشعار نص Canvas فوقها —
      // الصورة المخبوزة القديمة (splash-1920x1080.png) حروفها العربية مفككة فلا تُعرض بعد اليوم (Q-12)
      this.add.image(960, 540, 'map').setDisplaySize(1920, 1080);
      this.add.rectangle(960, 540, 1920, 1080, 0x0d0a06, 0.55);
      // (ح-1، 0725): نسيج الراية الآن 200×400 (نسبة 0.5) فيُعرض بنسبة صحيحة
      // 120×240 — كان 380×240 على النسيج المشوّه 300×190 فيظهر المحتوى
      // 120×240 مضغوطاً؛ وبعد إصلاح التحميل صار 380×240 يمدّ الراية أفقياً
      // ×3.17، فالعرض الصحيح بنفس الحجم المرئي هو 120×240.
      // (فجوة 16، 0847): كان العلم في (960,300) يغطي شعار القسطنطينية (x ‏927..957، y ‏207..234) —
      // نُقل إلى فراغ البحر الجنوبي الغربي المفتوح (300,850) فلا يغطي أي شعار أو منطقة.
      this.add.image(300, 850, 'banner-ours').setDisplaySize(120, 240);
      TF.ui.title(this, 960, 560, 'توحيد وفتوحات', 96);
      this.add.text(960, 660, 'النصر أو الشهادة', { fontSize: '40px', color: '#ffd700', fontStyle: 'bold' }).setOrigin(0.5);
      var hint = this.add.text(960, 980, 'اضغط في أي مكان للبدء', { fontSize: '34px', color: '#ffffff', backgroundColor: '#00000088', padding: { x: 12, y: 6 } }).setOrigin(0.5);
      this.tweens.add({ targets: hint, alpha: 0.3, duration: 900, yoyo: true, repeat: -1 });
      this.input.once('pointerdown', function () {
        TF.voice('slogan');
        this.scene.start('Home');
      }, this);
      TF.ambient('night-camp');
    }
  });
})();
