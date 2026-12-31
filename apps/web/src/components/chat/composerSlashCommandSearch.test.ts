import { describe, expect, it } from "vite-plus/test";

import type { ComposerCommandItem } from "./ComposerCommandMenu";
import {
  searchSlashCommandItems,
  slashCommandItemsForPromptPosition,
} from "./composerSlashCommandSearch";

const command = {
  id: "slash:model",
  type: "slash-command",
  command: "model",
  label: "/model",
  description: "Switch model",
} satisfies ComposerCommandItem;

const saved = {
  id: "saved-prompt:1",
  type: "saved-prompt",
  prompt: { id: "1", name: "Review checklist", text: "Check the tests and the docs." },
  label: "Review checklist",
  description: "Check the tests and the docs.",
} satisfies ComposerCommandItem;

describe("saved prompts in the slash menu", () => {
  it("stay available in the middle of a message", () => {
    expect(slashCommandItemsForPromptPosition([command, saved], false)).toEqual([command, saved]);
  });

  it("are found by name or text and listed after commands when nothing is typed", () => {
    expect(searchSlashCommandItems([command, saved], "")).toEqual([command, saved]);
    expect(searchSlashCommandItems([command, saved], "review")).toEqual([saved]);
    expect(searchSlashCommandItems([command, saved], "docs")).toEqual([saved]);
  });
});
