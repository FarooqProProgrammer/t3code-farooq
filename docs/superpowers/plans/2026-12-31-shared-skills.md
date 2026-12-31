# Shared Skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every provider lists and runs skills from `.agents/skills` and `.claude/skills`, global and project.

**Architecture:** One scanner adds missing skills, marked `external`, to the provider lists in `ProviderRegistry`. When a message names an external skill, the text sent to the provider gets the skill's file path; adapters do not change.

**Tech Stack:** TypeScript, Effect, `yaml`, Vitest through `vp`.

**Spec:** `docs/superpowers/specs/2026-12-31-shared-skills-design.md`

## Global Constraints

- Nothing is written to the user's skill folders.
- No new disk reads on message send.
- 200 skills per folder, 64 KiB per `SKILL.md`; broken skills are skipped.
- Precedence: provider's own, then project over global, then `.agents` over `.claude`.
- The stored message is unchanged.
- Commit only if the user asked.

## Review Focus

- `~/.claude/skills` or a skill folder is a symlink or junction: it is followed (Task 1).
- Project folder is the home folder: each skill appears once (Task 1).
- Claude instance with its own config directory: its native list still wins; `~/.claude/skills` entries are added by name only if missing (Task 2).
- A skill name inside a code block: no path is added (Task 3).
- Inline handoff history mentions a skill: no path is added there (Task 3).

---

### Task 1: Scanner

**Files:**

- Create: `apps/server/src/provider/Drivers/SharedSkills.ts`, `SharedSkills.test.ts`
- Modify: `apps/server/src/provider/Drivers/skillFrontmatter.ts`, `ClaudeSkills.ts` (move `SkillFrontmatter` and `parseSkillFrontmatter` to `skillFrontmatter.ts` and export them)
- Modify: `packages/contracts/src/server.ts` (`ServerProviderSkill` gains `external: Schema.optional(Schema.Boolean)`)

**Interfaces:**

- Produces: `discoverSharedSkills(input: { home: string; cwd: string | null })`, an Effect of `ReadonlyArray<ServerProviderSkill>` with `external: true`, `enabled: true`, `scope: "user" | "project"`
- Produces: `withSharedSkills(native: ReadonlyArray<ServerProviderSkill>, shared: ReadonlyArray<ServerProviderSkill>): ReadonlyArray<ServerProviderSkill>`

- [ ] **Step 1: Write failing tests** on a temp directory:
  - `reads all four folders`: one skill in each, four results.
  - `project beats global, .agents beats .claude`: same name everywhere, one result whose `path` is `<cwd>/.agents/skills/<name>/SKILL.md`.
  - `skips broken frontmatter`: the good sibling is still returned.
  - `follows a linked skill folder` (junction on Windows).
  - `home as cwd lists each once`.
  - `native wins`: `withSharedSkills([native "a"], [shared "a", shared "b"])` gives native `a` and external `b`.
- [ ] **Step 2:** `vp test run apps/server/src/provider/Drivers/SharedSkills.test.ts` fails (module missing).
- [ ] **Step 3: Implement.** Skill name is the folder name; keep only names that `matchSkillMentions("$" + name)` returns whole. Skip `userInvocable: false`.
- [ ] **Step 4:** Run the same command, plus `ClaudeSkills.test.ts`. Both pass.
- [ ] **Step 5:** Commit.

### Task 2: List them

**Files:**

- Modify: `apps/server/src/provider/ProviderRegistry.ts` (`syncProvider` for global skills, `refreshWorkspaceSnapshot` for project skills)
- Test: `apps/server/src/provider/ProviderRegistry.test.ts`

**Interfaces:**

- Consumes: Task 1.
- Produces: `provider.skills` and `provider.workspaceSnapshots[].skills` include external entries.

- [ ] **Step 1: Write failing tests:** a fake instance with skill `a` and a temp home with `a` and `b` publishes `a` (not external) and `b` (external); a workspace refresh also adds the project's skill; publishing twice gives no duplicates.
- [ ] **Step 2:** `vp test run apps/server/src/provider/ProviderRegistry.test.ts` fails.
- [ ] **Step 3: Implement** with `withSharedSkills`. Merge from a fresh native list, never from an already merged one, so a deleted skill disappears.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Commit.

### Task 3: Run them

**Files:**

- Create: `apps/server/src/provider/externalSkillMentions.ts`, `externalSkillMentions.test.ts`
- Modify: `apps/server/src/orchestration-v2/ProviderTurnStartService.ts` (at `session.startTurn`), `ProviderTurnControlService.ts` (at `.steerTurn`)

**Interfaces:**

- Produces: `annotateExternalSkills(text: string, skills: ReadonlyArray<ServerProviderSkill>, mentionsFrom?: number): string`

- [ ] **Step 1: Write failing tests:**
  - `use $review now` with external `review` at `/s/SKILL.md` gives `use $review [The user invoked this skill. Follow the instructions at: /s/SKILL.md] now`.
  - Native skill, unknown name, or mention inside a code block: text unchanged.
  - Mention before `mentionsFrom`: unchanged.
  - Same skill twice: one note.
- [ ] **Step 2:** `vp test run apps/server/src/provider/externalSkillMentions.test.ts` fails.
- [ ] **Step 3: Implement** on `matchSkillMentions`.
- [ ] **Step 4: Wire** both call sites: take skills from `ProviderRegistry.getProviders` for the instance (the cwd's workspace snapshot, else `provider.skills`), pass `inlineContextLength` as `mentionsFrom`, and change only the message handed to the provider.
- [ ] **Step 5:** Run the new tests and both services' existing tests. `vp run check` on changed files passes.
- [ ] **Step 6:** Commit.

### Task 4: Verify in the app

- [ ] With a `.agents`-only skill, pick it in a Claude thread; with a `.claude`-only skill, in a Codex thread. The reply follows the skill. Use the `test-t3-app` skill and the cheapest model.
