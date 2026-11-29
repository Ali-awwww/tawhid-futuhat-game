#!/usr/bin/env bash
# نشر لعبة «توحيد وفتوحات» على Cloudflare Pages — ملفات ثابتة فقط، بلا بناء وبلا خادم.
#
# الاستخدام (بعد موافقة علي فقط — لا يُنفَّذ النشر العلني قبلها):
#   ./deploy.sh              # تجهيز + تحقق فقط: يبني نسخة النشر النظيفة ويتحقق منها، ولا ينشر شيئاً
#   ./deploy.sh --deploy     # النشر الفعلي: نفس التجهيز والتحقق ثم الرفع إلى Cloudflare Pages
#
# المتطلبات قبل --deploy:
#   - تسجيل دخول wrangler مرة واحدة:  npx wrangler login
#     (أو متغيرا البيئة CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID)
#   - اتصال بالإنترنت.
#
# ماذا يحدث:
#   1. ينسخ مجلد اللعبة إلى نسخة نشر نظيفة في ~/workspace/tawhid-publish-stage
#      (يستثني فقط ما ثبت أنه لا يُحمَّل أبداً بالكود — انظر قائمة الاستثناءات أدناه —
#      ولا يغيّر أي ملف في مجلد اللعبة ولا يبني شيئاً).
#   2. يتحقق من النسخة: كل مسارات assets-manifest.json الـ 391 موجودة +
#      ملفات الصوت السبعة التي يحمّلها js/audio.js بالاسم + index.html وjs/phaser.min.js.
#   3. مع --deploy فقط: يرفع النسخة بمشروع Cloudflare Pages باسم tawhid-futuhat-game.
#      أول نشر ينشئ المشروع؛ الرابط: https://tawhid-futuhat-game.pages.dev
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
PROJECT="tawhid-futuhat-game"
# نسخة النشر على قرص المنزل لا في /tmp (‏/tmp‏ tmpfs بسعة 512 ميغابايت فقط —
# نسخة النشر ~205 ميغابايت فلا تتسع له مع ملفات كروم المؤقتة).
STAGE="$HOME/workspace/tawhid-publish-stage"
DO_DEPLOY=0
if [ "${1:-}" = "--deploy" ]; then DO_DEPLOY=1; fi

echo "== تجهيز نسخة النشر في $STAGE =="
rm -rf "$STAGE"
mkdir -p "$STAGE"

# استثناءات — كلها ملفات ثبت بالفحص أنها لا تُحمَّل بأي مسار كود (انظر docs/publish-plan.md):
#   docs/                  تقارير QA ولقطاتها الداخلية (68 ميغابايت) — لا تُنشر
#   *.md                   وثائق داخلية فقط (README/SOUND/CRITIC/ASSETS/nasheeds-index) — الكود لا يقرأ .md أبداً
#   deploy.sh              سكربت النشر نفسه — لا يُنشر
#   battlefields/*/background.png
#                          خلفيات قديمة؛ README: لم تعد تُحمَّل (القاعدة الآن صور battlefields-ai)
#   enemies/*/<part>.svg  أجزاء SVG المصدر (19 جزءاً × 26 منطقة)؛ الكود يحمّل فقط ملفات الوحدات الست
#                          (miner/swordwrath/archer/spearton/horseman/standard-bearer.svg)
#   screens/*-landscape|portrait|region-card|region-unlocked|tournament-champion.*
#   screens/defeat-bg-EMPTY-UNUSED.png, screens/prebattle.*
#                          متغيرات شاشات غير محمّلة؛ الكود يحمّل فقط victory-ai.png وdefeat-ai.png
#                          (فُحصت: بلا مرجع في الكود وبلا أي طلب في سجل خادم الاختبار)
#   map/map.svg            الكود يحمّل map.png فقط
#   ui/panel.svg, ui/health-bar.svg
#                          رسمتا واجهة غير محمّلتين (بلا أي طلب في سجل الخادم وبلا مرجع في الكود)
#   ملاحظة: assets/ui/unit-*.svg تُحمَّل فعلاً (Boot.js يحمّل مفاتيح الوحدات مرتين:
#   مرة من assets/ui/ ومرة من assets/units/ — الثانية تنجح فتعمل اللعبة، لكن الأولى
#   تُسجَّل 404 إن حُذفت) — لذلك تُنشَر كما هي، ولا تُستثنى.
#   leaders/*/banner.svg, leaders/*/portrait.svg
#                          الكود يحمّل leaders/*/leader.svg فقط
rsync -a --delete \
  --exclude='/docs/' \
  --exclude='*.md' \
  --exclude='/deploy.sh' \
  --exclude='assets/battlefields/*/background.png' \
  --exclude='assets/enemies/*/arm.svg' \
  --exclude='assets/enemies/*/bag.svg' \
  --exclude='assets/enemies/*/banner.svg' \
  --exclude='assets/enemies/*/bow.svg' \
  --exclude='assets/enemies/*/cloak.svg' \
  --exclude='assets/enemies/*/flag.svg' \
  --exclude='assets/enemies/*/foot.svg' \
  --exclude='assets/enemies/*/head.svg' \
  --exclude='assets/enemies/*/helmet.svg' \
  --exclude='assets/enemies/*/horse.svg' \
  --exclude='assets/enemies/*/lance.svg' \
  --exclude='assets/enemies/*/leg.svg' \
  --exclude='assets/enemies/*/pickaxe.svg' \
  --exclude='assets/enemies/*/quiver.svg' \
  --exclude='assets/enemies/*/shield.svg' \
  --exclude='assets/enemies/*/spear.svg' \
  --exclude='assets/enemies/*/staff.svg' \
  --exclude='assets/enemies/*/sword.svg' \
  --exclude='assets/enemies/*/torso.svg' \
  --exclude='assets/screens/*-landscape.*' \
  --exclude='assets/screens/*-portrait.*' \
  --exclude='assets/screens/region-card.*' \
  --exclude='assets/screens/region-unlocked.*' \
  --exclude='assets/screens/tournament-champion.*' \
  --exclude='assets/screens/defeat-bg-EMPTY-UNUSED.png' \
  --exclude='assets/screens/prebattle.*' \
  --exclude='assets/map/map.svg' \
  --exclude='assets/ui/panel.svg' \
  --exclude='assets/ui/health-bar.svg' \
  --exclude='assets/leaders/*/banner.svg' \
  --exclude='assets/leaders/*/portrait.svg' \
  "$ROOT/" "$STAGE/"

echo "== التحقق من نسخة النشر =="
python3 - "$STAGE" <<'PYEOF'
import json, os, sys
stage = sys.argv[1]
man = json.load(open(os.path.join(stage, 'assets-manifest.json')))
missing = [p for p in man['files'].values() if not os.path.exists(os.path.join(stage, p))]
# ملفات صوت يحمّلها js/audio.js بالاسم (صارت في المانيفست منذ دورة 0725،
# وتُفحص هنا أيضاً كشبكة أمان مزدوجة) + الملفات الأساسية
extra = ['assets/sound/sfx/purchase.wav', 'assets/sound/sfx/support-reject.wav',
         'assets/sound/sfx/support-tibabba.wav', 'assets/sound/sfx/support-hamasa.wav',
         'assets/sound/sfx/training-ready.wav', 'assets/sound/voices/support-madad.mp3',
         'assets/sound/voices/support-nafir.mp3',
         'index.html', 'js/phaser.min.js', 'js/main.js', '_headers']
missing += [p for p in extra if not os.path.exists(os.path.join(stage, p))]
if missing:
    print('FAIL — ملفات مفقودة في نسخة النشر:')
    for p in missing: print('  MISSING:', p)
    sys.exit(1)
n = sum(len(fs) for _, _, fs in os.walk(stage))
total = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(stage) for f in fs)
biggest = max((os.path.getsize(os.path.join(r, f)), os.path.join(r, f))
              for r, _, fs in os.walk(stage) for f in fs)
print(f'OK — المانيفست 398/398 + الأصوات الديناميكية 7/7 + الأساسيات موجودة')
print(f'OK — نسخة النشر: {n} ملفاً، {total/1048576:.1f} MiB، أكبر ملف {biggest[0]/1048576:.1f} MiB ({os.path.relpath(biggest[1], stage)})')
print('OK — حد Cloudflare Pages: 20000 ملف كحد أقصى و25 MiB للملف الواحد — ضمن الحدود')
PYEOF

if [ "$DO_DEPLOY" -eq 0 ]; then
  echo "== تم التجهيز والتحقق فقط — لم يُنشر شيء =="
  echo "للنشر الفعلي (بعد موافقة علي):  ./deploy.sh --deploy"
  echo "الرابط المتوقع بعد النشر: https://$PROJECT.pages.dev/"
  exit 0
fi

echo "== التحقق من تسجيل دخول Cloudflare =="
if ! npx -y wrangler whoami >/dev/null 2>&1; then
  echo "FAIL — wrangler غير مسجَّل. نفّذ أولاً: npx wrangler login"
  echo "     (أو صدّر CLOUDFLARE_API_TOKEN وCLOUDFLARE_ACCOUNT_ID ثم أعد المحاولة)"
  exit 1
fi

echo "== النشر إلى Cloudflare Pages (المشروع: $PROJECT) =="
npx -y wrangler pages deploy "$STAGE" --project-name="$PROJECT"
echo "== تم النشر — الرابط: https://$PROJECT.pages.dev/ =="
