const DIGITS = ["6", "2", "8", "4", "1", "9"] as const;
const USERS = [["Asha", "Admin"], ["Kabir", "Editor"]] as const;
const IMAGES = ["sound-b4751fcc", "hiring-alt-9b3ad9a4", "studio-1831efa5"] as const;
const LATENCY = [26, 37, 30, 24, 39, 56, 47, 31, 43, 59, 72, 86, 66, 49, 38, 31, 23, 44, 57, 42, 36, 29, 38, 51, 65, 41, 29, 34, 48, 35] as const;

export function Authentication() {
  return (
    <div className="grid w-full max-w-58 gap-3 text-center">
      <span className="text-xs text-foreground-secondary">Verification code</span>
      <div className="grid grid-cols-6 gap-1.5">
        {DIGITS.map((digit) => (
          <span key={digit} className="rounded-lg border border-white/10 bg-white/5 py-2 text-base font-medium last:border-violet-300/60">{digit}</span>
        ))}
      </div>
    </div>
  );
}

export function Database() {
  return (
    <div className="w-full divide-y divide-white/10 text-xs">
      <div className="flex justify-between pb-2 font-geist-mono text-foreground-secondary"><span>users</span><span>role</span></div>
      {USERS.map(([name, role]) => (
        <div key={name} className="flex items-center justify-between py-2 last:pb-0">
          <span>{name}</span><span className="text-violet-300">{role}</span>
        </div>
      ))}
    </div>
  );
}

export function Storage() {
  return (
    <div className="flex w-full max-w-64 justify-center">
      {IMAGES.map((image) => (
        <img key={image} src={`/showcase/${image}.webp`} alt="" loading="lazy" width={768} height={432}
          className="aspect-square w-[36%] flex-none rounded-xl border-2 border-white/20 object-cover shadow-xl first:translate-y-1 first:-rotate-12 last:translate-y-1 last:rotate-12 even:z-10 even:-mx-4 even:-translate-y-1" />
      ))}
    </div>
  );
}

export function Functions() {
  return (
    <div className="grid w-full gap-2 font-geist-mono text-xs">
      <div className="flex gap-1.5 pb-1 text-foreground-secondary">
        <span className="text-violet-300">POST</span> /api/orders
      </div>
      <div className="flex flex-wrap justify-between gap-2 border-t border-white/10 pt-3">
        <span className="text-emerald-300">201 Created</span><span>42 ms</span>
      </div>
    </div>
  );
}

export function Realtime() {
  return (
    <div className="grid w-full max-w-96 gap-2 text-xs">
      <span className="justify-self-start rounded-2xl rounded-bl-sm bg-white/10 px-4 py-2">Is the new page ready?</span>
      <span className="justify-self-end rounded-2xl rounded-br-sm bg-violet-200 px-4 py-2 text-zinc-950">Just published it!</span>
    </div>
  );
}

export function Metrics() {
  return (
    <div className="flex w-full items-center gap-5">
      <div className="shrink-0">
        <p className="text-xs text-foreground-secondary">Response time</p>
        <p className="mt-1 text-2xl font-medium tracking-tight">42 ms</p>
      </div>
      <div className="flex h-20 flex-1 items-end gap-0.5 sm:gap-1">
        {LATENCY.map((height, minute) => (
          <span key={minute} style={{ height: `${height}%` }} className="flex-1 rounded-t-sm bg-violet-300/70 last:bg-white" />
        ))}
      </div>
    </div>
  );
}
