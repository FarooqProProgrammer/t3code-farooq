import type { ServerProviderSkill } from "@t3tools/contracts/server";
import { matchSkillMentions } from "@t3tools/shared/composerInlineTokens";
import { directoryCandidateNames } from "@t3tools/shared/directoryEntries";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Stream from "effect/Stream";

import { FRONTMATTER_PATTERN, parseSkillFrontmatter } from "./ClaudeSkills.ts";

const MAX_SKILLS_PER_FOLDER = 200;
const MAX_SKILL_BYTES = 64 * 1024;
const CONCURRENCY = 16;

/** Adds the shared skills whose name the provider does not list itself. */
export function withSharedSkills(
  native: ReadonlyArray<ServerProviderSkill>,
  shared: ReadonlyArray<ServerProviderSkill>,
): ReadonlyArray<ServerProviderSkill> {
  const names = new Set(native.map((skill) => skill.name));
  return [...native, ...shared.filter((skill) => !names.has(skill.name))];
}

/** Skills in `.agents/skills` and `.claude/skills`, the project's ahead of the home folder's. */
export const discoverSharedSkills = Effect.fn("discoverSharedSkills")(function* (input: {
  readonly home: string;
  readonly cwd: string | null;
}) {
  const fileSystem = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const { parse } = yield* Effect.promise(() => import("yaml"));
  const roots = [
    ...(input.cwd === null ? [] : [{ base: input.cwd, scope: "project" }]),
    { base: input.home, scope: "user" },
  ].flatMap(({ base, scope }) =>
    [".agents", ".claude"].map((folder) => ({
      directory: path.join(base, folder, "skills"),
      scope,
    })),
  );

  const listings = yield* Effect.forEach(roots, ({ directory, scope }) =>
    fileSystem.readDirectoryEntries(directory).pipe(
      Effect.map(directoryCandidateNames),
      Effect.orElseSucceed((): ReadonlyArray<string> => []),
      Effect.map((names) =>
        [...names]
          .sort()
          // Only a name the composer can mention whole can be picked.
          .filter((name) => matchSkillMentions(`$${name}`)[0]?.name === name)
          .slice(0, MAX_SKILLS_PER_FOLDER)
          .map((name) => ({ name, scope, path: path.join(directory, name, "SKILL.md") })),
      ),
    ),
  );

  const skills = yield* Effect.forEach(
    listings.flat(),
    Effect.fnUntraced(function* (file) {
      const contents = yield* fileSystem.stream(file.path, { bytesToRead: MAX_SKILL_BYTES }).pipe(
        Stream.decodeText(),
        Stream.mkString,
        Effect.orElseSucceed(() => undefined),
      );
      if (contents === undefined) return undefined;
      const match = FRONTMATTER_PATTERN.exec(contents);
      const frontmatter = match ? parseSkillFrontmatter(match[1] ?? "", parse) : undefined;
      if (frontmatter?.kind === "malformed") return undefined;
      const parsed = frontmatter?.kind === "parsed" ? frontmatter : undefined;
      if (parsed?.userInvocable === false) return undefined;
      return {
        name: file.name,
        path: file.path,
        ...(parsed?.description ? { description: parsed.description } : {}),
        enabled: true,
        scope: file.scope,
        external: true,
      } satisfies ServerProviderSkill;
    }),
    { concurrency: CONCURRENCY },
  );

  const byName = new Map<string, ServerProviderSkill>();
  for (const skill of skills) {
    if (skill && !byName.has(skill.name)) byName.set(skill.name, skill);
  }
  return [...byName.values()];
});
