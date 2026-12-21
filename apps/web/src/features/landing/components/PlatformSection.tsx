import { PLATFORM_FEATURES } from "../platform";

const WORKSPACE_TOOLS = ["Hot reload", "Diff review", "Rollback"] as const;

function WorkspacePreview() {
  return (
    <figure className="flex min-w-0 flex-col justify-between gap-5 rounded-3xl border border-white/10 bg-surface p-5 sm:col-span-2 sm:p-7 lg:row-span-2">
      <figcaption>
        <h3 className="font-geist-mono text-xs tracking-widest text-violet-300 uppercase">Agent workspace</h3>
        <p className="mt-3 text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">
          See your app change as you chat.
        </p>
      </figcaption>
      <img src="/showcase/build-1f3e8b31.webp" alt="Agent chat beside a live home energy dashboard"
        width={768} height={432} loading="lazy" className="w-full rounded-xl shadow-xl ring-1 ring-white/10" />
      <div className="flex flex-wrap gap-2">
        {WORKSPACE_TOOLS.map((tool) => (
          <span key={tool} className="rounded-full border border-white/10 px-3 py-1 text-xs text-foreground-secondary">{tool}</span>
        ))}
      </div>
    </figure>
  );
}

function PlatformGrid() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <WorkspacePreview />
      <ul className="contents">
        {PLATFORM_FEATURES.map(({ name, preview: Preview, copy }) => (
          <li key={name} className="flex min-w-0 flex-col gap-4 rounded-3xl border border-white/10 bg-surface p-5 lg:nth-last-[-n+2]:col-span-2">
            <h3 className="text-lg font-semibold tracking-tight">{name}</h3>
            <div aria-hidden="true" className="flex min-h-32 flex-1 items-center justify-center rounded-2xl bg-background p-4 ring-1 ring-white/5">
              <Preview />
            </div>
            <p className="text-sm text-foreground-secondary">{copy}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlatformSection() {
  return (
    <section id="platform" aria-labelledby="platform-title" className="border-b border-border-soft bg-background-deep px-5 py-16 sm:px-10 lg:py-24">
      <div className="mx-auto max-w-350">
        <p className="font-geist-mono text-xs tracking-widest text-violet-300 uppercase">Platform</p>
        <div className="mt-4 mb-10 flex flex-wrap items-center justify-between gap-5">
          <h2 id="platform-title" className="text-4xl font-semibold tracking-tighter text-balance sm:text-5xl">
            Your backend, built in.
          </h2>
          <a href="#top" className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-zinc-950! hover:bg-violet-100">
            Try for free
          </a>
        </div>
        <PlatformGrid />
      </div>
    </section>
  );
}
