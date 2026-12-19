import type { CommunityApp } from "./slides";

export function CommunityFrame({ app }: { readonly app: CommunityApp }) {
  const host = new URL(app.publicUrl).host;
  return (
    <div className="flex aspect-[32/10] w-full flex-col bg-surface">
      <div className="flex items-center gap-2 border-b border-border-soft bg-surface-2 px-3 py-2">
        <span className="size-2 rounded-full bg-pink" />
        <span className="size-2 rounded-full bg-lime" />
        <span className="size-2 rounded-full bg-blue" />
        <span className="mx-auto rounded-md bg-background/60 px-3 py-0.5 font-geist-mono text-[10px] text-muted">{host}</span>
      </div>
      <iframe
        title={app.name}
        src={app.publicUrl}
        sandbox="allow-scripts allow-forms"
        referrerPolicy="no-referrer"
        loading="lazy"
        className="min-h-0 w-full flex-1 border-0 bg-white"
      />
    </div>
  );
}
