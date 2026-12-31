import { useState } from "react";
import {
  MAX_SAVED_PROMPT_NAME_CHARS,
  MAX_SAVED_PROMPT_TEXT_CHARS,
  MAX_SAVED_PROMPTS,
  type SavedPrompt,
} from "@t3tools/contracts/settings";
import { useGT } from "gt-react";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";

import { ensureLocalApi } from "../../localApi";
import { randomUUID } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { SettingsRow } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";
import {
  useScopedSettings,
  useScopedSettingsMixed,
  useUpdateScopedSettings,
} from "./useScopedSettings";

export function SavedPromptsRow() {
  const gt = useGT();
  const searchableSetting = useSearchableSetting();
  const saved = useScopedSettings().savedPrompts;
  // Saving writes the whole list, so editing differing servers together would replace their prompts.
  const mixed = useScopedSettingsMixed(["savedPrompts"]);
  const updateSettings = useUpdateScopedSettings();
  const [draft, setDraft] = useState<SavedPrompt | null>(null);

  const save = (savedPrompts: ReadonlyArray<SavedPrompt>, onFailed?: () => void) =>
    updateSettings({ savedPrompts }, onFailed ? { onFailed } : undefined);

  const submit = (next: SavedPrompt) => {
    const prompt = { ...next, name: next.name.trim() };
    setDraft(null);
    save(
      saved.some((entry) => entry.id === prompt.id)
        ? saved.map((entry) => (entry.id === prompt.id ? prompt : entry))
        : [...saved, prompt],
      // Keeps what was typed when the server rejects the save.
      () => setDraft(next),
    );
  };

  const remove = async (prompt: SavedPrompt) => {
    const confirmed = await ensureLocalApi().dialogs.confirm(
      gt`Delete the saved prompt "${{ name: prompt.name }}"?`,
      { variant: "destructive" },
    );
    if (confirmed) save(saved.filter((entry) => entry.id !== prompt.id));
  };

  const editor = draft && (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit(draft);
      }}
    >
      <Input
        autoFocus
        aria-label={gt`Prompt name`}
        placeholder={gt`Name`}
        maxLength={MAX_SAVED_PROMPT_NAME_CHARS}
        value={draft.name}
        onChange={(event) => setDraft({ ...draft, name: event.target.value })}
      />
      <Textarea
        aria-label={gt`Prompt text`}
        placeholder={gt`Text to insert`}
        maxLength={MAX_SAVED_PROMPT_TEXT_CHARS}
        value={draft.text}
        onChange={(event) => setDraft({ ...draft, text: event.target.value })}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>
          {gt`Cancel`}
        </Button>
        <Button type="submit" size="sm" disabled={!draft.name.trim() || !draft.text.trim()}>
          {gt`Save`}
        </Button>
      </div>
    </form>
  );
  const editingNew = draft !== null && !saved.some((entry) => entry.id === draft.id);

  return (
    <SettingsRow
      serverScoped
      settingKeys={["savedPrompts"]}
      {...searchableSetting("saved-prompts")}
      description={gt`Messages you reuse. Type / in the message box to insert one.`}
    >
      {mixed ? (
        <p className="pt-3 pb-2 text-xs text-muted-foreground">
          {gt`These environments have different prompts. Select one environment to edit them.`}
        </p>
      ) : (
        <div className="flex flex-col gap-2 pt-3 pb-2">
          {saved.map((prompt) =>
            draft?.id === prompt.id ? (
              <div key={prompt.id}>{editor}</div>
            ) : (
              <div key={prompt.id} className="flex items-center gap-2">
                <span dir="auto" className="max-w-[40%] shrink-0 truncate text-sm font-medium">
                  {prompt.name}
                </span>
                <span dir="auto" className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                  {prompt.text}
                </span>
                <Button
                  variant="ghost-muted"
                  size="icon-sm"
                  aria-label={gt`Edit ${{ name: prompt.name }}`}
                  onClick={() => setDraft(prompt)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost-muted"
                  size="icon-sm"
                  aria-label={gt`Delete ${{ name: prompt.name }}`}
                  onClick={() => void remove(prompt)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            ),
          )}
          {editingNew ? (
            editor
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              disabled={saved.length >= MAX_SAVED_PROMPTS}
              onClick={() => setDraft({ id: randomUUID(), name: "", text: "" })}
            >
              <PlusIcon />
              {gt`Add prompt`}
            </Button>
          )}
        </div>
      )}
    </SettingsRow>
  );
}
