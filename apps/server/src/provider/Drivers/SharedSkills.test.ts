// oxlint-disable effecttsgo/node-builtin-import -- a directory junction needs no Windows privilege
import * as NodeFSP from "node:fs/promises";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

import { discoverSharedSkills, withSharedSkills } from "./SharedSkills.ts";

const writeSkill = Effect.fn(function* (
  base: string,
  folder: ".agents" | ".claude",
  name: string,
  contents = `---\ndescription: ${name} skill.\n---\n`,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = path.join(base, folder, "skills", name);
  yield* fs.makeDirectory(directory, { recursive: true });
  yield* fs.writeFileString(path.join(directory, "SKILL.md"), contents);
});

const makeDirectories = Effect.fn(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "t3-shared-skills-" });
  return { home: path.join(root, "home"), cwd: path.join(root, "project") };
});

it.layer(NodeServices.layer)("discoverSharedSkills", (it) => {
  it.effect("reads all four folders", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const { home, cwd } = yield* makeDirectories();
      yield* writeSkill(home, ".agents", "a");
      yield* writeSkill(home, ".claude", "b");
      yield* writeSkill(cwd, ".agents", "c");
      yield* writeSkill(cwd, ".claude", "d");

      const skills = yield* discoverSharedSkills({ home, cwd });

      assert.deepEqual(skills.map((skill) => [skill.name, skill.scope]).sort(), [
        ["a", "user"],
        ["b", "user"],
        ["c", "project"],
        ["d", "project"],
      ]);
      assert.deepEqual(
        skills.find((skill) => skill.name === "a"),
        {
          name: "a",
          path: path.join(home, ".agents", "skills", "a", "SKILL.md"),
          description: "a skill.",
          enabled: true,
          scope: "user",
          external: true,
        },
      );
    }),
  );

  it.effect("prefers project over global and .agents over .claude", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const { home, cwd } = yield* makeDirectories();
      for (const base of [home, cwd]) {
        yield* writeSkill(base, ".claude", "same");
        yield* writeSkill(base, ".agents", "same");
      }

      const skills = yield* discoverSharedSkills({ home, cwd });

      assert.deepEqual(
        skills.map((skill) => skill.path),
        [path.join(cwd, ".agents", "skills", "same", "SKILL.md")],
      );
    }),
  );

  it.effect("skips broken and agent-only skills", () =>
    Effect.gen(function* () {
      const { home } = yield* makeDirectories();
      yield* writeSkill(home, ".agents", "broken", "---\n[\n---\n");
      yield* writeSkill(home, ".agents", "hidden", "---\nuser-invocable: false\n---\n");
      yield* writeSkill(home, ".agents", "not mentionable");
      yield* writeSkill(home, ".agents", "good", "# No frontmatter");

      const skills = yield* discoverSharedSkills({ home, cwd: null });

      assert.deepEqual(
        skills.map((skill) => skill.name),
        ["good"],
      );
    }),
  );

  it.effect("follows a linked skill folder", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const { home, cwd } = yield* makeDirectories();
      yield* writeSkill(cwd, ".agents", "linked");
      yield* fs.makeDirectory(path.join(home, ".claude", "skills"), { recursive: true });
      yield* Effect.promise(() =>
        NodeFSP.symlink(
          path.join(cwd, ".agents", "skills", "linked"),
          path.join(home, ".claude", "skills", "linked"),
          "junction",
        ),
      );

      const skills = yield* discoverSharedSkills({ home, cwd: null });

      assert.deepEqual(
        skills.map((skill) => skill.name),
        ["linked"],
      );
    }),
  );

  it.effect("lists each skill once when the project is the home folder", () =>
    Effect.gen(function* () {
      const { home } = yield* makeDirectories();
      yield* writeSkill(home, ".agents", "once");

      const skills = yield* discoverSharedSkills({ home, cwd: home });

      assert.equal(skills.length, 1);
    }),
  );

  it.effect("keeps the provider's own skill over a shared one", () =>
    Effect.sync(() => {
      const native = { name: "a", path: "/native/a", enabled: true };
      const shared = [
        { name: "a", path: "/shared/a", enabled: true, external: true },
        { name: "b", path: "/shared/b", enabled: true, external: true },
      ];

      assert.deepEqual(withSharedSkills([native], shared), [native, shared[1]!]);
    }),
  );
});
