# Build notes

- CI (`.github/workflows/build-gold-ui.yml`) runs on pushes to `main` and on
  pull requests touching `mobile/**`: `npm ci`, regression tests, TypeScript
  check, Expo prebuild, then a standalone APK with the JS bundle embedded.
- Dependencies are pinned by `package-lock.json`; CI must not run
  `expo install --fix` or otherwise mutate them during a build.
- The APK is signed with a development key. It is a preview build
  (`com.ahmad.goldcalculator.preview`), not a production store release.
- Before a production release: create a private signing key outside the
  repository, build an AAB, decide the final package id, bump
  `version`/`versionCode`, and test on a physical Android device.
