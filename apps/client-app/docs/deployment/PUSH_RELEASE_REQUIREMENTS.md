# Basic push notifications — release build requirements

Status for PR2: **server push remains disabled** (`EXPO_PUSH_ENABLED=false`).
Do not enable production push until Natty smoke-tests a push-capable build.

## What must be true for a push-capable release

1. **Native binary** includes `expo-notifications` (not Expo Go alone for production).
2. **EAS credentials** configured for the project (check by name/status only):
   - Android: FCM / Google service account credential present in EAS
   - iOS: APNs key/certificate present in EAS
3. App registers tokens via `POST /api/public-directory/push-tokens` after
   customer **or provider** session bootstrap.
4. Backend `EXPO_PUSH_ENABLED=true` only after device smoke passes.
5. Outbox worker processes `directory_notification_outbox` without marking
   jobs `sent` while push is disabled (PUSH_DISABLED leaves them pending).

## This PR does not

- Set `EXPO_PUSH_ENABLED=true` in `render.yaml` or production env
- Store / submit / OTA a release
- Print credential values

## Real-device smoke (NOT verified in this PR)

Needs Natty on a physical device with a push-capable build:

1. Provider signed in → token row in `directory_push_tokens`
2. Anonymous contact tap → in-app notification + pending outbox
3. Enable push flag in a non-prod or controlled window → push arrives
4. Tap notification → opens `/notifications` (or deep link target)
