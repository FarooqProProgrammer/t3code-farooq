# Browser Folder Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Choose folder" button in Add project opens the Windows folder dialog from the browser.

**Architecture:** A new `filesystem.pickFolder` RPC runs the dialog on the server, only for same-machine Windows clients. The command palette reuses its existing file manager handler.

**Tech Stack:** TypeScript, Effect RPC, PowerShell `FolderBrowserDialog`, React, Vitest through `vp`.

**Spec:** `docs/superpowers/specs/2026-12-31-folder-picker-design.md`

## Global Constraints

- Windows only; same machine only; operate permission.
- Cancel returns `null`. One dialog at a time. 5 minute limit.
- Button label: `Choose folder`.
- Commit only if the user asked.

## Review Focus

- Request through a tunnel or reverse proxy over loopback: refused (Task 1).
- Path with spaces, quotes or non-Latin letters: returned intact (Task 1).
- Second click while a dialog is open: no second dialog (Task 1).
- Palette closed while the dialog is open: the late result is ignored (Task 2).
- Server running with no desktop session: times out with an error (Task 1).

---

### Task 1: Server

**Files:**

- Create: `apps/server/src/workspace/NativeFolderDialog.ts`, `NativeFolderDialog.test.ts`
- Modify: `apps/server/src/auth/utils.ts`, `apps/server/src/ws.ts`, `apps/server/src/auth/RpcAuthorization.ts`
- Modify: `packages/contracts/src/filesystem.ts`, `rpc.ts`, `clientRpcPermissions.ts`

**Interfaces:**

- Produces: `isSameMachineRequest(request: HttpServerRequest.HttpServerRequest): boolean`, true only for a loopback peer with no `x-forwarded-for`, `forwarded` or `cf-ray` header
- Produces: `pickFolder(input: { initialPath?: string })`, an Effect of `string | null`
- Produces: `WS_METHODS.filesystemPickFolder = "filesystem.pickFolder"`, payload `{ initialPath?: string }`, success `{ path: string | null }`, error `FilesystemPickFolderError` or `EnvironmentAuthorizationError`, scope `AuthOrchestrationOperateScope`

- [ ] **Step 1: Write failing tests:**
  - `isSameMachineRequest`: `127.0.0.1` and `::1` true; LAN address false; loopback with each of the three headers false.
  - `pickFolder` with a fake process runner: output `C:\My Work\پروجیکٹ` is returned as is; empty output gives `null`; a call while one is open fails; a run past 5 minutes fails (test clock); a non-Windows host fails.
- [ ] **Step 2:** `vp test run apps/server/src/workspace/NativeFolderDialog.test.ts` fails.
- [ ] **Step 3: Implement.** Run `powershell.exe -NoProfile -STA`, force UTF-8 output, and pass `initialPath` in an environment variable, never inside the script text.
- [ ] **Step 4: Wire the RPC.** The handler fails with `FilesystemPickFolderError` unless `isSameMachineRequest` is true for the connection's upgrade request.
- [ ] **Step 5:** Tests and `vp run check` on changed files pass.
- [ ] **Step 6:** Commit.

### Task 2: Button

**Files:**

- Modify: `packages/client-runtime/src/state/filesystem.ts` (`pickFolder` via `createEnvironmentRpcCommand`)
- Modify: `apps/web/src/components/CommandPalette.tsx` (`canOpenProjectFromFileManager`, `handleOpenProjectFromFileManager`, footer label)
- Test: `apps/web/src/components/CommandPalette.composition.browser.test.tsx`

**Interfaces:**

- Consumes: the RPC from Task 1.

- [ ] **Step 1: Write failing browser tests** with no `window.desktopBridge`:
  - Hostname `localhost`, primary environment on Windows: `Choose folder` is shown; choosing `C:\demo` follows the same path as the desktop picker.
  - Other hostname, non-primary environment, or non-Windows server: no button.
  - Cancel (`null`) and a result arriving after the palette closed change nothing.
- [ ] **Step 2:** `vp test run apps/web/src/components/CommandPalette.composition.browser.test.tsx` fails.
- [ ] **Step 3: Implement.** Keep the desktop branch as is; add the server branch and show an error toast when the RPC fails.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** `vp run i18n:generate` in `apps/web`, translate the new message, `vp run i18n:check` at the root passes.
- [ ] **Step 6:** Walk the flow in the running app on Windows with `test-t3-app`.
- [ ] **Step 7:** Commit.
