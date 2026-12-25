# PokeCalc — Project Instructions

## Local Android builds (EAS)

- **Never start an APK build or local EAS setup without the user's explicit confirmation** for that build. A plan mentioning the build does not count as confirmation.
- Command (the `eas` binary is `eas-cli`; plain `npx eas` fails). Pass the real user `HOME`: gentle-shell/Pi sessions override `HOME` to a sandbox home, which hides the EAS login (`~/.expo`), Gradle caches (`~/.gradle`) and the JDK/SDK under `/home/eudysj95`:
  ```bash
  HOME=/home/eudysj95 \
  JAVA_HOME=/home/eudysj95/opt/jdk-17 \
  ANDROID_HOME=/home/eudysj95/opt/android-sdk \
  ANDROID_SDK_ROOT=/home/eudysj95/opt/android-sdk \
  TMPDIR=/home/eudysj95/.eas-tmp \
  npx --yes eas-cli build --platform android --local --profile preview
  ```
- Toolchain lives in user space: `~/opt/jdk-17` (Temurin 17), `~/opt/android-sdk`. `TMPDIR=$HOME/.eas-tmp` is required (`/tmp` is a small RAM-backed tmpfs and EAS hits EDQUOT + OOM). User-level `~/.gradle/gradle.properties` caps Gradle/Kotlin daemons (OOM guard).
- Bump `app.json` → `expo.android.versionCode` before every test build, or Android refuses to install over the previous APK. `versionName` (`expo.version`) is display-only.
- Build takes ~13 min warm (up to ~35 min cold). EAS emits the artifact as `./build-<timestamp>.apk` (`PREPARE_ARTIFACTS`).

## APK naming and releases

- Rename the local build artifact before delivering/publishing: **`PokeCalc-v<versionName>.apk`**, taking `<versionName>` from `app.json` `expo.version` (e.g. `PokeCalc-v1.12.apk`). Never deliver the raw `build-<timestamp>.apk`.
- Dots in the filename are fine; Android identity is package + `versionCode`.
- GitHub release convention: tag `v1.0.0-build<N>`, title `PokeCalc 1.0.0 (build N)`, Spanish body listing the included fixes plus the note that it uses the same keystore ("actualiza sin desinstalar"), and the renamed APK as asset.
- Publishing a release requires the user's explicit go-ahead (same as builds).

## Dataset regeneration

- `npm run generate:data` rebuilds `src/data/raw/*.json` and `src/i18n/moves-es.json`.
- Sources fetched on demand into `scripts/source/` (gitignored): Showdown BW2 2013 baseline, modern Showdown, mmoshowdown patches, PokeMMO client export (`Team-Porygon-PokeMMO/PokeMMO-Data`) for learnsets, and the PokeMMO ES move-name map (`F-l-a/Alphapedia-translations`).

## Verification

- `npx jest` (all suites) and `npx tsc --noEmit` before reporting a change complete.
