import { useRef, useState } from "react";
import { MODES } from "./ideas";

interface InitialPrompt {
  mode: typeof MODES[number];
  description: string;
}

export function usePromptBox(initial?: InitialPrompt) {
  const [mode, setMode] = useState(initial?.mode ?? MODES[0]);
  const [description, setDescription] = useState(initial?.description ?? "");
  const field = useRef<HTMLTextAreaElement>(null);
  function choose(idea: string) {
    setDescription(idea);
    field.current?.focus();
  }
  return { mode, setMode, description, setDescription, field, choose };
}
