import { assert, it } from "@effect/vitest";

import { annotateExternalSkills, annotateTurnSkills } from "./externalSkillMentions.ts";

const skills = [
  { name: "review", path: "/s/SKILL.md", enabled: true, external: true },
  { name: "native", path: "/n/SKILL.md", enabled: true },
];
const note = "[The user invoked this skill. Follow the instructions at: /s/SKILL.md]";

it("adds the skill file after an external skill mention", () => {
  assert.equal(annotateExternalSkills("use $review now", skills), `use $review ${note} now`);
});

it("leaves native skills, unknown names and code alone", () => {
  const text = "$native $other `$review`";
  assert.equal(annotateExternalSkills(text, skills), text);
});

it("leaves mentions in history before the offset alone", () => {
  const history = "$review earlier\n";
  assert.equal(
    annotateExternalSkills(`${history}$review`, skills, history.length),
    `${history}$review ${note}`,
  );
});

it("annotates a turn with the skills of its folder", () => {
  const providers = [
    {
      instanceId: "claude",
      skills: [],
      workspaceSnapshots: [{ cwd: "/project", skills }],
    },
  ];
  const input = { threadId: "t", message: { messageId: "m", text: "$review" } };
  const turn = (cwd: string) => annotateTurnSkills(input, providers, "claude", cwd);

  assert.deepEqual(turn("/project"), {
    threadId: "t",
    message: { messageId: "m", text: `$review ${note}` },
  });
  assert.strictEqual(turn("/elsewhere"), input);
});

it("adds one note for a skill named twice", () => {
  assert.equal(
    annotateExternalSkills("$review and $review", skills),
    `$review ${note} and $review`,
  );
});
