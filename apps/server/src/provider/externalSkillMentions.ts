import type { ServerProviderSkill } from "@t3tools/contracts/server";
import { matchSkillMentions } from "@t3tools/shared/composerInlineTokens";

/** `input` with its message annotated from the skills listed for this folder. */
export function annotateTurnSkills<
  Input extends {
    readonly message: { readonly text: string };
    readonly inlineContextLength?: number | undefined;
  },
>(
  input: Input,
  providers: ReadonlyArray<{
    readonly instanceId: string;
    readonly skills: ReadonlyArray<ServerProviderSkill>;
    readonly workspaceSnapshots?:
      | ReadonlyArray<{
          readonly cwd: string;
          readonly skills: ReadonlyArray<ServerProviderSkill>;
        }>
      | undefined;
  }>,
  instanceId: string,
  cwd: string | null | undefined,
): Input {
  const provider = providers.find((candidate) => candidate.instanceId === instanceId);
  const skills =
    provider?.workspaceSnapshots?.find((snapshot) => snapshot.cwd === cwd)?.skills ??
    provider?.skills;
  if (skills === undefined) return input;
  const text = annotateExternalSkills(input.message.text, skills, input.inlineContextLength);
  return text === input.message.text ? input : { ...input, message: { ...input.message, text } };
}

/**
 * A provider cannot load a skill from a folder it does not read, so the prompt
 * names the file. Mentions before `mentionsFrom`, such as handoff history, stay plain.
 */
export function annotateExternalSkills(
  text: string,
  skills: ReadonlyArray<ServerProviderSkill>,
  mentionsFrom = 0,
): string {
  const external = new Map(
    skills.flatMap((skill) => (skill.external && skill.enabled ? [[skill.name, skill.path]] : [])),
  );
  if (external.size === 0) return text;
  const recent = text.slice(mentionsFrom);
  let result = text.slice(0, mentionsFrom);
  let cursor = 0;
  for (const { name, end } of matchSkillMentions(recent)) {
    const path = external.get(name);
    if (path === undefined) continue;
    external.delete(name);
    result += `${recent.slice(cursor, end)} [The user invoked this skill. Follow the instructions at: ${path}]`;
    cursor = end;
  }
  return result + recent.slice(cursor);
}
