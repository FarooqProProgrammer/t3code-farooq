import { FilesystemPickFolderError } from "@t3tools/contracts/filesystem";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Semaphore from "effect/Semaphore";

import * as ProcessRunner from "../processRunner.ts";

// The start folder arrives in the environment, so no path is ever part of the script.
const SCRIPT = [
  "[Console]::OutputEncoding = [Text.Encoding]::UTF8",
  "Add-Type -AssemblyName System.Windows.Forms",
  "$owner = New-Object System.Windows.Forms.Form -Property @{ TopMost = $true }",
  "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog",
  "if ($env:T3_INITIAL_PATH) { $dialog.SelectedPath = $env:T3_INITIAL_PATH }",
  "if ($dialog.ShowDialog($owner) -eq 'OK') { [Console]::Out.Write($dialog.SelectedPath) }",
].join("; ");

const oneDialog = Semaphore.makeUnsafe(1);

/** Opens the Windows folder dialog on this computer; `null` when it is cancelled. */
export const pickFolder = Effect.fn("NativeFolderDialog.pickFolder")(function* (input: {
  readonly initialPath?: string | undefined;
}) {
  if ((yield* HostProcess.Platform) !== "win32") {
    return yield* new FilesystemPickFolderError({
      message: "The folder dialog is only available on Windows.",
    });
  }
  const processRunner = yield* ProcessRunner.ProcessRunner;
  const environment = yield* HostProcess.Environment;
  const home = yield* HostProcess.HomeDirectory;
  const initialPath = expandHomePath(input.initialPath ?? "", home);
  const result = yield* processRunner
    .run({
      command: "powershell.exe",
      args: ["-NoProfile", "-STA", "-Command", SCRIPT],
      env: { ...environment, T3_INITIAL_PATH: initialPath },
      timeout: "5 minutes",
    })
    .pipe(
      Effect.mapError(
        (cause) =>
          new FilesystemPickFolderError({ message: "Could not open the folder dialog.", cause }),
      ),
      oneDialog.withPermitsIfAvailable(1),
    );
  if (Option.isNone(result)) {
    return yield* new FilesystemPickFolderError({ message: "A folder dialog is already open." });
  }
  if (result.value.code !== 0) {
    return yield* new FilesystemPickFolderError({ message: "The folder dialog failed." });
  }
  return result.value.stdout.trim() || null;
});
