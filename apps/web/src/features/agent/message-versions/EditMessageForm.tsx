import { useState, type KeyboardEvent } from "react";
import { Button } from "@/shared/components/ui/Button";

export function EditMessageForm({
  initialText,
  onSubmit,
  onCancel,
}: {
  initialText: string;
  onSubmit: (text: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(initialText);
  const trimmed = text.trim();

  const submit = () => {
    if (trimmed) onSubmit(trimmed);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape") onCancel();
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit();
  };

  return (
    <div className="flex w-full flex-col gap-2">
      <textarea
        autoFocus
        aria-label="Edit your message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        rows={Math.min(10, Math.max(3, text.split("\n").length))}
        className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2 text-[13px] leading-relaxed text-foreground outline-none focus:border-lime"
      />
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" disabled={!trimmed} onClick={submit}>Send</Button>
      </div>
    </div>
  );
}
