import { X } from "lucide-react";
import { BrandMark } from "@/shared/components/brand";
import { useAuthOverlay } from "../hooks/useAuthOverlay";
import type { CredentialsMode } from "../hooks/useCredentialsAuth";
import type { OAuthReturnStatus } from "../hooks/useOAuthReturn";
import { AuthPanel } from "./AuthPanel";
import { AuthShowcase } from "./AuthShowcase";

interface AuthPageProps {
  readonly initialMode: CredentialsMode;
  readonly oauthStatus: OAuthReturnStatus;
  readonly onClose: () => void;
}

export function AuthPage({ initialMode, oauthStatus, onClose }: AuthPageProps) {
  useAuthOverlay(onClose);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background-deep bg-grid-soft p-3 sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full border border-border bg-surface text-foreground-secondary hover:text-foreground"
      >
        <X className="size-4" aria-hidden />
      </button>
      <div className="grid h-[min(760px,calc(100dvh-24px))] w-full max-w-295 overflow-hidden rounded-[28px] border border-border bg-surface shadow-2xl shadow-black/50 lg:grid-cols-2">
        <AuthShowcase />
        <div className="relative flex items-center justify-center overflow-y-auto bg-background bg-grid-soft px-6 py-10">
          <BrandMark className="absolute top-6 left-6 size-8" />
          <AuthPanel initialMode={initialMode} oauthStatus={oauthStatus} />
        </div>
      </div>
    </div>
  );
}
