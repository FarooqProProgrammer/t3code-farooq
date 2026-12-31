import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";

import * as ProcessRunner from "../processRunner.ts";
import { pickFolder } from "./NativeFolderDialog.ts";

const output = (stdout: string): ProcessRunner.ProcessRunOutput => ({
  stdout,
  stderr: "",
  code: 0 as ProcessRunner.ProcessRunOutput["code"],
  timedOut: false,
  stdoutTruncated: false,
  stderrTruncated: false,
  stdoutInvalidUtf8: false,
  stderrInvalidUtf8: false,
});

const onWindows = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
  run: ProcessRunner.ProcessRunner["Service"]["run"],
) =>
  effect.pipe(
    Effect.provideService(ProcessRunner.ProcessRunner, { run }),
    Effect.provideService(HostProcess.Platform, "win32"),
    Effect.provideService(HostProcess.Environment, {}),
  );

it.layer(NodeServices.layer)("pickFolder", (it) => {
  it.effect("returns the chosen folder and keeps the start folder out of the script", () =>
    Effect.gen(function* () {
      const inputs: Array<ProcessRunner.ProcessRunInput> = [];
      const chosen = "C:\\My Work\\پروجیکٹ's";

      const path = yield* onWindows(pickFolder({ initialPath: 'C:\\a "b"' }), (input) =>
        Effect.sync(() => {
          inputs.push(input);
          return output(chosen);
        }),
      );

      assert.equal(path, chosen);
      assert.equal(inputs[0]?.env?.T3_INITIAL_PATH, 'C:\\a "b"');
      assert.notInclude(inputs[0]?.args.join(" ") ?? "", 'a "b"');
      assert.include(inputs[0]?.args ?? [], "-STA");
      assert.equal(inputs[0]?.timeout, "5 minutes");
    }),
  );

  it.effect("starts in the home folder for a ~ path", () =>
    Effect.gen(function* () {
      let start: string | undefined;
      yield* onWindows(pickFolder({ initialPath: "~" }), (input) =>
        Effect.sync(() => {
          start = input.env?.T3_INITIAL_PATH;
          return output("");
        }),
      ).pipe(Effect.provideService(HostProcess.HomeDirectory, "C:\\Users\\someone"));

      assert.equal(start, "C:\\Users\\someone");
    }),
  );

  it.effect("returns null when the dialog is cancelled", () =>
    Effect.gen(function* () {
      assert.isNull(yield* onWindows(pickFolder({}), () => Effect.succeed(output(""))));
    }),
  );

  it.effect("refuses a second dialog while one is open", () =>
    Effect.gen(function* () {
      const opened = yield* Deferred.make<void>();
      const run = () => Deferred.succeed(opened, undefined).pipe(Effect.andThen(Effect.never));
      const first = yield* onWindows(pickFolder({}), run).pipe(Effect.forkChild);
      yield* Deferred.await(opened);

      const error = yield* onWindows(pickFolder({}), run).pipe(Effect.flip);

      assert.include(error.message, "already open");
      yield* Fiber.interrupt(first);
    }),
  );

  it.effect("fails off Windows", () =>
    Effect.gen(function* () {
      const error = yield* onWindows(
        pickFolder({}).pipe(Effect.provideService(HostProcess.Platform, "linux")),
        () => Effect.succeed(output("")),
      ).pipe(Effect.flip);

      assert.include(error.message, "Windows");
    }),
  );
});
