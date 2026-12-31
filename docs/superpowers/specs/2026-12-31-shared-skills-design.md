# Skills from `.agents` and `.claude` for every provider

Status: approved.

## Intent

Skills the user keeps in `.agents/skills` or `.claude/skills` show up and work
with Claude, Codex and Antigravity alike.

## Goals

- Four places are read: `~/.agents/skills`, `~/.claude/skills`, and the same two
  inside the project.
- A skill the provider already lists keeps the provider's own entry and behavior.
- Otherwise it is added to the list. Picking it tells the provider to follow the
  instructions in that `SKILL.md`.
- One entry per name: the provider's own first, then project over global, then
  `.agents` over `.claude`.

## Non-goals

- Writing, linking or copying anything in the user's folders.
- The model using an added skill on its own. Only the user picking it does.
- Plugin skills from the other provider.

## Constraints

- Sending a message does no new disk reads; it uses the lists already scanned.
- A broken or unreadable skill is skipped without failing the list.
- At most 200 skills per folder and 64 KiB read per `SKILL.md`.
- The stored and displayed message is unchanged. Only what the provider receives
  carries the file path.
- Remote clients get the same list: the server reads its own machine's folders.

## Approaches

1. **The app reads the folders itself (chosen).** Nothing is written to disk.
   Added skills only run when picked.
2. Link the folders into each other. Providers would use them natively, but the
   app would write into the home folder and repositories, and Windows links can
   need permission.
