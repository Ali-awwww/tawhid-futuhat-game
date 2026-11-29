# أصول لعبة «توحيد وفتوحات» — ASSETS.md

> أعدّه رسّام اللعبة (فريق جيم ماكس) — 2026-11-29 (01:34 +03 تقريباً).
> المصدر: `~/workspace/tawhid-game-art/` — نُسخت الملفات **كما هي** (نسخ لا نقل، بلا أي تعديل أو إعادة رسم).
> لم يوجد ملف `assets-manifest.json` في `~/workspace/tawhid-game/` وقت النسخ، فاتُّبع التخطيط المحدد في المهمة.
> لم يُلمس `js/` ولا `index.html` ولا أي كود.
> كل الرسوم الحالية **مبدئية فقط** (قرار علي 01:16) — تُستبدل لاحقاً دون تغيير الكود.

## الخلاصة

| القسم | المسار في `assets/` | العدد | المصدر |
|---|---|---|---|
| وحدات جيشنا | `units/<unit>/*-full.svg` | 6 | `tawhid-game-art/units/` |
| وحدات العدو | `enemies/<region>/*.svg` | 650 (26 منطقة × 25) | `tawhid-game-art/enemies/` |
| خلفيات الساحات | `battlefields/<الاسم العربي>/background.png` | 26 | `tawhid-game-art/battlefields/` |
| الخريطة | `map/map.svg` + `map.png` + `flag-marker.svg` + `emblems/` | 29 (3 + 26 شعاراً) | `tawhid-game-art/map/` |
| الرايتان | `banners/our-banner.svg` + `enemy-banner.svg` | 2 | `tawhid-game-art/banners/` |
| القادة | `leaders/<fares\|room\|constantinople\|misr>/` | 12 (4 قادة × 3) | `tawhid-game-art/leaders/` |
| واجهة المعركة | `ui/*.svg` | 21 | `tawhid-game-art/ui/` |
| الشاشات | `screens/*.png` + `*.svg` | 14 (7 PNG + 7 SVG) | `tawhid-game-art/screens/` |
| شاشة البداية | `splash/splash-1920x1080.png` | 1 | `tawhid-game-art/splash/` |
| الأيقونة | `icon/icon.svg` | 1 | `tawhid-game-art/icon/` |
| **المجموع (هذا التخطيط)** | | **762 ملفاً** | |

الحجم الكلي لمجلد `assets/` وقت كتابة هذا الملف: 20M (يشمل 88 ملفاً إضافياً وضعها وكلاء آخرون بالتوازي — انظر §5).

## 1. وحدات جيشنا — `units/` (6 ملفات)

ملف `*-full.svg` واحد لكل وحدة (الشكل الكامل الجاهز للعرض):

| الوحدة | الملف | التكلفة (ذهب) |
|---|---|---|
| العامل | `units/miner/miner-full.svg` | 150 |
| المبارز | `units/swordwrath/swordwrath-full.svg` | 125 |
| الرامي | `units/archer/archer-full.svg` | 300 |
| الرمّاح | `units/spearton/spearton-full.svg` | 500 |
| الفارس | `units/horseman/horseman-full.svg` | 1200 |
| حامل الراية | `units/standard-bearer/standard-bearer-full.svg` | 1500 |

الألوان: جيشنا أسود `#000000` مع عصابات رأس بيضاء؛ بلا وجوه أبداً.

## 2. وحدات العدو — `enemies/` (650 ملفاً)

26 منطقة، في كل منطقة 25 ملف SVG بنفس الأسماء (وحدات كاملة + أجزاء منفصلة للـ rig + عتاد):

`archer.svg` `arm.svg` `bag.svg` `banner.svg` `bow.svg` `cloak.svg` `flag.svg` `foot.svg` `head.svg` `helmet.svg` `horse.svg` `horseman.svg` `lance.svg` `leg.svg` `miner.svg` `pickaxe.svg` `quiver.svg` `shield.svg` `spear.svg` `spearton.svg` `staff.svg` `standard-bearer.svg` `sword.svg` `swordwrath.svg` `torso.svg`

| # | المنطقة (مجلد) | الاسم العربي | # | المنطقة (مجلد) | الاسم العربي |
|---|---|---|---|---|---|
| 1 | andalus | الأندلس | 14 | khurasan | خراسان |
| 2 | armenia | أرمينية | 15 | maghreb | المغرب |
| 3 | azerbaijan | أذربيجان | 16 | misr | مصر |
| 4 | bahrain | البحرين | 17 | najd | نجد |
| 5 | constantinople | القسطنطينية | 18 | nubia | بلاد النوبة |
| 6 | cyprus | قبرص | 19 | oman | عُمان |
| 7 | fares | بلاد فارس | 20 | room | بلاد الروم |
| 8 | habasha | الحبشة | 21 | sham | الشام |
| 9 | hijaz | الحجاز | 22 | sicily | صقلية |
| 10 | hind | الهند | 23 | sind | السند |
| 11 | ifriqiya | إفريقية | 24 | transoxiana | ما وراء النهر |
| 12 | iraq | العراق | 25 | turk | بلاد الترك |
| 13 | jazira | الجزيرة | 26 | yemen | اليمن |

لون العدو عنابي داكن `#722626`؛ لباسه حسب أرضه، ولا يشبه المسلمين أبداً (لا عصابات رأس بيضاء).

## 3. خلفيات ساحات القتال — `battlefields/` (26 ملفاً)

ملف واحد لكل منطقة: `battlefields/<الاسم العربي>/background.png` — كلها 1920×1080:

أذربيجان، أرمينية، إفريقية، الأندلس، البحرين، الجزيرة، الحبشة، الحجاز، السند، الشام، العراق، القسطنطينية، المغرب، الهند، اليمن، بلاد الترك، بلاد الروم، بلاد النوبة، بلاد فارس، خراسان، صقلية، عُمان، قبرص، ما وراء النهر، مصر، نجد.

(في المصدر يوجد أيضاً `background.svg` لكل خلفية — لم يُنسخ، لأنه خارج التخطيط المحدد؛ إن احتاجه المبرمج فهو في `tawhid-game-art/battlefields/`.)

## 4. الخريطة — `map/` (29 ملفاً)

| الملف | الوصف |
|---|---|
| `map/map.svg` | خريطة الحملة (الإصدار v3 — مقبولة حالياً، مبدئية) |
| `map/map.png` | نفس الخريطة PNG ‏(1600×900) |
| `map/flag-marker.svg` | علم أبيض صغير يُغرس في المنطقة المفتوحة |
| `map/emblems/` (26) | شعارات المناطق (رموز فقط، بلا أعلام): `abyssinia.svg` (الحبشة)، `andalus.svg`، `armenia.svg`، `azerbaijan.svg`، `bahrain.svg`، `constantinople.svg`، `cyprus.svg`، `egypt.svg` (مصر)، `hijaz.svg`، `ifriqiya.svg`، `india.svg` (الهند)، `iraq.svg`، `jazira.svg`، `khurasan.svg`، `maghreb.svg`، `najd.svg`، `nubia.svg`، `oman.svg`، `persia.svg` (بلاد فارس)، `rome.svg` (بلاد الروم)، `sham.svg`، `sicily.svg`، `sindh.svg` (السند)، `transoxiana.svg`، `turks.svg` (بلاد الترك)، `yemen.svg` |

لم تُنسخ النسختان القديمتان `abyssinia.old.svg` و `persia.old.svg` (مستبدلتان)، ولا `map.v1.svg` / `map.v2.svg` / `paths*.svg` / `states.css` / `map.v3-old-emblems.png` (موجودة في المصدر إن لزمت).

## 5. الرايتان — `banners/` (ملفان)

| الملف | الوصف |
|---|---|
| `banners/our-banner.svg` | رايتنا: علم أبيض مكتوب عليه «الله أكبر» على سارية فوق قاعدة حجرية |
| `banners/enemy-banner.svg` | راية العدو: علم قماشي يُكتب عليه اسم أرضه |

## 6. القادة — `leaders/` (12 ملفاً)

4 قادة (المناطق الكبرى فقط)، لكل قائد 3 ملفات: `leader.svg` + `portrait.svg` + `banner.svg`:

| القائد | المجلد |
|---|---|
| فارس | `leaders/fares/` |
| الروم | `leaders/room/` |
| القسطنطينية | `leaders/constantinople/` |
| مصر | `leaders/misr/` |

## 7. واجهة المعركة — `ui/` (21 ملفاً)

- أزرار: `btn-pause.svg` `btn-sound.svg`
- أوامر الجيش: `order-attack.svg` `order-defend.svg` `order-fortify.svg`
- أفعال الدعم: `support-takbir.svg` `support-dua.svg` `support-reinforcements.svg` `support-banner.svg`
- أيقونات: `icon-gold.svg` `icon-dinar.svg` `icon-flag.svg` `icon-lock.svg`
- عناصر: `health-bar.svg` `panel.svg`
- أيقونات الوحدات (للشريط العلوي): `unit-miner.svg` `unit-swordwrath.svg` `unit-archer.svg` `unit-spearton.svg` `unit-horseman.svg` `unit-standard-bearer.svg`

## 8. الشاشات — `screens/` (14 ملفاً)

7 أزواج PNG + SVG: `victory-landscape` `victory-portrait` `defeat-landscape` `defeat-portrait` `region-card` `region-unlocked` `tournament-champion`.

## 9. شاشة البداية والأيقونة

| الملف | الوصف |
|---|---|
| `splash/splash-1920x1080.png` | شاشة البداية الأفقية (1920×1080): خلفيتها خريطة الحملة، وفي الوسط الراية واسم اللعبة وشعار «النصر أو الشهادة» |
| `icon/icon.svg` | أيقونة اللعبة: الراية البيضاء «الله أكبر» |

لم تُنسخ من المصدر: `splash-1080x1920.png` (عمودية) و `splash.svg` / `splash-landscape.svg`، و `icon-96.png` / `icon-192.png` / `icon-512.png` و `icon/adaptive/` — موجودة في `tawhid-game-art/` إن لزمت للأندرويد لاحقاً.

## 10. التحقق (تم 2026-11-29)

- **كل ملفات SVG صالحة XML:** فُحصت كل الـ 727 ملف SVG في `assets/` برمجياً (تحليل XML كامل) — 0 ملفات تالفة.
- **كل ملفات PNG تُفتح فعلاً:** فُحصت كل الـ 35 ملف PNG (تحقق PIL الكامل) — 0 ملفات تالفة، ولا ملفات صفرية الحجم في المجلد كله.
- **عينة بصرية — وحدة من جيشنا:** `units/miner/miner-full.svg` رُسمت وعُرضت: شخصية عصا سوداء بلا وجه، معول على الكتف وكيس ذهب على الظهر — مطابقة للشكل المعتمد.
- **عينة بصرية — وحدة عدو من فارس:** `enemies/fares/swordwrath.svg` رُسمت وعُرضت: عنابي داكن `#722626`، خوذة فارسية بشريط ذهبي، درع حراشف، سيف — مميز تماماً عن جيش المسلمين وبلا وجه.
- **عينة بصرية — خلفية مصر:** `battlefields/مصر/background.png` (1920×1080): صحراء وأهرامات ونهر ونخلتان ومنجما ذهب على الطرفين — سليمة.
- **عينة بصرية — الخريطة:** `map/map.png` (1600×900): الـ 26 منطقة بأسمائها العربية وشعاراتها وعنوان «توحيد وفتوحات» — سليمة.
- **سلامة النسخ:** عينة عشوائية من 15 ملفاً قُورنت بـ md5 مع المصدر — 15/15 مطابقة تماماً.

## 11. الأصول الناقصة

**لا يوجد أصل ناقص في التخطيط المطلوب** — كل ما حددته المهمة موجود ومنسوخ (762/762).

ما لم يُنسخ (بقصد، لأنه خارج التخطيط — لا لأنه مفقود)، وموجود في المصدر إن طلبه المبرمج:

- أجزاء الـ rig المنفصلة لوحدات جيشنا: `tawhid-game-art/units/<unit>/parts/` (7–9 ملفات لكل وحدة) — نُسخ فقط `*-full.svg` حسب المهمة. إن كان المحرك (Spine) يحتاج الأجزاء المنفصلة، تُنسخ لاحقاً إلى `assets/units/<unit>/parts/`.
- نسخ عامة للعدو (بلا منطقة): `tawhid-game-art/enemy/*-enemy-full.svg` (7 ملفات: `miner/swordwrath/archer/spearton/horseman/standard-bearer-enemy-full.svg` + `spearton-persian.svg` + `swordwrath-persian.svg` + `swordwrath-roman.svg`).
- مصادر SVG للخلفيات: `tawhid-game-art/battlefields/<منطقة>/background.svg` (26 ملفاً).
- إصدارات الخريطة القديمة ومسارات التقدم: `map.v1/v2.svg`، `paths*.svg`، `states.css`.
- نسخ الأيقونة والـ splash الأخرى (انظر §9).
- مجلد `tawhid-game-art/mockups/` (معاينات battle/home) — للمرجع فقط، ليست أصول لعبة.
- الصوت (`tawhid-game-art/sound/`) — ليس من اختصاص الرسّام؛ نسخه وكيل الصوت إلى `assets/sound/` (انظر §12).

## 12. الملفات المتوقع استبدالها بالإصلاحات الجارية

كل الرسوم مبدئية وستُستبدل دون تغيير الكود. المتوقع استبداله تحديداً:

### أ. إصلاح الحصان (جارٍ عند وكلاء آخرين)
البدائل قيد العمل في المصدر: `tawhid-game-art/horse-fix/horse-black.svg` (لجيشنا) و `horse-maroon.svg` (للعدو) — لم تُنسخ بعد لأنها لم تُعتمد. عند اعتمادها ستستبدل:
- `assets/units/horseman/horseman-full.svg` (1 ملف)
- `assets/enemies/<26 منطقة>/horse.svg` + `horseman.svg` (52 ملفاً)
- (اختياري) `assets/ui/unit-horseman.svg` (أيقونة الشريط العلوي — إن تغيّر شكل الفارس)

### ب. إعادة رسم الجودة (جارية — انظر `tawhid-game-art/redraw-check/`)
الجودة الحالية ضعيفة مقارنة بالأصل (رسم برمجي بأشكال هندسية بسيطة). ملفات «بعد» الجاهزة في `redraw-check/after/` تشمل: `units-spearton.png`، `units-horseman.png`، `leader-room.png`، `leader-fares.png`، `enemy-sicily-spearton.png`، `enemy-khurasan-horseman.png`، `enemy-fares-spearton.png`، `enemy-room-horseman.png`. المتوقع استبداله عند اكتمال إعادة الرسم:
- كل ملفات `assets/units/*/` (الوحدات الست) — الأولوية للرمّاح والفارس
- ملفات العدو المماثلة في `assets/enemies/<المنطقة>/spearton.svg` و `horseman.svg` و `swordwrath.svg` (خصوصاً فارس والروم وخراسان وصقلية واليمن)
- `assets/leaders/fares/leader.svg` و `assets/leaders/room/leader.svg` (وصورهما `portrait.svg`)

### ج. ملاحظات أخرى
- الخريطة v3 «مقبولة حالياً» فقط — قد تُستبدل `assets/map/map.svg` و `map.png` بإصدار محسّن.
- القادة: رسمهم مبدئي كغيرهم؛ الاستبدال يشمل `banner.svg` لكل قائد إن تغيّر تصميمه.

## 13. ملاحظة مهمة للمبرمج — ملفات إضافية وضعها وكلاء آخرون بالتوازي

أثناء عملي (22:33 بتوقيت الخادم) نسخ وكيل/وكلاء آخرون 88 ملفاً إضافياً إلى `assets/` **لم ألمسها ولم أحذفها**؛ وهي نسخ مطابقة بايتاً بايت (تحققت بـ md5) لملفات تخطيطي أو لمصادرها:

- نسخ مسطّحة في جذر `assets/`: `map.png` `our-banner.svg` `enemy-banner.svg` `splash.png` `victory.png` `defeat.png` (مطابقة للملفات المتداخلة) + `icon.png` (مطابق لـ `tawhid-game-art/icon/icon-512.png`).
- `assets/battlefields/<region-english>.png` (26 ملفاً، بأسماء إنجليزية) — مطابقة لـ `battlefields/<الاسم العربي>/background.png`.
- `assets/emblems/<region>.svg` (26 ملفاً بأسماء المناطق) — مطابقة لمحتوى `map/emblems/*.svg` (مثلاً `emblems/fares.svg` = `map/emblems/persia.svg`).
- `assets/sound/` (29 ملفاً: 5 ambient + 15 sfx + 9 voices) — من وكيل الصوت.

**المجموع الكلي الحالي في `assets/` هو 850 ملفاً = 762 (تخطيطي) + 88 (الوكلاء الآخرون).**

⚠️ تنبيه: وجود نسختين من الملف نفسه بتخطيطين مختلفين خطر — بعد أي إصلاح للفن (الحصان/الجودة) ستتبدل نسخة وتبقى الأخرى قديمة. على المبرمج/المنسق تثبيت تخطيط واحد رسمياً (هذا الملف يوثّق التخطيط المتداخل) وحذف النسخ المكررة، أو توثيق التخطيط المسطّح كبديل رسمي في `assets-manifest.json`.
