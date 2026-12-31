# Remove macOS Build, Packaging, and CI Support

## Intent

Tailor this fork to build and ship for Windows (and keep Linux intact) without carrying macOS build, packaging, signing, or CI overhead.

## Scope

### In Scope
- Remove `dist:desktop:dmg*` scripts from `package.json`.
- Remove macOS (`mac` / `dmg`) build, packaging, signing, and manifest-merging targets and helpers from `scripts/` (`build-desktop-artifact.ts`, `macos-after-pack.ts`, `sign-macos.ts` if present, `lib/mac-update-assets.ts`, `merge-update-manifests.ts`, `merge-release-update-manifests.ts`, `release-smoke.ts`, and their tests).
- Remove macOS CI workflows (`.github/workflows/desktop-macos-preview.yml`, `.github/workflows/desktop-macos-preview-publish.yml`) and macOS jobs/assets/secrets from `.github/workflows/release.yml` and `.github/workflows/release-desktop.yml`.

### Non-Goals
- Do not strip `process.platform === "darwin"` branches or macOS-specific runtime modules from `apps/desktop/` or `packages/*`, keeping the diff small, reversible, and easy to rebase against upstream.
- Do not remove Linux build, packaging, or CI targets.

## Approaches

1. **Build, packaging, and CI only (Chosen):** Remove macOS scripts, packagers, manifest/smoke expectations, and GitHub Actions workflows/jobs while leaving `apps/desktop/` runtime `darwin` code untouched. Keeps the change localized, avoids breaking cross-platform tests in `apps/desktop/`, and stays easy to rebase.
2. **Full repo macOS removal:** Also delete 70+ files of macOS runtime code (`MacPermissions`, `AppleSpeech`, `PasskeyBackendMac`, `MacSnapShot`, etc.). Rejected as high-churn, risky for shared abstractions, and unnecessary for building/shipping Windows-only.

## Constraints & Decisions

- `scripts/build-desktop-artifact.ts` will only support `win` and `linux` platforms (`BuildPlatform = Schema.Literals(["linux", "win"])`).
- Update manifest merging (`scripts/merge-update-manifests.ts` and `scripts/merge-release-update-manifests.ts`) will only require/merge Windows manifests (`win`), removing the macOS manifest requirement.
- Existing Windows and Linux tests and typechecks (`vp test run`, `vp run check`) must pass after the changes.
