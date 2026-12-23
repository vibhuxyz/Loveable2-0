import { useRef, useState } from "react";

export function usePromptBox(initialDescription = "") {
  const [description, setDescription] = useState(initialDescription);
  const field = useRef<HTMLTextAreaElement>(null);
  function choose(idea: string) {
    setDescription(idea);
    field.current?.focus();
  }
  return { description, setDescription, field, choose };
}
