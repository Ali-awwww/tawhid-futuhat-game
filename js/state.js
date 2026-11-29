// حفظ اللعبة — localStorage فقط، بلا حساب ولا اتصال
(function () {
  'use strict';
  var KEY = 'tf-save-v1';
  var DEFAULTS = {
    dinars: 100,               // دنانير البداية (تُمنح مرة واحدة عند أول فتح للعبة) — انظر §9
    completed: [],             // ids المناطق المفتوحة (الفوز بالمعارك الثلاث كلها)
    wins: {},                  // انتصارات كل أرض: id -> قناع بتات 0..7 (بت 0 = معركة 1، بت 1 = معركة 2، بت 2 = معركة 3) — إصلاح 0847 §3-أ: كان عدّاداً 0..3 فأكملت إعادة المعركة 1 الأرضَ كلها
    winsV2: false,             // هجرة قناع البتات تمّت (انظر load)
    stars: {},                 // م-3: أفضل نجوم نصر لكل أرض: id -> 1..3 (تُسجَّل عند النصر، وتبقى عند إعادة اللعب)
    upgrades: {},              // "unitId:line" -> level 0..3
    settings: { sound: true, volume: 1, channels: { sfx: 1, voice: 1, ambient: 1, nasheed: 1 }, nasheeds: false },
    // القنوات: مؤثرات/أصوات/أجواء/أناشيد — مستوى منفصل لكل قناة 0..1 (يُحفظ محلياً).
    // nasheeds: أناشيد المعارك (صوت بشري فقط، بلا آلات) — اختيارية ومغلقة افتراضياً.
    survivalBest: 0,           // أفضل موجة في الصمود
    tournamentWins: 0,           // بطولات فاز بها
    tournamentBest: 0,         // أفضل دور وصل إليه في البطولة (0-4)
    leadersKilled: {},         // الزعماء المقتولون (مكافأة القتل مرة واحدة لكل زعيم)
    skins: {},                  // أشكال بديلة مشتراة: unitId -> true (200 دينار للشكل)
    activeSkins: {}             // الشكل المفعّل لكل وحدة: unitId -> 'alt' | 'default'
  };
  var data = null;
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      data = raw ? JSON.parse(raw) : {};
    } catch (e) { data = {}; }
    for (var k in DEFAULTS) if (data[k] === undefined) data[k] = JSON.parse(JSON.stringify(DEFAULTS[k]));
    // (ح-1، 0643): حفظ فاسد قبل الإصلاح — JSON يحوّل NaN إلى null فيبقى الرصيد null
    // فتتعطل كل الأزرار المقيّدة بالرصيد (null >= price كاذبة دائماً)؛ الرصيد غير
    // المحدود يُعاد إلى دنانير البداية (100) بدل بقائه مكسوراً.
    if (typeof data.dinars !== 'number' || !isFinite(data.dinars)) data.dinars = DEFAULTS.dinars;
    // (إصلاح 0847 §3-أ): هجرة حفظ قديم — wins كان عدّاد فوز 0..3 بلا رقم معركة؛
    // العدّاد c يُترجم إلى «المعارك 1..c فائزة» (قناع (1<<c)-1) — أقل الخيارات
    // تدميراً: يحفظ التقدم الظاهر للاعب الشرعي. وتصحيح الهجرة نفسه (هل يُحفظ
    // تقدم اللاعبين الحاليين كما هو أم يُصحَّح؟) قرار علي #66 معلّق — إن اختار
    // التصحيح يُستبدل هذا السطر بترجمة أخرى في موضع واحد.
    if (!data.winsV2) {
      var w = data.wins || {};
      Object.keys(w).forEach(function (id) {
        var c = w[id] | 0;
        w[id] = c <= 0 ? 0 : c >= 3 ? 7 : (1 << c) - 1;
      });
      data.winsV2 = true;
      save();
    }
    // دمج إعدادات الصوت الفرعية (حفظ قديم بلا قنوات/أناشيد يأخذ الافتراضي دون فقدان ما فيه)
    if (!data.settings || typeof data.settings !== 'object') data.settings = {};
    if (typeof data.settings.sound !== 'boolean') data.settings.sound = true;
    if (typeof data.settings.volume !== 'number') data.settings.volume = 1;
    if (!data.settings.channels || typeof data.settings.channels !== 'object') data.settings.channels = {};
    ['sfx', 'voice', 'ambient', 'nasheed'].forEach(function (ch) {
      if (typeof data.settings.channels[ch] !== 'number') data.settings.channels[ch] = 1;
    });
    if (typeof data.settings.nasheeds !== 'boolean') data.settings.nasheeds = false;
    return data;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
  }
  window.TF = window.TF || {};
  window.TF.State = {
    get: function () { if (!data) load(); return data; },
    save: save,
    reset: function () { data = JSON.parse(JSON.stringify(DEFAULTS)); save(); },
    // قناع انتصارات الأرض (0..7): بت 0 = معركة 1، بت 1 = معركة 2، بت 2 = معركة 3
    _winsMask: function (id) { var w = this.get().wins || {}; return ((w[id] | 0) & 7); },
    isCompleted: function (id) { return this._winsMask(id) === 7; },
    // عدد المعارك الفائزة في الأرض (0..3) — للعرض فقط؛ لا يُستخدم كبوابة تقدم
    winsInRegion: function (id) { var m = this._winsMask(id); return (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1); },
    // هل فاز اللاعب بهذه المعركة بعينها (1..3)؟ — إصلاح 0847 §3-أ: بطاقة المنطقة
    // كانت تعرض خانات 2 و3 «✓ فزت بها» بعد إعادة المعركة 1 فقط
    hasWonBattle: function (id, n) {
      n = Math.max(1, Math.min(3, n | 0 || 1));
      return ((this._winsMask(id) >> (n - 1)) & 1) === 1;
    },
    // أول معركة غير فائزة في الأرض (1..3) — 0 إن فُتحت كلها
    nextBattleNo: function (id) {
      for (var n = 1; n <= 3; n++) if (!this.hasWonBattle(id, n)) return n;
      return 0;
    },
    // م-3: أفضل نجوم نصر في أرض (0 إن لم يُفز بها بعد)؛ والتسجيل يحتفظ بالأفضل فقط
    bestStars: function (id) { var st = this.get().stars || {}; return st[id] || 0; },
    recordStars: function (id, stars) {
      var s = this.get();
      s.stars = s.stars || {};
      if (stars > (s.stars[id] || 0)) { s.stars[id] = stars; save(); }
      return s.stars[id] || 0;
    },
    // تسجيل انتصار في معركة معينة من معارك الأرض (battleNo 1..3)؛ يعيد true فقط
    // إن فُتحت الأرض بهذا الانتصار لأول مرة — إعادة معركة بعد الفتح تعيد false
    // فلا تُدفع مكافأة الفرع مجدداً (ح-5: كانت تعيد true دائماً لأن wins يُقيَّد
    // بـ 3 فيبقى opened صحيحاً إلى الأبد). إصلاح 0847 §3-أ: كان addWin يزيد
    // عدّاداً بلا رقم معركة فأكملت إعادة المعركة 1 الأرضَ كلها.
    addWin: function (id, battleNo) {
      var s = this.get();
      // بلا رقم معركة (مستدعٍ قديم لم يُحدَّث بعد — كـ Battle.js قبل تمرير
      // battleNo): يُسجَّل الفوز في أول معركة غير فائزة — أي سلوك العدّاد
      // القديم نفسه — بدل افتراض المعركة 1 دائماً، فلا تراجع عن السلوك القديم.
      var n;
      if (battleNo === undefined || battleNo === null) { n = this.nextBattleNo(id); if (n === 0) n = 1; }
      else n = Math.max(1, Math.min(3, battleNo | 0 || 1));
      var wasCompleted = this.isCompleted(id);
      s.wins = s.wins || {};
      s.wins[id] = ((s.wins[id] | 0) & 7) | (1 << (n - 1));
      var opened = s.wins[id] === 7;
      if (opened && s.completed.indexOf(id) === -1) s.completed.push(id);
      save();
      return opened && !wasCompleted;
    },
    completeRegion: function (id) {
      var s = this.get();
      s.wins = s.wins || {};
      s.wins[id] = 7;
      if (s.completed.indexOf(id) === -1) s.completed.push(id);
      save();
    },
    // (ح-1، 0643): حارس NaN دفاعاً في العمق — أي مبلغ غير محدود (undefined/NaN)
    // يُرفض فيُبقي الرصيد سليماً ولا يصبح NaN أبداً؛ والرصيد نفسه يُصلَح إن كان
    // مكسوراً في الذاكرة (من حفظ فاسد قبل الإصلاح).
    addDinars: function (n) {
      var s = this.get();
      if (typeof s.dinars !== 'number' || !isFinite(s.dinars)) s.dinars = DEFAULTS.dinars;
      n = Number(n);
      if (!isFinite(n)) n = 0;
      s.dinars += n; save();
    },
    spendDinars: function (n) {
      var s = this.get();
      if (s.dinars < n) return false;
      s.dinars -= n; save(); return true;
    },
    upgradeLevel: function (unitId, line) {
      return this.get().upgrades[unitId + ':' + line] || 0;
    },
    // شكل بديل تجميلي (200 دينار) — بلا أي ميزة قتالية
    buySkin: function (unitId) {
      var s = this.get();
      if (s.skins[unitId]) return false;
      if (!this.spendDinars(200)) return false;
      s.skins[unitId] = true; s.activeSkins[unitId] = 'alt'; save(); return true;
    },
    setSkin: function (unitId, skin) {
      var s = this.get();
      if (skin === 'alt' && !s.skins[unitId]) return false;
      s.activeSkins[unitId] = skin; save(); return true;
    },
    // مستوى قناة صوت (sfx/voice/ambient/nasheed) — 0..1، الافتراضي 1
    channelVolume: function (ch) {
      var c = this.get().settings.channels || {};
      return typeof c[ch] === 'number' ? Math.max(0, Math.min(1, c[ch])) : 1;
    },
    setChannelVolume: function (ch, v) {
      var s = this.get();
      if (!s.settings.channels) s.settings.channels = {};
      s.settings.channels[ch] = Math.max(0, Math.min(1, v)); save();
    },
    // مفتاح أناشيد المعارك (مغلقة افتراضياً)
    setNasheeds: function (b) { var s = this.get(); s.settings.nasheeds = !!b; save(); },
    // الخط يُفتح بفتح أرضه (TF.LINE_UNLOCKS)؛ ومستويَا خطَّي الراية 2 و3 بأراضٍ لاحقة (TF.LINE_LEVEL_UNLOCKS)
    maxUpgradeLevel: function (unitId, line) {
      var key = unitId + ':' + line;
      var region = TF.LINE_UNLOCKS[key];
      if (region && !this.isCompleted(region)) return 0;
      var max = 3;
      var l2 = TF.LINE_LEVEL_UNLOCKS[key + ':2'];
      var l3 = TF.LINE_LEVEL_UNLOCKS[key + ':3'];
      if (l2 && !this.isCompleted(l2)) max = 1;
      else if (l3 && !this.isCompleted(l3)) max = 2;
      return max;
    },
    isLineUnlocked: function (unitId, line) { return this.maxUpgradeLevel(unitId, line) > 0; },
    // الترقيات تُشترى بالدنانير: المستوى 1 = 50، 2 = 150، 3 = 300
    upgradeCost: function (unitId, line) {
      var lvl = this.upgradeLevel(unitId, line);
      if (lvl >= this.maxUpgradeLevel(unitId, line)) return null;
      return [50, 150, 300][lvl];
    },
    buyUpgrade: function (unitId, line) {
      var s = this.get();
      var key = unitId + ':' + line;
      var lvl = s.upgrades[key] || 0;
      var cost = this.upgradeCost(unitId, line);
      if (cost === null || s.dinars < cost) return false;
      s.dinars -= cost; s.upgrades[key] = lvl + 1; save(); return true;
    }
  };
  // غلاف آمن للصوت: لا يكسر اللعبة إن غاب js/audio.js
  window.TF.sfx = function (name) {
    try { if (window.TF_AUDIO && !TF.State.get().settings.sound) return; } catch (e) {}
    try { if (window.TF_AUDIO) window.TF_AUDIO.play(name); } catch (e) {}
  };
  window.TF.voice = function (name, opts) {
    try { if (window.TF_AUDIO) window.TF_AUDIO.voice(name, opts); } catch (e) {}
  }; // (ت-1، دورة 0643) تمرير opts ({ defer: true } لصيحة اكتمال التدريب) إلى المحرك
  window.TF.ambient = function (name) {
    try { if (window.TF_AUDIO) window.TF_AUDIO.ambient(name); } catch (e) {}
  };
  // طبقة أجواء ثانية خافتة فوق الرئيسية (إصلاح ح-2: 'battle-distant' فوق جو المنطقة)
  window.TF.ambientLayer = function (name) {
    try { if (window.TF_AUDIO) window.TF_AUDIO.ambientLayer(name); } catch (e) {}
  };
  window.TF.stopAmbientLayer = function () {
    try { if (window.TF_AUDIO) window.TF_AUDIO.stopAmbientLayer(); } catch (e) {}
  };
  window.TF.stopAmbient = function () {
    try { if (window.TF_AUDIO) window.TF_AUDIO.stopAmbient(); } catch (e) {}
  };
  window.TF.applySoundSettings = function () {
    try {
      if (!window.TF_AUDIO) return;
      var s = TF.State.get().settings;
      TF_AUDIO.setMuted(!s.sound);
      TF_AUDIO.setVolume(typeof s.volume === 'number' ? s.volume : 1);
      // مستويات القنوات — تُدفع لمحرك الصوت إن وفّرها (مهندس الصوت يضيف setChannelVolume في audio.js)؛
      // وإن غابت تُحفظ القيم محلياً في الحفظ وتُدفع تلقائياً فور توفر الدالة — بلا كسر وبلا بديل محلي.
      if (typeof TF_AUDIO.setChannelVolume === 'function') {
        var chs = s.channels || {};
        ['sfx', 'voice', 'ambient', 'nasheed'].forEach(function (ch) {
          try { TF_AUDIO.setChannelVolume(ch, typeof chs[ch] === 'number' ? chs[ch] : 1); } catch (e) {}
        });
      }
      // مفتاح الأناشيد — يُدفع للمحرك إن وفّره (مغلقة افتراضياً)
      if (typeof TF_AUDIO.setNasheedsEnabled === 'function') { try { TF_AUDIO.setNasheedsEnabled(!!s.nasheeds); } catch (e) {} }
      else if (typeof TF_AUDIO.setNasheedEnabled === 'function') { try { TF_AUDIO.setNasheedEnabled(!!s.nasheeds); } catch (e) {} }
    } catch (e) {}
  };
  // أناشيد المعارك (صوت بشري فقط، بلا آلات — اختيارية ومغلقة افتراضياً):
  // تُشغَّل فقط إن فعّلها اللاعب من الإعدادات. أسماء الدوال تُكتشف من واجهة TF_AUDIO
  // (مهندس الصوت يضيفها مع ملفات الأناشيد في audio.js) — وإن غابت لا يحدث شيء إطلاقاً.
  window.TF.startNasheeds = function () {
    try {
      if (!TF.State.get().settings.nasheeds) return false;
      if (!window.TF_AUDIO) return false;
      var fns = ['startNasheeds', 'startNasheed', 'playNasheeds', 'playNasheed'];
      for (var i = 0; i < fns.length; i++) {
        if (typeof TF_AUDIO[fns[i]] === 'function') { try { TF_AUDIO[fns[i]](); return true; } catch (e) { return false; } }
      }
    } catch (e) {}
    return false;
  };
  window.TF.stopNasheeds = function () {
    try {
      if (!window.TF_AUDIO) return false;
      var fns = ['stopNasheeds', 'stopNasheed'];
      for (var i = 0; i < fns.length; i++) {
        if (typeof TF_AUDIO[fns[i]] === 'function') { try { TF_AUDIO[fns[i]](); return true; } catch (e) { return false; } }
      }
    } catch (e) {}
    return false;
  };
  // التحويل: الذهب المتبقي في نهاية المعركة يتحول إلى دنانير (100 ذهب = 2 دينار)
  // الدنانير لا تتحول إلى ذهب أبداً
  window.TF.goldToDinars = function (goldLeft) { return Math.floor(Math.max(0, goldLeft) * 2 / 100); }; // 100 ذهب = 2 دينار (350 ← 7)
  window.__TF_LOG = [];
  window.TF.log = function (msg) {
    window.__TF_LOG.push(new Date().toISOString() + ' ' + msg);
    if (window.__TF_LOG.length > 500) window.__TF_LOG.shift();
    try { console.log('[TF] ' + msg); } catch (e) {}
  };
})();
