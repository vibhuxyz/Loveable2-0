import { useState } from "react";
import { Check, Copy, Pencil, RotateCcw } from "lucide-react";
import { VersionSwitcher } from "./VersionSwitcher";
import type { VersionInfo } from "./apply-version-view";

const COPIED_RESET_MS = 1500;
const ICON_BUTTON_CLASS =
  "grid size-6 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-foreground";

export interface UserMessageControls {
  readonly version: VersionInfo | null;
  readonly canModify: boolean;
  readonly errorMessage: string | null;
  readonly onSelectVersion: (seq: number) => void;
  readonly onResend: () => void;
  readonly onEdit: () => void;
}

export function UserMessageActions({ content, controls }: { content: string; controls: UserMessageControls }) {
  const [isCopied, setIsCopied] = useState(false);

  const copy = () => {
    void navigator.clipboard.writeText(content).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), COPIED_RESET_MS);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1">
        {controls.version && <VersionSwitcher info={controls.version} onSelect={controls.onSelectVersion} />}
        <button type="button" aria-label="Copy message" title="Copy" onClick={copy} className={ICON_BUTTON_CLASS}>
          {isCopied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
        {controls.canModify && (
          <>
            <button type="button" aria-label="Resend message" title="Resend" onClick={controls.onResend} className={ICON_BUTTON_CLASS}>
              <RotateCcw className="size-3.5" />
            </button>
            <button type="button" aria-label="Edit message" title="Edit" onClick={controls.onEdit} className={ICON_BUTTON_CLASS}>
              <Pencil className="size-3.5" />
            </button>
          </>
        )}
      </div>
      {controls.errorMessage && <p className="text-[11px] text-danger">{controls.errorMessage}</p>}
    </div>
  );
}
