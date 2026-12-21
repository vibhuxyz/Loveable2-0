import { useState } from "react";
import { Check, CodeXml, ListChecks, Pause, Play, ScanEye } from "lucide-react";
import { IntegrationLogo } from "@/shared/components/integration-logo";
import { useShowcase, useVideoPlayback } from "../hooks";

const CONNECTORS = [
  { provider: "google-oauth", name: "Google", text: "Let customers sign in with Google." },
  { provider: "mongodb", name: "MongoDB", text: "Keep customer profiles and orders together." },
  { provider: "razorpay", name: "Razorpay", text: "Accept online payments at checkout." },
  { provider: "email", name: "Brevo", text: "Send receipts and order updates." },
  { provider: "cloudinary", name: "Cloudinary", text: "Store and deliver product photos." },
] as const;

function Connector({ item }: { item: typeof CONNECTORS[number] }) {
  const [enabled, setEnabled] = useState(item.provider === "mongodb");
  return (
    <button data-glass="" className="cursor-pointer text-left" role="switch" aria-checked={enabled}
      aria-label={`${item.name} demo`} onClick={() => setEnabled(!enabled)}>
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white shadow-sm">
        <IntegrationLogo provider={item.provider} />
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-xs sm:text-sm">{item.name}</strong>
        <span className="block text-[11px] leading-snug text-slate-700">{item.text}</span>
      </span>
      <span className="h-4 w-7 shrink-0 rounded-full bg-white p-0.5" aria-hidden="true">
        <span data-knob="" className="block size-3 rounded-full bg-neutral-800 shadow-sm motion-safe:transition-transform" />
      </span>
    </button>
  );
}

const SECONDS_PER_CARD = 4;

export function ConnectorPreview() {
  const [isPaused, setPaused] = useState(false);
  const Control = isPaused ? Play : Pause;
  return (
    <>
      <div data-connectors="" data-paused={isPaused}>
        {CONNECTORS.map((item, index) => (
          <div key={item.provider} data-scroll-card="" style={{
            animationDuration: `${CONNECTORS.length * SECONDS_PER_CARD}s`,
            animationDelay: `${(index - CONNECTORS.length + 1) * SECONDS_PER_CARD}s`,
          }}>
            <Connector item={item} />
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setPaused(!isPaused)}
        aria-label={isPaused ? "Resume integration scrolling" : "Pause integration scrolling"}
        className="absolute right-2 bottom-2 grid size-9 cursor-pointer place-items-center rounded-full bg-black/75 text-white motion-reduce:hidden">
        <Control size={15} />
      </button>
    </>
  );
}

const STEPS = [
  { icon: ListChecks, title: "Plan the menu", detail: "Group dishes by course and mark vegetarian options." },
  { icon: CodeXml, title: "Build the ordering flow", detail: "Add a basket, pickup times and an order summary." },
  { icon: ScanEye, title: "Check the result", detail: "Test the checkout and small-screen layout." },
];

export function AgentPreview() {
  return (
    <div className="grid w-4/5 gap-2">
      <p className="mb-2 justify-self-end rounded-2xl rounded-br-sm bg-neutral-900 px-4 py-3 text-xs text-white">Build a café ordering app</p>
      {STEPS.map(({ icon: Icon, title, detail }) => (
        <div data-glass="" key={title}>
          <Icon size={18} className="shrink-0" />
          <div className="flex-1 text-xs"><strong>{title}</strong><p className="text-[11px] text-slate-700">{detail}</p></div>
          <Check size={15} />
        </div>
      ))}
    </div>
  );
}

export function WebsitePreview() {
  const { source, poster, advance, fallback } = useShowcase();
  const { videoRef, isPaused, togglePlayback } = useVideoPlayback(source);
  const Control = isPaused ? Play : Pause;
  return (
    <div className="relative w-[87%] overflow-hidden rounded-xl border border-white/50 shadow-xl">
      <video className="aspect-video w-full object-cover" ref={videoRef} src={source} poster={poster}
        muted playsInline preload="none" onEnded={advance} onError={fallback} />
      <button onClick={togglePlayback} aria-label={isPaused ? "Play demo" : "Pause demo"}
        className="absolute right-3 bottom-3 grid size-9 cursor-pointer place-items-center rounded-full bg-black/80 text-white">
        <Control size={15} />
      </button>
    </div>
  );
}
