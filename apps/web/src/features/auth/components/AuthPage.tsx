import { X } from "lucide-react";
import { BrandMark } from "@/shared/components/brand";
import { useAuthOverlay } from "../hooks/useAuthOverlay";
import type { CredentialsMode } from "../hooks/useCredentialsAuth";
import type { OAuthReturnStatus } from "../hooks/useOAuthReturn";
import { AuthPanel } from "./AuthPanel";
import { AuthShowcase } from "./AuthShowcase";

interface AuthPageProps {
  readonly mode: CredentialsMode;
  readonly onModeChange: (mode: CredentialsMode) => void;
  readonly oauthStatus: OAuthReturnStatus;
  readonly onClose: () => void;
}

export function AuthPage({ mode, onModeChange, oauthStatus, onClose }: AuthPageProps) {
  useAuthOverlay(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-3 backdrop-blur-sm sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full border border-border bg-surface text-foreground-secondary hover:text-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
      <div className="grid h-[min(760px,calc(100dvh-24px))] w-full max-w-lg grid-rows-1 overflow-hidden rounded-[28px] border border-border bg-surface shadow-2xl shadow-black/50 lg:max-w-295 lg:grid-cols-2">
        <AuthShowcase />
        <div className="flex flex-col items-center overflow-y-auto bg-background bg-radial-[ellipse_at_top] from-brand-via/10 to-transparent to-60% px-5 py-14 sm:px-10">
          <BrandMark className="mt-auto mb-6 size-12 shrink-0 shadow-lg shadow-brand-via/20" />
          <div className="mb-auto w-full max-w-100">
            <AuthPanel mode={mode} onModeChange={onModeChange} oauthStatus={oauthStatus} />
          </div>
        </div>
      </div>
    </div>
  );
}
