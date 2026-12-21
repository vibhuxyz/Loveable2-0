import type { MouseEvent } from "react";
import { cn } from "@/shared/lib/cn";
import { authApi } from "../api/authApi";
import { PROVIDER_LABELS } from "../constants";
import { useOAuthProviders } from "../hooks/useOAuthProviders";
import { OAUTH_PROVIDERS, type OAuthProvider } from "../schemas/authSchemas";

const PROVIDER_ICONS = { google: "/auth/google.svg", github: "/auth/github.svg" } as const satisfies Record<OAuthProvider, string>;

interface SocialButtonsProps {
  readonly canProceed: boolean;
  readonly onBlocked: () => void;
}

function ProviderLink({ provider, isEnabled, canProceed, onBlocked }: SocialButtonsProps & { provider: OAuthProvider; isEnabled: boolean }) {
  const label = `Continue with ${PROVIDER_LABELS[provider]}`;
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (canProceed && isEnabled) return;
    event.preventDefault();
    if (!canProceed) onBlocked();
  };

  return (
    <a
      href={authApi.oauthStartUrl(provider)}
      onClick={onClick}
      aria-disabled={!isEnabled || undefined}
      title={isEnabled ? undefined : `${PROVIDER_LABELS[provider]} sign-in isn't set up yet`}
      className={cn(
        "flex h-12 items-center justify-center gap-2.5 rounded-xl border border-border bg-surface text-sm font-medium text-foreground transition-colors hover:bg-surface-3",
        !isEnabled && "cursor-not-allowed text-foreground-secondary hover:bg-surface [&_img]:opacity-65",
      )}
    >
      <img src={PROVIDER_ICONS[provider]} alt="" width={18} height={18} />
      {label}
    </a>
  );
}

export function SocialButtons({ canProceed, onBlocked }: SocialButtonsProps) {
  const providers = useOAuthProviders();
  return (
    <div className="flex flex-col gap-3">
      {OAUTH_PROVIDERS.map((provider) => (
        <ProviderLink
          key={provider}
          provider={provider}
          isEnabled={providers.data?.has(provider) ?? false}
          canProceed={canProceed}
          onBlocked={onBlocked}
        />
      ))}
    </div>
  );
}
