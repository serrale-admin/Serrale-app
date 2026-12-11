# Mobile release source of truth (PR 0)

Status as of **2026-12-11**. Scope: `serrale-admin/Serrale-app` only.

## Play Store vs this remote

| Surface | Version | Android `versionCode` |
|---|---|---|
| Google Play Production (live-verified) | **1.0.6** | **15** |
| This repo `main` tip (`apps/client-app/app.json`) | **1.0.4** | **6** |
| Checked-in native `android/app/build.gradle` | 1.0.3 | 5 |

### Recovery result: **NOT recoverable from this remote**

Searched and did **not** find app version `1.0.6` or `versionCode` `15` in:

- All git tags (none present on this remote)
- All remote branches (`main`, `cursor/*`, `feature/basic-engagement-model`, `serrale-telegram-assets-seed-20260523`)
- Full `git log` history of `apps/client-app/app.json` (highest ever: **1.0.4 / versionCode 6** at `b57b345`)
- `apps/client-app/android/app/build.gradle`
- GitHub Releases / tags via `gh` (empty)
- Sibling repo `serrale-admin/serrale-2026` (no mobile app version `1.0.6`)
- EAS build history (`eas build:list`) — **not available**: EAS CLI not authenticated in this environment (`Not logged in`)

String hits for `1.0.6` in history are npm package versions in `package-lock.json` only (e.g. `@expo/ws-tunnel`), not the app marketing version.

### Bell / notifications UI mismatch

Natty’s Play screenshot shows a **home-header bell** that is **not** present in `apps/client-app/app/(tabs)/home.tsx` on this remote.

What *is* in this remote:

- Profile / Settings rows that navigate to `/notifications` (`ph-bell`)
- `apps/client-app/app/notifications.tsx` and directory notification API helpers

Home header on `main` today: logo, location, refresh, bookmark — **no bell**.

That mismatch is independent evidence that **Play Production 1.0.6 was built from source that is not tip of this remote** (local machine, lost branch, or another project), not a documentation-only drift.

### Next store build source (until Natty recovers 1.0.6)

Do **not** invent missing files. The next intentional EAS production build from this repo will use:

```text
branch:  main (or a release branch cut from it after merge)
commit:  <main tip SHA at build time — record the exact SHA in the release note>
app.json: version 1.0.4 / android.versionCode 6  (do not bump without approval)
```

Do **not** pin an old SHA (e.g. `d856017…`) as the forever source — the next build is whatever `main` tip is when the build starts. Capture that SHA in the release note / EAS metadata after the build.

**Do not bump `version` / `versionCode` and do not `eas submit` without Natty’s approval.** Play already has higher codes (15); any new upload must be planned against that ceiling. `eas.json` production `releaseStatus` is **`draft`**.

If EAS later becomes authenticated, re-check `eas build:list` / Expo dashboard for git SHA metadata on builds that shipped 1.0.6 (15) and update this doc with that SHA.

---

## Baked-in API environment (names only; no secrets)

Production / release profiles must bake:

| Env var name | Expected non-secret value |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | `https://api.serrale.com/api` |
| `EXPO_PUBLIC_USE_MOCK` | `false` (mock **OFF**) |

Code defaults (`apps/client-app/src/lib/env.ts`):

- `API_BASE_URL` falls back to `https://api.serrale.com/api` when unset.
- `USE_MOCK` is **explicit opt-in**: on only when `EXPO_PUBLIC_USE_MOCK` trims to case-insensitive `"true"`. Unset / `"false"` / typos stay live.
- Release builds (`__DEV__ === false`) call `assertProductionEnv()` and throw if mock is on, URL is non-HTTPS, relative, or local.

EAS profile env (see `apps/client-app/eas.json`):

- `build.preview.env` and `build.production.env` both set the two vars above.
- Local `.env` is for developer machines / Expo web CORS; **do not** rely on it for store builds. See `.env.example`.

### How to verify mock is OFF before a release build

1. Confirm `eas.json` → `build.production.env.EXPO_PUBLIC_USE_MOCK` is `"false"`.
2. Confirm no production override sets `EXPO_PUBLIC_USE_MOCK=true` in EAS secrets / dashboard env (name check only).
3. Run unit tests: `npm test -- --testPathPattern=env.test` from `apps/client-app` (covers `parseUseMock` + `assertProductionEnv`).
4. Optional runtime: start a release-shaped build and confirm network calls hit `https://api.serrale.com/api/public-directory/...` (not mock fixtures).

---

## EAS submit tracks (`apps/client-app/eas.json`)

| Submit profile | Android Play track | `releaseStatus` | Purpose |
|---|---|---|---|
| `production` | **`production`** | **`draft`** | Real Play Production uploads land as drafts until approved |
| `alpha` | `alpha` | **`draft`** | Explicit testing / internal track |

### `serviceAccountKeyPath`

Do **not** commit machine-local Google Play service-account JSON paths into git. Prefer **EAS-managed** credentials (`eas credentials` / Expo dashboard). If a local path is needed on a developer machine, set it only in an untracked local override — never in the shared `eas.json`.

This PR corrects track mapping + draft release status. It does **not** bump versions and does **not** run `eas submit`.
