# Remove macOS Build, Packaging, and CI Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove macOS (`mac` / `dmg`) build scripts, desktop packaging/signing helpers, update manifest merging for macOS, and macOS GitHub Actions workflows/jobs while keeping Windows and Linux build/CI intact.

**Architecture:** Remove macOS packaging and signing entrypoints from `package.json`, `scripts/`, and `.github/workflows/`, narrow `BuildPlatform` and `UpdateManifestPlatform` schemas to drop `"mac"`, and update the corresponding script unit tests and release smoke checks. Leave `apps/desktop/` runtime `darwin` code untouched.

**Tech Stack:** Node.js, TypeScript, Effect (`@effect/platform-node`, `effect/Schema`, `effect/cli`), Vite Plus (`vp test run`, `vp run check`), GitHub Actions YAML.

**Spec:** [2026-12-31-remove-macos-build-ci-design.md](file:///d:/work/t3code-farooq/docs/superpowers/specs/2026-12-31-remove-macos-build-ci-design.md)

## Global Constraints

- `scripts/build-desktop-artifact.ts` must only support `win` and `linux` platforms (`BuildPlatform = Schema.Literals(["linux", "win"])`).
- Update manifest merging (`scripts/merge-update-manifests.ts` and `scripts/merge-release-update-manifests.ts`) must only require/merge Windows manifests (`win`).
- Do not strip `process.platform === "darwin"` branches or macOS-specific runtime modules from `apps/desktop/` or `packages/*`.
- Do not remove Linux build, packaging, or CI targets.
- Existing Windows and Linux tests and typechecks (`vp test run`, `vp run check`) must pass after the changes.

## Review Focus

- Passing `--platform mac` or `--target dmg` to `scripts/build-desktop-artifact.ts` must fail schema/CLI validation cleanly rather than falling through to an unhandled branch.
- `scripts/merge-release-update-manifests.ts` must succeed when only Windows (`*-win-arm64.yml`, `*-win-x64.yml`) manifests are present, without failing on missing macOS manifests.
- `scripts/release-smoke.ts` must not require `latest-mac.yml` or `*.dmg` fixtures when validating release manifest merging.
- `.github/workflows/release.yml` must not reference removed `desktop_mac_*` job outputs in `needs` or asset upload patterns, and must not fail due to unmatched `*.dmg` globs.
- `knip` / `vp run check` on `scripts/` must have no unused imports, dead exports, or missing file references after deleting `scripts/macos-after-pack.ts`, `scripts/sign-macos.ts`, and `scripts/lib/mac-update-assets.ts`.

---

### Task 1: Remove macOS npm scripts from `package.json`

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Remove `dist:desktop:dmg*` scripts from `package.json`**

Remove lines 47-49 (`"dist:desktop:dmg"`, `"dist:desktop:dmg:arm64"`, `"dist:desktop:dmg:x64"`) from the `"scripts"` object in `package.json`, keeping `"dist:desktop:linux"`, `"dist:gnome-extension"`, and `"dist:desktop:win*"` intact.

- [ ] **Step 2: Verify `package.json` is valid JSON**

Run: `node -e "JSON.parse(require('fs').readFileSync('package.json', 'utf8'))"`
Expected: Exits with code 0 and no errors.

---

### Task 2: Remove macOS support from update manifest merging and `release-smoke.ts`

**Files:**
- Modify: `scripts/merge-update-manifests.ts`
- Modify: `scripts/merge-update-manifests.test.ts`
- Modify: `scripts/merge-release-update-manifests.ts`
- Modify: `scripts/merge-release-update-manifests.test.ts`
- Modify: `scripts/release-smoke.ts`

- [ ] **Step 1: Update `scripts/merge-update-manifests.test.ts` and `scripts/merge-release-update-manifests.test.ts` to test Windows-only manifest merging**

In `scripts/merge-update-manifests.test.ts`, remove the `"mac"` test cases and ensure the Windows manifest merge test passes.
In `scripts/merge-release-update-manifests.test.ts`, update the test fixtures to omit `latest-mac.yml` / `latest-mac-x64.yml` and assert that Windows-only (`latest-win-arm64.yml` + `latest-win-x64.yml`) pairs merge into `latest.yml` without requiring macOS manifests.

- [ ] **Step 2: Run the manifest merge tests to verify the updated tests fail before implementation**

Run: `vp test run scripts/merge-update-manifests.test.ts scripts/merge-release-update-manifests.test.ts`
Expected: FAIL or reflect old macOS expectations until implementation is updated.

- [ ] **Step 3: Update `scripts/merge-update-manifests.ts`, `scripts/merge-release-update-manifests.ts`, and `scripts/release-smoke.ts`**

- In `scripts/merge-update-manifests.ts`: narrow `UpdateManifestPlatform = Schema.Literals(["win"])` and simplify `getPlatformLabel` to return `"Windows"`.
- In `scripts/merge-release-update-manifests.ts`: remove `macArm64`, `macX64`, `macArm64Match`, `macX64Match`, and the macOS `pairArchitectures("macOS", ...)` call from `planReleaseUpdateManifestMerges`, returning only Windows merged manifests.
- In `scripts/release-smoke.ts`: remove the macOS `latest-mac.yml` / `latest-mac-x64.yml` / `.dmg` smoke fixtures and `assertMissing(x64Path, ...)` check, keeping Windows manifest smoke checks.

- [ ] **Step 4: Run tests and typecheck**

Run: `vp test run scripts/merge-update-manifests.test.ts scripts/merge-release-update-manifests.test.ts && vp run check scripts/merge-update-manifests.ts scripts/merge-release-update-manifests.ts scripts/release-smoke.ts`
Expected: PASS with 0 errors.

---

### Task 3: Remove macOS packaging, signing, and DMG logic from `scripts/`

**Files:**
- Delete: `scripts/macos-after-pack.ts`
- Delete: `scripts/sign-macos.ts`
- Delete: `scripts/lib/mac-update-assets.ts`
- Delete: `scripts/lib/mac-update-assets.test.ts`
- Modify: `scripts/build-desktop-artifact.ts`
- Modify: `scripts/build-desktop-artifact.test.ts`

- [ ] **Step 1: Update `scripts/build-desktop-artifact.test.ts` to remove macOS/DMG tests and add a Windows/Linux-only platform validation check**

Remove the macOS-specific test blocks in `scripts/build-desktop-artifact.test.ts` (macOS payload tests, DMG/mac fuse tests, macOS untrusted bundle tests, macOS passkey signing tests, and macOS ONNX dylib pruning test), and ensure Windows and Linux tests remain intact.

- [ ] **Step 2: Remove macOS packaging and signing files and update `scripts/build-desktop-artifact.ts`**

- Delete `scripts/macos-after-pack.ts`, `scripts/sign-macos.ts`, `scripts/lib/mac-update-assets.ts`, and `scripts/lib/mac-update-assets.test.ts`.
- In `scripts/build-desktop-artifact.ts`:
  - Remove `macOfficeUnpackPatterns`, `Plist` (if only used for macOS `.plist` handling — verify all usages first), and `APPLE_TEAM_ID_PATTERN` / mac passkey signing helpers if macOS-only.
  - Narrow `BuildPlatform` to `Schema.Literals(["linux", "win"])` and `BuildArch` to `Schema.Literals(["arm64", "x64"])` (removing `"universal"` if only used for macOS).
  - Remove `mac` from `PLATFORM_CONFIG`, `buildConfig.mac`, `buildConfig.dmg`, DMG background PNG generation, `macos-after-pack.ts` / `sign-macos.ts` references, and `@electron-webauthn/macos` from `STAGE_PACKAGE_EXTENSIONS` if unused.
  - Update CLI help text for `--target` to `"Artifact target, for example AppImage/nsis (env: T3CODE_DESKTOP_TARGET)."`.

- [ ] **Step 3: Run `scripts/build-desktop-artifact.test.ts` and typecheck `scripts/build-desktop-artifact.ts`**

Run: `vp test run scripts/build-desktop-artifact.test.ts && vp run check scripts/build-desktop-artifact.ts`
Expected: PASS with 0 errors.

---

### Task 4: Remove macOS CI workflows and jobs from `.github/workflows/`

**Files:**
- Delete: `.github/workflows/desktop-macos-preview.yml`
- Delete: `.github/workflows/desktop-macos-preview-publish.yml`
- Modify: `.github/workflows/release.yml`
- Modify: `.github/workflows/release-desktop.yml`

- [ ] **Step 1: Delete the macOS PR preview workflows**

Delete `.github/workflows/desktop-macos-preview.yml` and `.github/workflows/desktop-macos-preview-publish.yml`.

- [ ] **Step 2: Remove macOS jobs, secrets, and asset patterns from `.github/workflows/release.yml` and `.github/workflows/release-desktop.yml`**

- In `.github/workflows/release.yml`:
  - Remove `desktop_mac_arm64` and `desktop_mac_x64` jobs and remove them from any downstream `needs:` arrays (such as `publish_release` / `release_assets` / `update_feed`).
  - Remove `{dmg,zip}` from `release-assets/T3-Code-*%s` and `.blockmap` patterns (leaving `{exe}` / AppImage / deb), and remove `darwin-arm64` from `release-assets/t3-*%s` if CLI macOS archive is not built.
- In `.github/workflows/release-desktop.yml`:
  - Remove Apple/macOS signing secrets (`APPLE_API_KEY`, `APPLE_API_KEY_ID`, `APPLE_API_ISSUER`, `MACOS_PROVISIONING_PROFILE`) and macOS-specific DMG mount/launch-check/notarization/upload steps (`release/*.dmg`).

- [ ] **Step 3: Verify no broken workflow references remain**

Run: `git grep -n "desktop-macos-preview\|desktop_mac_\|macos-after-pack\|sign-macos\|mac-update-assets\|\.dmg" -- .github/workflows/ package.json scripts/`
Expected: No matches.

---

### Task 5: Full verification of affected scripts and workspace check

- [ ] **Step 1: Run all script tests and typecheck**

Run: `vp test run scripts/ && vp run check scripts/build-desktop-artifact.ts scripts/merge-update-manifests.ts scripts/merge-release-update-manifests.ts scripts/release-smoke.ts`
Expected: All tests and checks PASS.

- [ ] **Step 2: Run changed-files check**

Run: `vp run check:changed`
Expected: PASS with 0 errors.
