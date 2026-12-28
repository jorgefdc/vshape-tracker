#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_JAR:?Android platform 35}" "${BUILD_TOOLS:?SDK Build Tools 35}" "${ECJ:?ECJ compiler jar}" "${NS_KEY:?Signing keystore}" "${NS_PASS:?Keystore password}"
export PATH="$BUILD_TOOLS:$PATH"
out=$(mktemp -d)
mkdir -p "$out"/{classes,dex,res/drawable-nodpi}
cp public/d1-maskable-512.png "$out/res/drawable-nodpi/icon.png"
npm run build
mkdir "$out/web"
cp -R dist/. "$out/web/"
mv "$out/web/ns-ui.bin" "$out/bundle.bin"
cp android/ui-public.pem "$out/web/ui-public.pem"
aapt2 compile --dir "$out/res" -o "$out/res.zip"
aapt2 link -I "$ANDROID_JAR" --manifest android/AndroidManifest.xml -A "$out/web" -o "$out/app.apk" "$out/res.zip"
java -jar "$ECJ" -8 -proc:none -encoding UTF-8 -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d "$out/classes" android/src/*.java
d8 --min-api 28 --lib "$ANDROID_JAR" --output "$out/dex" "$out"/classes/app/naturalshape/treino/*.class
(cd "$out/dex"; zip -q "$out/app.apk" classes.dex)
zipalign -f -p 4 "$out/app.apk" "$out/aligned.apk"
apksigner sign --ks "$NS_KEY" --ks-pass env:NS_PASS --out "$out/Natural-Shape.apk" "$out/aligned.apk"
apksigner verify --verbose --print-certs "$out/Natural-Shape.apk"
cp "$out/Natural-Shape.apk" "${APK_PATH:-dist/Natural-Shape.apk}"
