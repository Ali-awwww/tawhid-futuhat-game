// شاشة «عن اللعبة» — معلومات تاريخية منفصلة خارج اللعب (تعليمية)
(function () {
  'use strict';
  TF.About = new Phaser.Class({
    Extends: Phaser.Scene,
    initialize: function () { Phaser.Scene.call(this, { key: 'About' }); },
    create: function () {
      this.add.rectangle(960, 540, 1920, 1080, 0x14100a);
      TF.ui.title(this, 960, 110, 'عن اللعبة', 64);
      TF.ui.panel(this, 960, 560, 1300, 700);
      var lines = [
        '«توحيد وفتوحات» لعبة محاكاة استراتيجية مبسطة،',
        'مستوحاة من الفتوحات الإسلامية.',
        '',
        'هي ليست رواية تاريخية دقيقة،',
        'ولا تحاكي معركة بعينها بتفاصيلها.',
        '',
        'الصحابة رضي الله عنهم لا يُجسَّدون أبداً بأي شكل،',
        'ولا يظهر أي صحابي كشخصية في اللعبة.',
        '',
        'كل الوحدات جنود عامون بلا أسماء أشخاص،',
        'والعدو جيوش محاربة فقط — لا مدنيين.',
        '',
        'لا نص قرآني داخل اللعب إطلاقاً.',
        '',
        'نشيد «الحمد لله» — جواد سيد (CC BY 3.0).',
        'المصدر: ويكيميديا كومنز (Wikimedia Commons).'
      ];
      this.add.text(960, 560, lines.join('\n'), {
        fontSize: '30px', color: '#f5e9c8', align: 'center', lineSpacing: 10
      }).setOrigin(0.5);
      var self = this;
      TF.ui.btn(this, 960, 980, 320, 80, '← رجوع', function () { self.scene.start('Home'); }, { fontSize: 30 });
    }
  });
})();
