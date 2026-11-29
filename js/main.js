// main.js — إعداد Phaser وتسجيل المشاهد (1920×1080 أفقي، عربي RTL)
(function () {
  'use strict';
  // تلميح تدوير الجهاز (م-6، 0406): اللعبة أفقية 1920×1080؛ في الوضع العمودي
  // يظهر غطاء «أدر جهازك» (div#rotate-hint في index.html) بدل شريط صغير بلا تفسير
  function updateRotateHint() {
    var el = document.getElementById('rotate-hint');
    if (el) el.style.display = (window.innerHeight > window.innerWidth) ? 'flex' : 'none';
  }
  window.addEventListener('resize', updateRotateHint);
  window.addEventListener('orientationchange', updateRotateHint);
  updateRotateHint();
  window.addEventListener('error', function (e) {
    try { window.__TF_LOG.push('JS ERROR: ' + e.message + ' @ ' + (e.filename || '') + ':' + (e.lineno || '')); } catch (err) {}
    try { console.log('[TF] JS ERROR: ' + e.message + ' @ ' + (e.filename || '') + ':' + (e.lineno || '')); } catch (err2) {}
  });
  var config = {
    type: (TF.PARAMS.renderer === 'canvas') ? Phaser.CANVAS : Phaser.AUTO,
    parent: 'game',
    width: 1920,
    height: 1080,
    backgroundColor: '#0d0a06',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [TF.Boot, TF.Splash, TF.Home, TF.MapScene, TF.RegionCard, TF.PreBattle, TF.Battle, TF.Victory, TF.Defeat, TF.Upgrades, TF.Settings, TF.About],
    fps: { target: 60 },
    banner: false
  };
  try {
    window.__TF_GAME = new Phaser.Game(config);
    TF.log('Phaser ' + Phaser.VERSION + ' started');
  } catch (e) {
    document.body.innerHTML += '<pre style="color:#fff">فشل تشغيل اللعبة: ' + e.message + '</pre>';
  }
})();
