// واجهة عرض الوحدة الموحدة (UnitSprite) — تجريد فوق مصدر الرسم:
//   خلفها إما رسم SVG الحالي (Image + حركة إجرائية في TF.animateUnit)
//   أو spritesheet إطارات (Sprite + تبديل إطارات في TF.animateUnitFrames).
// باقي المحرك (تشكيل، قتال، قدرات، موت، تحديد) يتعامل مع u.img ككائن عرض واحد
// ولا يعرف مصدر الرسم — فتبديل وحدة إلى إطارات = ملف + تهيئة في js/data/frames.js فقط.
(function () {
  'use strict';
  window.TF = window.TF || {};

  // إعداد إطارات وحدة ما (إن كانت مفعّلة ولهذا الطرف) — وإلا null فيبقى SVG
  // القائد: إعداد خاص بكل قائد من TF.LEADER_FRAMES (غائب = SVG، كما في القسطنطينية مؤقتاً)
  TF.frameCfgFor = function (type, side, leaderId) {
    if (type === 'leader') {
      var L = TF.LEADER_FRAMES;
      if (!L || !L.enabled || !leaderId) return null;
      return L.leaders[leaderId] || null;
    }
    var cfg = TF.FRAMES && TF.FRAMES[type];
    if (!cfg || !cfg.enabled) return null;
    if (cfg.sides && cfg.sides.indexOf(side) < 0) return null;
    return cfg;
  };

  // إنشاء كائن عرض الوحدة وتسجيله في u.img + u.useFrames (يُستدعى من TF.createUnit)
  TF.createUnitSprite = function (scene, u, texKey) {
    var cfg = TF.frameCfgFor(u.type, u.side, u.leaderId);
    var key = u.isLeader ? 'frames-leader-' + u.leaderId : 'frames-' + u.type;
    var img;
    if (cfg && scene.textures.exists(key)) {
      img = scene.add.sprite(0, 0, key, cfg.animations.idle.start);
      u.useFrames = true; u.frameCfg = cfg;
      // المقياس من قياس الشكل في إطار الوقوف: ارتفاع الشكل ≈ 260 بكسل (TF.SOLDIER_H)،
      // والإزاحة تضع قدميه على خط الأرض ووسطه فوق موضع الوحدة (الخلية 512 مربعة).
      var fig = cfg.fig || { top: 0, bottom: 512, cx: 256 }; // احتياطي — الخلايا 512 مربعة (ت-2: كان 912)
      var scale = TF.SOLDIER_H / (fig.bottom - fig.top);
      var disp = cfg.frameWidth * scale;
      img.setDisplaySize(disp, disp);
      u.frameOx = -(fig.cx - cfg.frameWidth / 2) * scale;
      u.frameOy = -(fig.bottom - cfg.frameHeight / 2) * scale;
      img.x = u.frameOx; img.y = u.frameOy;
    } else {
      img = scene.add.image(0, -TF.SOLDIER_H / 2, texKey);
      u.useFrames = false;
      var w = u.type === 'horseman' || u.isLeader ? 230 : 150;
      img.setDisplaySize(w, TF.SOLDIER_H);
    }
    if (u.side === 'enemy') img.setFlipX(true);
    // شكل بديل تجميلي (200 دينار — بلا ميزة قتالية) — يعمل على Image و Sprite معاً
    if (u.side === 'us' && TF.State.get().activeSkins[u.type] === 'alt' && TF.SKINS[u.type]) {
      img.setTint(TF.SKINS[u.type].tint);
    }
    return img;
  };

  // تقدّم الإطار حسب الحالة — كل التوقيتات بـ delta time (u.animT للحركات الدورية،
  // u.attackPhase للهجوم 0..1 فيمر الإطار بالمراحل الثلاث كما في النسخة الإجرائية:
  // تهيئة بطيئة 0–45% / ضربة سريعة 45–75% / استرداد 75–100%).
  TF.animateUnitFrames = function (u) {
    var cfg = u.frameCfg, img = u.img;
    if (!cfg || !img) return;
    var anim = cfg.animations[u.state] || cfg.animations.idle;
    var count = anim.end - anim.start + 1, f;
    if (u.state === 'attack') {
      // إطار الضربة يتبع نهاية التهيئة windupEnd (إصلاح 0847، §5) لا لحظة
      // الإصابة hitAt: إطار التهيئة حتى windupEnd، إطار الضربة حتى windupEnd+0.30،
      // ثم إطار الاسترداد — لا تقسيماً متساوياً 1/3.
      var windupEnd = (typeof TF.attackWindupEnd === 'function') ? TF.attackWindupEnd(u.type, u.leaderId) : 0.45;
      f = anim.start + (u.attackPhase < windupEnd ? 0 : u.attackPhase < Math.min(0.95, windupEnd + 0.30) ? 1 : 2);
      if (f > anim.end) f = anim.end;
    } else {
      var dur = anim.duration || 1.8;
      var prog = (u.animT % dur) / dur;
      f = anim.start + Math.min(count - 1, Math.floor(prog * count));
    }
    img.setFrame(f);
    // القفز (المبارز): رفع عن الأرض بقوس مدته مدة السفر (م-1) — يبقى خارج الإطار (موضع لا رسم)
    // (إصلاح 04:06) الرفع يُطبَّق فقط أثناء السفر (moveTarget ما زال قائماً) —
    // فلا يبقى المبارز معلقاً في الهواء وهو واقف بعد الوصول ولو بقيت بقية زمنية من الرفع.
    var liftDur = u.leapLiftDur || 0.7;
    var lift = (u.leapLiftT > 0 && u.moveTarget) ? Math.sin((1 - u.leapLiftT / liftDur) * Math.PI) * 90 : 0;
    var baseX = u.frameOx || 0;
    var baseY = (u.frameOy !== undefined ? u.frameOy : -TF.SOLDIER_H / 2) - lift;
    // (إصلاح 0847، §4): الطبقة الإجرائية في وضع الإطارات — كانت setAngle(0)
    // وارتداد 0 وميلان 0 حرفياً لكل الوحدات، بينما فرع SVG يحملها كلها؛
    // نفس معادلات TF.animateUnit في battle/units.js، منسوبة إلى frameOx/frameOy.
    // بلا فن جديد وبلا تغيير سلوك — إزاحات بصرية فقط حول موضع الإطار.
    var dir = u.side === 'us' ? 1 : -1;
    img.x = baseX; img.y = baseY; img.setAngle(0);
    if (u.state === 'walk') {
      img.y = baseY + Math.abs(u.walkBob || 0) * 0.4;
      img.setAngle(Math.sin(u.animT * TF.WALK_FREQ) * 3);
    } else if (u.state === 'attack') {
      var hitAtF = (typeof TF.attackWindupEnd === 'function') ? TF.attackWindupEnd(u.type, u.leaderId) : 0.45;
      var strikeEndF = Math.min(0.95, hitAtF + 0.30);
      var phF = u.attackPhase || 0;
      if (phF < hitAtF) {
        var kF = hitAtF > 0 ? phF / hitAtF : 0;
        img.setAngle(-7 * kF);
        img.x = baseX - 10 * kF * dir;
        img.y = baseY - 2 * kF;
      } else if (phF < strikeEndF) {
        var k2F = (phF - hitAtF) / (strikeEndF - hitAtF);
        img.setAngle(6 * k2F);
        img.x = baseX + 22 * k2F * dir;
        img.y = baseY - 14 * Math.sin(k2F * Math.PI);
      } else {
        var k3F = (phF - strikeEndF) / (1 - strikeEndF);
        img.setAngle(6 * (1 - k3F));
        img.x = baseX + 22 * (1 - k3F) * dir;
        img.y = baseY - 4 * (1 - k3F);
      }
    } else if (u.state === 'mine') {
      img.setAngle(Math.sin(u.animT * TF.MINE_FREQ) * 8);
      img.y = baseY + Math.abs(Math.sin(u.animT * TF.MINE_FREQ)) * 4;
    } else {
      img.y = baseY + Math.sin(u.animT * TF.IDLE_FREQ) * 2;
      img.setAngle(Math.sin(u.animT * TF.IDLE_FREQ * 0.5) * 1.5);
    }
  };

  // موت بالإطارات: تشغيل إطارات الموت 2.60 ث (الدراسة: 2.33–4.00 ث) ثم تلاشٍ قصير —
  // بلا سقوط دوراني (الإطار نفسه يصوّر السقوط) وبلا دم. onDone يُدمّر الحاوية.
  TF.dieWithFrames = function (scene, u, onDone) {
    var anim = u.frameCfg.animations.die;
    var count = anim.end - anim.start + 1;
    var proxy = { p: 0 };
    scene.tweens.add({
      targets: proxy, p: 1, duration: anim.duration * 1000, ease: 'Linear',
      onUpdate: function () {
        if (u.img) u.img.setFrame(anim.start + Math.min(count - 1, Math.floor(proxy.p * count)));
      },
      onComplete: function () {
        scene.tweens.add({
          targets: u.container, alpha: 0, duration: 400,
          onComplete: function () { if (onDone) onDone(); }
        });
      }
    });
  };
})();
