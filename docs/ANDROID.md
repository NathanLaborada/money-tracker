# Android app: build, release and signing

## How an APK gets built

`.github/workflows/android.yml` runs on GitHub's Linux machines (this PC has no Android SDK):

1. `npm ci`, then `npm test`
2. `npm run android:sync`, which builds `mobile/` into `dist-mobile/` and copies it into `android/app/src/main/assets/public`
3. Decodes the signing key from repo secrets and runs `./gradlew assembleRelease`
4. Uploads `MoneyTracker.apk` as a run artifact (Actions tab → the run → **Artifacts**)
5. On a **tag push** (`v1.2.3`), it also creates a GitHub **Release** with the APK attached

### Make a new release

Bump nothing by hand: `versionCode` is the workflow run number and `versionName` is the tag. Run these in PowerShell:

```powershell
git tag v1.0.1
```

```powershell
git push origin v1.0.1
```

## Signing (important)

Android only installs an update over an existing app if both are signed with the **same key**. A different key forces the user to uninstall first, which **deletes their data**.

- The key was generated once and lives in `signing/` on the original PC. That folder is git-ignored. **Back it up** (for example to a USB drive or password manager); `signing/KEEP-SAFE.txt` has the alias and password.
- The workflow reads it from three repository secrets:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `signing/money-tracker-release.keystore`, base64-encoded |
| `ANDROID_KEYSTORE_PASSWORD` | Store and key password (they are the same) |
| `ANDROID_KEY_ALIAS` | `moneytracker` |

- `android/app/build.gradle` signs release builds only when `ANDROID_KEYSTORE_PATH` is set. Without it, Gradle produces an unsigned APK that phones won't install.

To re-upload the secrets from the original PC (Git Bash):

```bash
base64 -w0 signing/money-tracker-release.keystore | gh secret set ANDROID_KEYSTORE_BASE64
gh secret set ANDROID_KEY_ALIAS --body moneytracker
sed -n 's/^Password (store and key): //p' signing/KEEP-SAFE.txt | gh secret set ANDROID_KEYSTORE_PASSWORD
```

## Building locally (optional)

Install Android Studio (it brings the SDK and a JDK), run `npm run android:sync`, then open the `android/` folder in Android Studio and press Run. Debug builds use Android Studio's own debug key, so uninstall the release app before installing a debug build.

## Native tweaks made to the generated project

These live in `android/`, so keep them if you ever regenerate it with `npx cap add android`:

- `app/build.gradle`: release signing and version numbers from environment variables
- `mipmap-*/ic_launcher_foreground.png` + `mipmap-anydpi-v26/*.xml`: blackletter "m" on a red-to-black gradient, as a full-bleed adaptive layer (Android 8+). `mipmap-*/ic_launcher(_round).png` are the same design for Android 7. All of them, plus the iPhone icons, come from `scripts/render-icons.sh`
- `res/values/ic_launcher_background.xml` + `styles.xml`: dark `#0F0000` icon background and launch screen
