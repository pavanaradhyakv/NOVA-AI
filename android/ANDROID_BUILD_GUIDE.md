# Nova · Cosmos Space Touch — Android APK Build Guide

This folder (`/android`) is a complete, production-structured **Kotlin + Jetpack Compose + Hardware-Accelerated WebView** Android Studio project (`com.pavan.novacosmos`) that packages your entire **Nova · Cosmos Space Touch** application (Nova Cloud AI, NOVA AI Edge on-device models, Mission Control Voice & Live Voice, 19-language Code Lab & Verifier, Multimodal Docs, Creative Studio, Solar Map, Vehicle Lab, Cosmos Tools, and Workspace) into a native Android APK.

---

## Project Specifications

| Property | Value |
| --- | --- |
| Application Name | Nova · Cosmos Space Touch |
| Application ID | `com.pavan.novacosmos` |
| Language & UI | Kotlin 2.0.21 + Jetpack Compose (Material 3) |
| Minimum SDK | API 24 (Android 7.0 Nougat) |
| Target / Compile SDK | API 35 (Android 15) |
| Version | `1.0.0` (`versionCode = 1`) |
| Default Server URL | `BuildConfig.NOVA_APP_URL` (set in `gradle.properties`, overridable in `local.properties` or in-app) |
| Offline Asset Bundle | `app/src/main/assets/www/` (served safely via `WebViewAssetLoader`) |

---

## Prerequisites

1. **Android Studio** (Ladybug 2024.2 or newer — includes JDK 17 and Gradle automatically), **OR**
2. Command-line tools: **JDK 17** + **Android SDK Platform 35** + **Android Build-Tools 35.0.0** + Gradle 8.10.2.

---

## Option A — Build a Debug APK in Android Studio (Easiest)

1. Open **Android Studio** → **Open** → select this `android` (or `NovaCosmosAndroid`) folder.
2. Wait for Gradle Sync to finish (it will download Compose, SplashScreen, and WebKit dependencies automatically).
3. In the top menu bar, click:
   **Build → Build App Bundle(s) / APK(s) → Build APK(s)**
4. When complete, click **locate** in the notification banner. Your debug APK is at:
   ```text
   app/build/outputs/apk/debug/app-debug.apk
   ```
5. Copy `app-debug.apk` to your Android smartphone and tap to install (enable *Install unknown apps* if prompted), or plug your phone in via USB Debugging and click **Run ▶** in Android Studio.

---

## Option B — Build a Debug APK from Terminal (CLI)

If you have Android SDK + Gradle installed locally:

```bash
# If gradle wrapper jar is not generated yet, initialize it once with Gradle 8.10.2+:
gradle wrapper --gradle-version 8.10.2

# Build the Debug APK
./gradlew assembleDebug
```

Output APK:
```text
app/build/outputs/apk/debug/app-debug.apk
```

Install directly on a connected Android phone via ADB:
```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

---

## Building a Signed Release APK (For Production / Distribution)

### 1. Generate Your Signing Keystore (One-Time)

Run this command inside the `android/` directory and store the `.jks` file and passwords safely:

```bash
keytool -genkey -v \
  -keystore nova-cosmos-release.jks \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias nova-cosmos-key
```

### 2. Configure `keystore.properties`

Copy `keystore.properties.example` to `keystore.properties` (already ignored by `.gitignore`) and fill in your credentials:

```properties
storeFile=nova-cosmos-release.jks
storePassword=YOUR_KEYSTORE_PASSWORD
keyAlias=nova-cosmos-key
keyPassword=YOUR_KEY_PASSWORD
```

### 3. Build the Signed Release APK

**In Android Studio:**
- **Build → Generate Signed App Bundle or APK → APK** → select `nova-cosmos-release.jks` → choose **release** → **Create**.

**Or via Gradle CLI:**
```bash
./gradlew assembleRelease
```

Output Signed Release APK:
```text
app/build/outputs/apk/release/app-release.apk
```

---

## Option C — Free Cloud APK Build on GitHub Actions (No Android Studio Needed)

1. Push this project to your GitHub repository.
2. In GitHub's web UI, open **Actions → set up a workflow yourself**, name it `build-apk.yml`, and paste:

```yaml
name: Build Nova Cosmos Android APK
on:
  workflow_dispatch:
jobs:
  build-apk:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: android
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'
      - uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.10.2'
      - run: gradle assembleDebug --stacktrace
      - uses: actions/upload-artifact@v4
        with:
          name: Nova-Cosmos-Debug-APK
          path: android/app/build/outputs/apk/debug/app-debug.apk
```
*(If you uploaded ONLY the unzipped `NovaCosmosAndroid` folder as the repository root, remove the `defaults:` block and change `path:` to `app/build/outputs/apk/debug/app-debug.apk`.)*

3. Commit the workflow in GitHub, click **Actions → Build Nova Cosmos Android APK → Run workflow**, and download **Nova-Cosmos-Debug-APK** once it finishes.

---

## Customizing the Backend URL or Syncing Web Updates

- **Override Backend URL without editing tracked files:** add this line to `android/local.properties`:
  ```properties
  NOVA_APP_URL=https://your-deployed-nova-server.example.com
  ```
- **Sync latest web build into offline Android assets:** from the root Nova web project run:
  ```bash
  npm run build
  npm run android:sync
  ```
- **Security Note:** No Gemini API keys or server secrets are stored inside the APK. All cloud AI calls remain protected on your Nova server backend, while on-device NOVA AI Edge models run directly on the phone inside hardware-accelerated WebView (WebGPU/WASM + file picker).
