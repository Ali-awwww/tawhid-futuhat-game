/**
 * نظام الصوت — لعبة «توحيد وفتوحات»
 * ============================================================
 * بلا موسيقى إطلاقاً: مؤثرات صوتية + صيحات (TTS عربي) +
 * أصوات أجواء محيطية فقط. لا يوجد أي ملف موسيقي ولا نغمة.
 *
 * الواجهة العامة: window.TF_AUDIO
 *   play(name)        — مؤثر صوتي لمرة واحدة (assets/sound/sfx/*.wav)
 *   voice(name)       — صيحة / عبارة (assets/sound/voices/*.mp3)
 *   ambient(name)     — صوت أجواء متكرر (assets/sound/ambient/*.mp3)
 *   stopAmbient()     — إيقاف صوت الأجواء الحالي (وطبقته الثانية معه)
 *   ambientLayer(name) — طبقة أجواء ثانية خافتة فوق الرئيسية (مثلاً
 *       'battle-distant' فوق جو المنطقة في المعركة)؛ تُوقف تلقائياً عند
 *       تبديل/إيقاف الأجواء الرئيسية
 *   stopAmbientLayer() — إيقاف طبقة الأجواء الثانية وحدها
 *   currentAmbient() / currentAmbientLayer() — قراءة ما يعمل الآن
 *   setMuted(b)       — كتم كل الأصوات (true) أو إلغاء الكتم (false)
 *   setVolume(v)      — مستوى الصوت العام 0..1
 *   isMuted() / getVolume() — قراءة الحالة الحالية
 *   unlock()          — فتح الصوت يدوياً (يُستدعى تلقائياً عند أول نقرة)
 *   --- القنوات والأناشيد (2026-11-29) ---
 *   setChannelVolume(ch, v) — مستوى قناة منفصلة 0..1؛ ch من:
 *       'sfx' (المؤثرات)، 'voices' (الصيحات)، 'ambient' (الأجواء)،
 *       'nasheeds' (الأناشيد). يُطبَّق فوراً على ما يعمل الآن ويُحفَظ.
 *   getChannelVolume(ch) / getChannels() — قراءة مستويات القنوات
 *   setNasheedsEnabled(b) — تفعيل/إغلاق الأناشيد (مغلقة افتراضياً).
 *       التفعيل وحده لا يشغّلها — التشغيل يكون في المعركة فقط.
 *   isNasheedsEnabled() / listNasheeds() / currentNasheed()
 *   startNasheeds()   — بدء قائمة الأناشيد (المعركة فقط، إن كانت مفعّلة).
 *       تتنقل تلقائياً بين الأناشيد حتى إيقافها.
 *   stopNasheeds()    — إيقاف الأناشيد (الخروج من المعركة / كتمها).
 *   applySettings(s)  — تطبيق إعدادات اللعبة كاملة:
 *       { sound, volume, volSfx, volVoices, volAmbient, volNasheeds, nasheeds }
 *
 * الأناشيد: صوت بشري فقط، بلا أي آلات موسيقية. مغلقة افتراضياً،
 * تعمل أثناء المعارك فقط لمن فعّلها، وتتوقف عند الخروج من المعركة
 * أو عند الكتم. تُحفَظ كل التفضيلات في localStorage (tf_audio).
 *
 * الاسم يُقبل مع الامتداد أو بدونه: play('sword-hit') أو play('sword-hit.wav').
 *
 * سياسة تشغيل الصوت في المتصفح:
 *   لا يُشغَّل أي صوت قبل أول تفاعل من المستخدم (نقرة/لمسة/مفتاح).
 *   أي استدعاء قبل ذلك يُحفَظ بهدوء: المؤثرات تُتجاهل بلا خطأ،
 *   وطلب الأجواء يُحفَظ ويبدأ فور أول تفاعل.
 *
 * تحمّل الأخطاء:
 *   غياب ملف أو فشل تحميله لا يكسر اللعبة أبداً — يُسجَّل تحذير
 *   في console فقط، وكل الدوال لا ترمي استثناءات أبداً.
 */
(function () {
  'use strict';

  // المسار الأساسي للأصوات؛ يمكن تجاوزه قبل تحميل الملف بـ:
  //   window.TF_AUDIO_BASE = 'assets/sound/'
  var BASE = (typeof window !== 'undefined' && typeof window.TF_AUDIO_BASE === 'string')
    ? window.TF_AUDIO_BASE
    : 'assets/sound/';
  if (BASE && BASE.charAt(BASE.length - 1) !== '/') BASE += '/';

  var SFX_DIR = BASE + 'sfx/';
  var VOICES_DIR = BASE + 'voices/';
  var AMBIENT_DIR = BASE + 'ambient/';
  var NASHEEDS_DIR = BASE + 'nasheeds/';

  // قائمة الأناشيد (بالترتيب الذي تُشغَّل به وتُدوَّر):
  // 3 أناشيد مولّدة بصوت TTS (كلمات حماسية أصلية، بلا آلات) + نشيد بشري
  // واحد بترخيص حر (الحمد لله — جواد سيد، CC BY 3.0، انظر nasheeds-index.md).
  var NASHEED_LIST = ['nasheed-thabat', 'nasheed-nafir', 'nasheed-nasr', 'alhamdulilah'];
  // مدد الأناشيد (ثوانٍ — مقاسة بـ ffprobe) للتدوير الموزون بالمدة: كل نشيد
  // يشغل ~ربع زمن الاستماع الإجمالي بدل أن يبتلع «الحمد لله» (189.6 ث) 74%
  // من الدورة (إصلاح م-3). الوزن = 1 / المدة.
  var NASHEED_DURATIONS = { 'nasheed-thabat': 18.1, 'nasheed-nafir': 22.9, 'nasheed-nasr': 26.9, 'alhamdulilah': 189.6 };
  // مستوى الأناشيد 0.7 من مستوى المؤثرات (خلفية حماسية لا تطغى على المعركة).
  var NASHEED_LEVEL = 0.7;

  // مستوى الأجواء 0.5 من مستوى المؤثرات (طبقة خلفية لا تطغى).
  var AMBIENT_LEVEL = 0.5;
  // تلاشٍ متقاطع 1 ث عند تبديل الأجواء.
  var FADE_MS = 1000;

  var muted = false;
  var volume = 1;
  var unlocked = false;
  var pendingAmbient = null; // اسم أجواء طُلب قبل فتح الصوت
  var pendingAmbientLayer = null; // طبقة أجواء ثانية طُلبت قبل فتح الصوت (إصلاح م-3، دورة 0452)
  var ambientAudio = null;   // عنصر <audio> الحالي للأجواء
  var ambientName = null;
  // عناصر أجواء قيد التلاشي للإيقاف (إصلاح م-2، دورة 0452): كل عنصر يحمل
  // مؤقّت تلاشيه الخاص على نفسه (_tfFadeTimer)، فلا يلغي تبديلٌ جديد تلاشي
  // سابقه قبل إيقافه — كان مؤقّت واحد مشترك (fadeTimer) يترك حلقة «شبحية».
  var fadingAmbient = [];
  // خنق مؤثرات القتال المتكررة (إصلاح م-4، دورة 0452؛ م-2، دورة 0541):
  // حدّ أدنى بين نسختين من الاسم نفسه + حدّ أقصى 3 نسخ متزامنة منه، على نمط
  // banner-flutter المعتمد أصلاً. shield-block بحدّ أطول (500ms) كجزء صوتي
  // من م-5 — أما تهدئة تبديل جدار الدرع الكودية ففي units.js (خارج نطاق الصوت).
  // horse-charge بحدّ 500ms (مدته 1.60 ث — أطول مؤثر قتالي، وشحنة 5 فرسان
  // متزامنة كانت تكدّس 5 طبقات حوافر بلا حدّ)؛ gold-coin بحدّ 100ms (إيداعات
  // عمال متزامنة كانت تتداخل رناتها بلا خنق)؛ button-click بحدّ 100ms
  // (م-2، دورة 0643 — مدته 0.08 ث فقط، وكل نقرة على أي زر TF.ui.btn تشغّله،
  // فالنقر السريع كان يكدّس نسخاً متداخلة بلا أي سقف).
  var SFX_THROTTLE_MS = { 'sword-hit': 100, 'sword-clash': 100, 'arrow-shot': 100, 'arrow-hit': 100, 'unit-die': 100, 'pickaxe': 100, 'spear-throw': 100, 'shield-block': 500, 'horse-charge': 500, 'gold-coin': 100, 'button-click': 100 };
  var SFX_MAX_CONCURRENT = 3;
  var sfxLastPlay = {};    // name -> Date.now() لآخر تشغيل ناجح
  var sfxActiveCount = {}; // name -> عدد النسخ العاملة الآن
  // طبقة أجواء ثانية اختيارية (إصلاح ح-2): طبقة معركة بعيدة خافتة فوق جو
  // المنطقة، بمستوى 0.25. تُمسح عند أي تبديل للأجواء الرئيسية أو إيقافها.
  var ambientLayerAudio = null;
  var ambientLayerName = null;
  // منع تكرار الصيحة نفسها (إصلاح ت-4): آخر صيحة ووقتها.
  var lastVoiceName = null;
  var lastVoiceAt = 0;
  var VOICE_DEDUP_MS = 500;
  var voiceTimer = null;   // مؤقت الصيحة المؤجلة (ت-1، دورة 0643)
  var voiceQueued = null;  // اسم الصيحة المؤجلة الوحيدة (أو null)
  var VOICE_MIN_GAP_MS = 200; // حدّ تزامن الصيحات المختلفة (ت-7، دورة 0541)
  // حدّ تزامن بين الصيحات المختلفة (إصلاح ت-7، دورة 0541): صيحة جديدة واحدة
  // كل 200ms كحدّ أدنى — فلا تتداخل صيحتان مختلفتان (أمر + قفزة مثلاً) فوق
  // بعضهما في الإطار نفسه. لا طبقة صيحات مقصودة في الكود (اكتمال التدريب
  // يطبق تنبيهاً sfx + صيحة واحدة فقط)، فالحدّ لا يكسر أي مسار حي.
  // طابور صيحة مؤجلة واحدة (ت-1، دورة 0643): صيحة اكتمال التدريب معلومة
  // (تميّز نوع الوحدة المكتملة) فلا تُبتلع بفجوة الـ 200ms — تُؤجَّل حتى
  // انقضاء الفجوة بدل رفضها. صيحة واحدة مؤجلة كحدّ أقصى، والأحدث تحلّ
  // محلّ المعلّقة؛ والصيحات العادية المرفوضة بالفجوة تُرفض كما قبل (ت-7)
  // بلا طابور — فلا يتغيّر سلوك 0541 المثبت بالاختبار.

  // مستويات القنوات المنفصلة 0..1 (1 = كامل). الأناشيد مغلقة افتراضياً.
  var channels = { sfx: 1, voices: 1, ambient: 1, nasheeds: 1 };
  var nasheedsEnabled = false;
  var nasheedAudio = null;   // عنصر <audio> الحالي للنشيد
  var nasheedName = null;
  var nasheedIndex = -1;     // آخر نشيد شُغّل (للتدوير بين القائمة)
  var nasheedActive = false; // هل يُفترض أن تعمل الأناشيد الآن (داخل معركة)؟
  var pendingNasheed = false; // طُلب بدء الأناشيد قبل فتح الصوت

  // استرجاع التفضيل المحفوظ (كتم/مستوى/قنوات/أناشيد) إن وُجد — بلا كسر إن تعذّر.
  // متوافق مع التفضيلات القديمة { muted, volume } (بلا قنوات).
  try {
    var saved = window.localStorage && window.localStorage.getItem('tf_audio');
    if (saved) {
      var pref = JSON.parse(saved);
      if (typeof pref.muted === 'boolean') muted = pref.muted;
      if (typeof pref.volume === 'number' && pref.volume >= 0 && pref.volume <= 1) volume = pref.volume;
      if (pref.channels && typeof pref.channels === 'object') {
        ['sfx', 'voices', 'ambient', 'nasheeds'].forEach(function (ch) {
          var v = pref.channels[ch];
          if (typeof v === 'number' && v >= 0 && v <= 1) channels[ch] = v;
        });
      }
      if (typeof pref.nasheedsEnabled === 'boolean') nasheedsEnabled = pref.nasheedsEnabled;
    }
  } catch (e) { /* التخزين غير متاح — تجاهل */ }

  function savePref() {
    try {
      if (window.localStorage) {
        window.localStorage.setItem('tf_audio', JSON.stringify({
          muted: muted, volume: volume,
          channels: { sfx: channels.sfx, voices: channels.voices, ambient: channels.ambient, nasheeds: channels.nasheeds },
          nasheedsEnabled: nasheedsEnabled
        }));
      }
    } catch (e) { /* تجاهل */ }
  }

  function hasAudio() {
    return typeof window !== 'undefined' && typeof window.Audio === 'function';
  }

  function stripExt(name) {
    return String(name || '').replace(/\.(wav|mp3|ogg)$/i, '');
  }

  function clamp01(v) {
    v = Number(v);
    if (isNaN(v)) return 1;
    return Math.max(0, Math.min(1, v));
  }

  /** إنشاء عنصر صوت جاهز للتشغيل؛ يعيد null إن تعذّر. */
  function makeAudio(src, loop) {
    if (!hasAudio()) return null;
    try {
      var a = new window.Audio();
      a.preload = 'auto';
      a.loop = !!loop;
      a.src = src;
      // غياب الملف أو فساده: تحذير فقط، بلا كسر.
      a.addEventListener('error', function () {
        try { console.warn('[TF_AUDIO] ملف صوت غير متاح أو تالف: ' + src); } catch (e) {}
      });
      return a;
    } catch (e) {
      return null;
    }
  }

  /** تشغيل عنصر صوت مع احترام الكتم والمستوى؛ لا يرمي أبداً.
   *  onRejected (اختياري): تُستدعى إن رُفض وعد play() — إصلاح ت-6 (دورة 0541):
   *  رفض الوعد لا يطلق حدثي ended/error، فبلا هذا كان عدّاد نسخ play()
   *  يتسرب إلى الأبد لذلك الاسم. */
  function startAudio(a, level, onRejected) {
    if (!a) return false;
    try {
      a.volume = muted ? 0 : clamp01(volume * level);
      a.muted = muted;
      var p = a.play();
      // play() يعيد Promise في المتصفحات الحديثة؛ رفضه (مثلاً
      // NotAllowedError قبل أول تفاعل) يُبتلع بهدوء.
      if (p && typeof p.catch === 'function') {
        p.catch(function () { /* الصوت ممنوع قبل التفاعل — تجاهل */
          if (typeof onRejected === 'function') { try { onRejected(); } catch (e2) {} }
        });
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  /** توحيد أسماء القنوات: واجهة اللعبة تستخدم 'voice'/'nasheed' (مفرد)
   *  بينما المحرك يستخدم 'voices'/'nasheeds' (جمع) — يُقبل الاسمان. */
  function normChannel(ch) {
    if (ch === 'voice') return 'voices';
    if (ch === 'nasheed') return 'nasheeds';
    return ch;
  }

  /** المستوى الفعلي للأجواء: العام × نصف الطبقة × قناة الأجواء. */
  function ambientLevel() { return clamp01(volume * AMBIENT_LEVEL * channels.ambient); }

  /** المستوى الفعلي للنشيد: العام × مستوى الأناشيد × قناة الأناشيد. */
  function nasheedLevel() { return clamp01(volume * NASHEED_LEVEL * channels.nasheeds); }

  /** تطبيق الكتم/المستوى على ما يعمل الآن (أجواء + طبقتها + نشيد) — بلا إعادة تشغيل. */
  function applyToAmbient() {
    if (ambientAudio) {
      try {
        ambientAudio.volume = muted ? 0 : ambientLevel();
        ambientAudio.muted = muted;
      } catch (e) {}
    }
    if (ambientLayerAudio) {
      try {
        ambientLayerAudio.volume = muted ? 0 : ambientLayerLevel();
        ambientLayerAudio.muted = muted;
      } catch (e) {}
    }
    if (nasheedAudio) {
      try {
        nasheedAudio.volume = muted ? 0 : nasheedLevel();
        nasheedAudio.muted = muted;
      } catch (e) {}
    }
  }

  /** المستوى الفعلي لطبقة الأجواء الثانية: العام × 0.25 × قناة الأجواء. */
  function ambientLayerLevel() { return clamp01(volume * 0.25 * channels.ambient); }

  /** إيقاف طبقة الأجواء الثانية فوراً (داخلي — يُستدعى عند تبديل/إيقاف الأجواء). */
  function stopAmbientLayerElement() {
    if (!ambientLayerAudio) return;
    try { ambientLayerAudio.pause(); } catch (e) {}
    ambientLayerAudio = null;
    ambientLayerName = null;
  }

  /** اختيار النشيد التالي بتدوير موزون بالمدة (إصلاح م-3): احتمال اختيار كل
   *  نشيد يتناسب عكسياً مع مدته، فيشغل كل نشيد ~ربع زمن الاستماع الإجمالي
   *  بدل أن يهيمن «الحمد لله» (3:09) على الدورة. */
  function pickNextNasheed() {
    var total = 0;
    var weights = NASHEED_LIST.map(function (name) {
      var w = 1 / (NASHEED_DURATIONS[name] || 30);
      total += w;
      return w;
    });
    var r = Math.random() * total;
    for (var i = 0; i < NASHEED_LIST.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function clearFadeTimerFor(el) {
    if (el && el._tfFadeTimer) {
      try { clearInterval(el._tfFadeTimer); } catch (e) {}
      el._tfFadeTimer = null;
    }
  }

  function trackFading(el) { if (fadingAmbient.indexOf(el) === -1) fadingAmbient.push(el); }
  function untrackFading(el) { var i = fadingAmbient.indexOf(el); if (i !== -1) fadingAmbient.splice(i, 1); }

  /** إيقاف كل عناصر الأجواء قيد التلاشي فوراً (يُستدعى عند stopAmbient). */
  function stopAllFadingAmbient() {
    var list = fadingAmbient.slice();
    fadingAmbient.length = 0;
    list.forEach(function (el) {
      clearFadeTimerFor(el);
      try { el.pause(); } catch (e) {}
    });
  }

  /** إيقاف عنصر أجواء قديم مع تلاشٍ سريع (أو فوراً إن طُلب).
   *  كل عنصر يتلاشى بمؤقّته الخاص ويُوقف حتماً عند اكتماله أو إلغائه. */
  function fadeOutAndStop(old, immediate) {
    if (!old) return;
    clearFadeTimerFor(old);
    untrackFading(old);
    if (immediate) {
      try { old.pause(); } catch (e) {}
      return;
    }
    try {
      var steps = 10;
      var stepMs = Math.max(20, Math.round(FADE_MS / steps));
      var startVol = muted ? 0 : ambientLevel();
      var i = 0;
      trackFading(old);
      old._tfFadeTimer = setInterval(function () {
        i += 1;
        try {
          old.volume = Math.max(0, startVol * (1 - i / steps));
          if (i >= steps) {
            clearFadeTimerFor(old);
            untrackFading(old);
            old.pause();
          }
        } catch (e) {
          clearFadeTimerFor(old);
          untrackFading(old);
          try { old.pause(); } catch (e2) {}
        }
      }, stepMs);
    } catch (e) {
      untrackFading(old);
      try { old.pause(); } catch (e2) {}
    }
  }

  /** فتح الصوت: يُستدعى تلقائياً عند أول تفاعل مستخدم. */
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    // إن طُلبت أجواء قبل الفتح، ابدأها الآن.
    if (pendingAmbient) {
      var name = pendingAmbient;
      pendingAmbient = null;
      api.ambient(name);
    }
    // وإن طُلب بدء الأناشيد قبل الفتح، ابدأها الآن.
    if (pendingNasheed) {
      pendingNasheed = false;
      api.startNasheeds();
    }
    // وإن طُلبت طبقة أجواء ثانية قبل الفتح، ابدأها الآن (إصلاح م-3).
    if (pendingAmbientLayer) {
      var layer = pendingAmbientLayer;
      pendingAmbientLayer = null;
      api.ambientLayer(layer);
    }
  }

  // أول تفاعل (نقرة/لمسة/مفتاح) يفتح الصوت مرة واحدة.
  try {
    if (typeof window !== 'undefined' && window.addEventListener) {
      var onGesture = function () { unlock(); };
      window.addEventListener('pointerdown', onGesture, { once: true, passive: true });
      window.addEventListener('touchstart', onGesture, { once: true, passive: true });
      window.addEventListener('keydown', onGesture, { once: true });
      window.addEventListener('mousedown', onGesture, { once: true });
    }
  } catch (e) { /* بيئة بلا أحداث — تجاهل */ }

  // ---- الأناشيد (صوت بشري فقط، بلا آلات) ----

  /** إيقاف عنصر النشيد الحالي فوراً (بلا حذف حالة القائمة). */
  function stopNasheedElement() {
    if (!nasheedAudio) return;
    try { nasheedAudio.pause(); } catch (e) {}
    try { nasheedAudio.onended = null; } catch (e) {}
    nasheedAudio = null;
    nasheedName = null;
  }

  /** تشغيل نشيد واحد من القائمة بالفهرس؛ عند انتهائه ينتقل للتالي تلقائياً. */
  function playNasheedTrack(index) {
    if (NASHEED_LIST.length === 0) return false;
    index = ((index % NASHEED_LIST.length) + NASHEED_LIST.length) % NASHEED_LIST.length;
    var name = NASHEED_LIST[index];
    var a = makeAudio(NASHEEDS_DIR + name + '.mp3', false);
    if (!a) return false;
    stopNasheedElement();
    nasheedAudio = a;
    nasheedName = name;
    nasheedIndex = index;
    var self = a;
    try {
      a.addEventListener('ended', function () {
        // انتهى النشيد: التالي في القائمة ما دامت الأناشيد مفعّلة وداخل معركة.
        if (!nasheedActive || !nasheedsEnabled) return;
        if (self !== nasheedAudio) return; // عنصر قديم — تجاهل
        // إصلاح ت-4: انتهى النشيد أثناء الكتم — قدّم الفهرس للتالي بلا
        // تشغيل، فيستأنف إلغاء الكتم من النشيد التالي بدل إعادة هذا النشيد.
        if (muted) { nasheedIndex = pickNextNasheed(); return; }
        playNasheedTrack(pickNextNasheed()); // تدوير موزون بالمدة (إصلاح م-3)
      });
    } catch (e) {}
    try {
      a.addEventListener('error', function () {
        // ملف تالف أو غائب: تخطَّه للتالي بلا كسر.
        if (self !== nasheedAudio) return;
        try { console.warn('[TF_AUDIO] نشيد غير متاح أو تالف: ' + name); } catch (e2) {}
        if (nasheedActive && nasheedsEnabled && !muted) playNasheedTrack(pickNextNasheed());
      });
    } catch (e) {}
    var started = startAudio(a, NASHEED_LEVEL * channels.nasheeds);
    if (!started) {
      nasheedAudio = null;
      nasheedName = null;
      return false;
    }
    return true;
  }

  /** تشغيل صيحة فعلاً (داخلي): ينشئ العنصر ويشغّله، ويحدّث طابع آخر صيحة
   *  بعد نجاح التشغيل فقط (ت-5، دورة 0643 — كان الطابع يُحدَّث قبل
   *  makeAudio فيحجب فشلُ إنشاء العنصر الصيحةَ التالية 200ms رغم أن شيئاً
   *  لم يُعزف). يعيد true إن بدأ التشغيل. */
  function playVoiceNow(clean) {
    var a = makeAudio(VOICES_DIR + clean + '.mp3', false);
    if (!a) return false;
    var ok = startAudio(a, channels.voices);
    if (ok) { lastVoiceName = clean; lastVoiceAt = Date.now(); }
    return ok;
  }

  /** هل الصوت مفعّل في إعدادات اللعبة (حارس settings.sound)؟ */
  function soundSettingOn() {
    try {
      if (typeof window !== 'undefined' && window.TF && window.TF.State && typeof window.TF.State.get === 'function') {
        var st = window.TF.State.get();
        if (st && st.settings && st.settings.sound === false) return false;
      }
    } catch (e2) {}
    return true;
  }

  // ---- الواجهة العامة ----

  var api = {
    /**
     * مؤثر صوتي لمرة واحدة. مثال: TF_AUDIO.play('sword-hit')
     * قبل أول تفاعل مستخدم يُتجاهل بهدوء (سياسة المتصفح).
     */
    play: function (name) {
      try {
        if (!name) return false;
        if (!unlocked) return false; // لا صوت قبل أول نقرة
        var clean = stripExt(name);
        // خنق مؤثرات القتال المتكررة (إصلاح م-4): حدّ أدنى بين نسختين من
        // الاسم نفسه + حدّ أقصى 3 نسخ متزامنة؛ الزيادة تُتجاهل بهدوء.
        var throttleMs = SFX_THROTTLE_MS[clean];
        if (throttleMs !== undefined) {
          var now = Date.now();
          if (sfxLastPlay[clean] !== undefined && (now - sfxLastPlay[clean]) < throttleMs) return false;
          if ((sfxActiveCount[clean] || 0) >= SFX_MAX_CONCURRENT) return false;
        }
        var a = makeAudio(SFX_DIR + clean + '.wav', false);
        if (!a) return false;
        var release = null; // تحرير عدّاد النسخ — يُمرَّر أيضاً لـ startAudio
        if (throttleMs !== undefined) { // (ت-6، دورة 0541) فيحرَّر العدّاد عند رفض وعد play()
          sfxLastPlay[clean] = Date.now();
          sfxActiveCount[clean] = (sfxActiveCount[clean] || 0) + 1;
          var released = false;
          release = function () {
            if (released) return;
            released = true;
            sfxActiveCount[clean] = Math.max(0, (sfxActiveCount[clean] || 0) - 1);
          };
          try {
            a.addEventListener('ended', release);
            a.addEventListener('error', release);
          } catch (e) {}
        }
        var ok = startAudio(a, channels.sfx, release);
        if (!ok && release) release();
        return ok;
      } catch (e) {
        return false;
      }
    },

    /**
     * صيحة / عبارة (TTS عربي). مثال: TF_AUDIO.voice('allahu-akbar')
     * قبل أول تفاعل مستخدم تُتجاهل بهدوء.
     * منع تكرار (إصلاح ت-4): استدعاء الصيحة نفسها خلال 0.5 ث من تشغيلها
     * يُتجاهل حتى لا تتداخل نسخها (مثلاً مبارزان + أمر هجوم في اللحظة نفسها).
     * حدّ تزامن (إصلاح ت-7، دورة 0541): صيحة جديدة واحدة كل 200ms من أي
     * صيحة سابقة — فلا يتداخل كلام عربي فوق كلام في لحظات الازدحام.
     * استثناء التأجيل (ت-1، دورة 0643): voice(name, { defer: true }) —
     * صيحة اكتمال تدريب تُؤجَّل حتى انقضاء الفجوة بدل أن تُبتلع؛ عند
     * إطلاقها المؤجل تُعاد قراءة إعداد الصوت وتُعاد فحص الفجوة لحظة
     * الإطلاق (ت-1، دورة 0725 — فإن دخلت صيحة أخرى أثناء الانتظار
     * أُعيدت جدولة المؤجلة للباقي)، ويُتجاوز منع التكرار وحده
     * (هي معلومة لا تُفقد، والفاصل 200ms محفوظ فيُسمع تكرار
     * لا تداخل كلامين مختلفين). تعيد false ما دامت لم تُعزف بعد.
     */
    voice: function (name, opts) {
      try {
        if (!name) return false;
        if (!unlocked) return false;
        // حارس settings.sound (إصلاح ت-5): طبقة ثانية مع كتم المحرك.
        // TF.voice في state.js بلا فحص، فالفحص هنا في المحرك يغطي كل
        // مسارات الصيحات (بما فيها الاستدعاء المباشر لـ TF_AUDIO.voice).
        if (!soundSettingOn()) return false;
        var clean = stripExt(name);
        var now = Date.now();
        if ((now - lastVoiceAt) < VOICE_MIN_GAP_MS) {
          // (ت-1، دورة 0643) صيحة مؤجلة فقط إن طُلب التأجيل صراحةً؛
          // والصيحة العادية المرفوضة بالفجوة تُرفض كما قبل بلا طابور.
          if (opts && opts.defer) {
            if (voiceTimer) { try { clearTimeout(voiceTimer); } catch (e) {} voiceTimer = null; }
            voiceQueued = clean;
            // هامش 5ms فوق الباقي — فلا يطلق المؤقت قبل انقضاء الفجوة بمللي ثانية.
            var delay = VOICE_MIN_GAP_MS - (now - lastVoiceAt) + 5;
            // (ت-1، دورة 0725) إعادة فحص الفجوة لحظة الإطلاق: قد تدخل صيحة
            // لاعب بين جدولة المؤقت وإطلاقه فتحدّث lastVoiceAt، فيطلق المؤقت
            // بعد 4ms فقط من بدء صيحة أخرى فتتداخلان — وهو ما منعته ت-7.
            // إن لم تنقضِ الفجوة بعدُ يُعاد جدولة المؤجلة للباقي (+5ms) بدل
            // التشغيل الفوري؛ ومنع التكرار 500ms ما زال متجاوَزاً قصداً هنا
            // (ت-2 في نقد 0725 — يحتاج حكماً بشرياً قبل أي تغيير فيه).
            voiceTimer = setTimeout(function fireDeferred() {
              voiceTimer = null;
              var n = voiceQueued; voiceQueued = null;
              if (!n || !soundSettingOn()) return;
              var gapLeft = VOICE_MIN_GAP_MS - (Date.now() - lastVoiceAt);
              if (gapLeft > 0) {
                voiceQueued = n;
                voiceTimer = setTimeout(fireDeferred, gapLeft + 5);
                return;
              }
              playVoiceNow(n);
            }, Math.max(0, delay));
          }
          return false;
        }
        if (clean === lastVoiceName && (now - lastVoiceAt) < VOICE_DEDUP_MS) return false;
        return playVoiceNow(clean);
      } catch (e) {
        return false;
      }
    },

    /**
     * صوت أجواء متكرر (loop). مثال: TF_AUDIO.ambient('desert-wind')
     * عند التبديل لملف آخر يحدث تلاشٍ متقاطع 1 ث.
     * إن طُلب قبل أول تفاعل، يُحفَظ ويبدأ تلقائياً عند أول نقرة.
     * تبديل الأجواء الرئيسية يُوقف طبقة الأجواء الثانية (إصلاح ح-2) حتى
     * لا تبقى طبقة معركة قديمة تعمل فوق جو منطقة جديدة.
     */
    ambient: function (name) {
      try {
        if (!name) return false;
        var clean = stripExt(name);
        if (clean === ambientName && ambientAudio) return true; // يعمل أصلاً
        stopAmbientLayerElement();
        if (!unlocked) {
          pendingAmbient = clean; // ابدأه عند أول تفاعل
          return true;
        }
        var next = makeAudio(AMBIENT_DIR + clean + '.mp3', true);
        if (!next) return false;
        var old = ambientAudio;
        var oldName = ambientName; // (ت-4، دورة 0541) يُحفظ قبل الإسناد — كان
        ambientAudio = next;       // الفشل يعيد الاسم الجديد الفاشل لا القديم
        ambientName = clean;
        if (old) fadeOutAndStop(old, false);
        // تلاشٍ تدريجي للدخول (من 0 إلى المستوى الكامل خلال ثانية).
        try { next.volume = 0; } catch (e) {}
        var started = startAudio(next, AMBIENT_LEVEL * channels.ambient);
        if (!started) {
          ambientAudio = old || null;
          ambientName = old ? oldName : null;
          if (old) { // أُلغي تلاشي القديم واستُعيد مستواه — وإلا توقف بعد ثانية رغم استعادته
            clearFadeTimerFor(old);
            untrackFading(old);
            try { old.volume = muted ? 0 : ambientLevel(); } catch (e2) {}
          }
          return false;
        }
        if (!muted) {
          try {
            var target = ambientLevel();
            var steps = 10;
            var stepMs = Math.max(20, Math.round(FADE_MS / steps));
            var i = 0;
            var t = setInterval(function () {
              i += 1;
              try {
                if (ambientAudio !== next) { clearInterval(t); return; }
                next.volume = Math.min(target, target * (i / steps));
                if (i >= steps) clearInterval(t);
              } catch (e) { clearInterval(t); }
            }, stepMs);
          } catch (e) {}
        }
        return true;
      } catch (e) {
        return false;
      }
    },

    /** إيقاف صوت الأجواء الحالي فوراً (وطبقته الثانية معه، وأي عناصر
     *  قيد التلاشي — إصلاح م-2: لا حلقة شبحية بعد الإيقاف). */
    stopAmbient: function () {
      try {
        pendingAmbient = null;
        pendingAmbientLayer = null;
        stopAmbientLayerElement();
        stopAllFadingAmbient();
        if (ambientAudio) {
          var old = ambientAudio;
          ambientAudio = null;
          ambientName = null;
          fadeOutAndStop(old, true);
        }
        return true;
      } catch (e) {
        return false;
      }
    },

    /**
     * طبقة أجواء ثانية متكررة (loop) فوق الأجواء الرئيسية — إصلاح ح-2.
     * مثال: في المعركة `ambient(region.ambient)` + `ambientLayer('battle-distant')`.
     * بمستوى 0.25 من مستوى المؤثرات (أخفت من الأجواء الرئيسية 0.5).
     * تُوقف تلقائياً عند أي تبديل للأجواء الرئيسية أو إيقافها.
     * إن طُلبت قبل أول تفاعل تُحفَظ وتبدأ عند أول نقرة (إصلاح م-3)،
     * كالأجواء الرئيسية تماماً.
     */
    ambientLayer: function (name) {
      try {
        if (!name) return false;
        var clean = stripExt(name);
        if (clean === ambientLayerName && ambientLayerAudio) return true; // تعمل أصلاً
        if (!unlocked) { pendingAmbientLayer = clean; return true; }
        var next = makeAudio(AMBIENT_DIR + clean + '.mp3', true);
        if (!next) return false;
        stopAmbientLayerElement();
        ambientLayerAudio = next;
        ambientLayerName = clean;
        var started = startAudio(next, 0.25 * channels.ambient);
        // (ت-5، دورة 0541) فشل التشغيل يصفّر الطبقة — وإلا بقي اسم لا يعمل
        // وحارس «تعمل أصلاً» يمنع أي محاولة لاحقة للاسم نفسه.
        if (!started) { ambientLayerAudio = null; ambientLayerName = null; return false; }
        return true;
      } catch (e) {
        return false;
      }
    },

    /** إيقاف طبقة الأجواء الثانية فوراً (دون المساس بالأجواء الرئيسية). */
    stopAmbientLayer: function () {
      try {
        pendingAmbientLayer = null;
        stopAmbientLayerElement();
        return true;
      } catch (e) {
        return false;
      }
    },

    /** كتم كل الأصوات (true) أو إلغاء الكتم (false). يُحفَظ التفضيل.
     *  الكتم يوقف النشيد فوراً (يبقى مفعّلاً داخل المعركة)؛
     *  إلغاء الكتم يستأنفه إن كانت الأناشيد تعمل. */
    setMuted: function (b) {
      try {
        var wasMuted = muted;
        muted = !!b;
        if (muted) {
          if (nasheedAudio) { try { nasheedAudio.pause(); } catch (e) {} }
        } else if (wasMuted && nasheedActive && nasheedsEnabled) {
          if (nasheedAudio) {
            try {
              // إصلاح ت-4: إن انتهى النشيد أثناء الكتم، لا تُعده من البداية —
              // تقدّم للنشيد التالي (فهرسه قُدّم أصلاً في معالج ended).
              if (nasheedAudio.ended) {
                playNasheedTrack(nasheedIndex >= 0 ? nasheedIndex : pickNextNasheed());
              } else {
                nasheedAudio.volume = nasheedLevel();
                nasheedAudio.muted = false;
                var p = nasheedAudio.play();
                if (p && typeof p.catch === 'function') p.catch(function () {});
              }
            } catch (e) {}
          } else {
            playNasheedTrack(pickNextNasheed()); // تدوير موزون بالمدة (إصلاح م-3)
          }
        }
        applyToAmbient();
        savePref();
        return muted;
      } catch (e) {
        return muted;
      }
    },

    /** مستوى الصوت العام 0..1 (الأجواء تعمل بنصف هذا المستوى). */
    setVolume: function (v) {
      try {
        volume = clamp01(v);
        applyToAmbient();
        savePref();
        return volume;
      } catch (e) {
        return volume;
      }
    },

    /** مستوى قناة منفصلة 0..1 — يُطبَّق فوراً على ما يعمل الآن ويُحفَظ.
     *  ch: 'sfx' | 'voices' | 'ambient' | 'nasheeds'. اسم غير معروف يُتجاهل. */
    setChannelVolume: function (ch, v) {
      try {
        ch = normChannel(ch);
        if (!channels.hasOwnProperty(ch)) return null;
        channels[ch] = clamp01(v);
        applyToAmbient();
        savePref();
        return channels[ch];
      } catch (e) {
        return channels[ch];
      }
    },

    getChannelVolume: function (ch) {
      ch = normChannel(ch);
      return channels.hasOwnProperty(ch) ? channels[ch] : null;
    },

    /** نسخة من مستويات القنوات الأربع. */
    getChannels: function () {
      return { sfx: channels.sfx, voices: channels.voices, ambient: channels.ambient, nasheeds: channels.nasheeds };
    },

    /** تفعيل/إغلاق الأناشيد (مغلقة افتراضياً). الإغلاق يوقفها فوراً؛
     *  التفعيل وحده لا يشغّلها — التشغيل يكون في المعركة عبر startNasheeds(). */
    setNasheedsEnabled: function (b) {
      try {
        nasheedsEnabled = !!b;
        if (!nasheedsEnabled) {
          nasheedActive = false;
          pendingNasheed = false;
          stopNasheedElement();
        }
        savePref();
        return nasheedsEnabled;
      } catch (e) {
        return nasheedsEnabled;
      }
    },

    isNasheedsEnabled: function () { return nasheedsEnabled; },

    /** قائمة الأناشيد المتاحة (نسخة). */
    listNasheeds: function () { return NASHEED_LIST.slice(); },

    currentNasheed: function () { return nasheedName; },

    /** بدء قائمة الأناشيد — للمعركة فقط، ولا تعمل إن كانت مغلقة.
     *  تتنقل تلقائياً بين الأناشيد. قبل أول تفاعل تُحفَظ وتبدأ عنده.
     *  (ت-2 أ، دورة 0643) نشيد متوقف مؤقتاً (مثلاً بالكتم) يُستأنف من
     *  موضع إيقافه بدل القفز للنشيد التالي؛ وإن كان منتهياً يُشغَّل التالي
     *  (فهرسه قُدّم أصلاً في معالج ended أثناء الكتم — إصلاح ت-4). */
    startNasheeds: function () {
      try {
        if (!nasheedsEnabled || NASHEED_LIST.length === 0) return false;
        nasheedActive = true;
        if (!unlocked) { pendingNasheed = true; return true; }
        if (muted) return true; // مكتوم: تبقى مفعّلة صامتة حتى يُلغى الكتم
        if (nasheedAudio) {
          if (!nasheedAudio.paused) return true; // تعمل أصلاً
          if (nasheedAudio.ended) return playNasheedTrack(nasheedIndex >= 0 ? nasheedIndex : pickNextNasheed());
          try {
            nasheedAudio.volume = nasheedLevel();
            nasheedAudio.muted = muted;
            var p = nasheedAudio.play();
            if (p && typeof p.catch === 'function') p.catch(function () {});
            return true;
          } catch (e) { return playNasheedTrack(nasheedIndex + 1); }
        }
        return playNasheedTrack(nasheedIndex + 1);
      } catch (e) {
        return false;
      }
    },

    /** إيقاف الأناشيد — الخروج من المعركة أو كتمها. */
    stopNasheeds: function () {
      try {
        nasheedActive = false;
        pendingNasheed = false;
        stopNasheedElement();
        return true;
      } catch (e) {
        return false;
      }
    },

    /** تطبيق إعدادات اللعبة كاملة دفعة واحدة (من TF.applySoundSettings).
     *  يقبل الشكل المسطّح { sound, volume, volSfx, volVoices, volAmbient, volNasheeds, nasheeds }
     *  والشكل المتداخل { sound, volume, channels: { sfx, voice, ambient, nasheed }, nasheeds }
     *  (ت-2 ب، دورة 0643) الكتم/إلغاؤه ومفتاح الأناشيد يمران عبر setMuted /
     *  setNasheedsEnabled بدل ضبط المتغيرات مباشرةً — فالكتم يوقف النشيد
     *  مؤقتاً وإلغاؤه يستأنفه، كما في المسار الحي (TF.applySoundSettings)؛
     *  وضبط muted مباشرةً كان يترك النشيد يعمل صامتاً أو متوقفاً بلا استئناف.
     *  لا مستدعٍ حيّ لـ applySettings في الكود اليوم (كل المفاتيح تمر عبر
     *  TF.applySoundSettings في state.js) — لكن الدالة الآن متسقة إن استُدعيت. */
    applySettings: function (s) {
      try {
        if (!s || typeof s !== 'object') return false;
        if (typeof s.volume === 'number') volume = clamp01(s.volume);
        if (typeof s.volSfx === 'number') channels.sfx = clamp01(s.volSfx);
        if (typeof s.volVoices === 'number') channels.voices = clamp01(s.volVoices);
        if (typeof s.volAmbient === 'number') channels.ambient = clamp01(s.volAmbient);
        if (typeof s.volNasheeds === 'number') channels.nasheeds = clamp01(s.volNasheeds);
        if (s.channels && typeof s.channels === 'object') {
          Object.keys(s.channels).forEach(function (key) {
            var norm = normChannel(key);
            var v = s.channels[key];
            if (channels.hasOwnProperty(norm) && typeof v === 'number') channels[norm] = clamp01(v);
          });
        }
        if (typeof s.nasheeds === 'boolean') api.setNasheedsEnabled(s.nasheeds);
        if (typeof s.sound === 'boolean') api.setMuted(!s.sound);
        applyToAmbient();
        savePref();
        return true;
      } catch (e) {
        return false;
      }
    },

    isMuted: function () { return muted; },
    getVolume: function () { return volume; },
    isUnlocked: function () { return unlocked; },
    currentAmbient: function () { return ambientName; },
    currentAmbientLayer: function () { return ambientLayerName; },
    unlock: unlock
  };

  if (typeof window !== 'undefined') {
    window.TF_AUDIO = api;
  }
  // دعم بيئات غير المتصفح (اختبار Node): صدّر الواجهة إن أمكن.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})();
