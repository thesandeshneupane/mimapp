# Android app

The Android app wraps the existing game collection with Capacitor. Game pages and assets are copied from this directory into `www/` when the app is synced; `www/` is generated and should not be edited directly.

## Requirements

- Node.js 22 or later
- Android Studio with the Android SDK and an emulator or connected device

## Setup and run

```sh
npm install
npm run android:sync
npm run android:open
```

In Android Studio, select an emulator or device and run the `app` configuration. To launch from the command line, use `npm run android:run`.

After changing a game page, script, stylesheet, or image, run `npm run android:sync` to copy the latest files into the Android project.
