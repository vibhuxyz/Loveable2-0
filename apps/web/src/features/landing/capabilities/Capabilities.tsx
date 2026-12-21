import { useId, useState } from "react";
import { Bot, Cable, MonitorSmartphone } from "lucide-react";
import { BRAND_NAME } from "@/shared/components/brand";
import { AgentPreview, ConnectorPreview, WebsitePreview } from "./Previews";
import "./capabilities.css";

const OPTIONS = [
  {
    id: "websites", icon: MonitorSmartphone, title: "Build websites and web apps",
    detail: "Turn a description into a working site, from a mobile menu for your café to a booking app with a database.",
    preview: WebsitePreview,
  },
  {
    id: "agents", icon: Bot, title: "Work with AI agents",
    detail: "Ask an agent to plan your pages, write the code and check the build. Review the result and describe what to change.",
    preview: AgentPreview,
  },
  {
    id: "integrations", icon: Cable, title: "Connect your tools",
    detail: "Let customers sign in with Google, pay with Razorpay and get a confirmation email after each order.",
    preview: ConnectorPreview,
  },
] as const;

export function Capabilities() {
  const [selected, setSelected] = useState<typeof OPTIONS[number]>(OPTIONS[2]);
  const group = useId();
  const Preview = selected.preview;
  return (
    <section id="capabilities" aria-labelledby={group} className="bg-neutral-950 px-5 py-20 text-white sm:px-10 lg:py-32">
      <div className="mx-auto max-w-5xl">
        <h2 id={group} className="text-center text-3xl font-medium tracking-[-0.055em] sm:text-4xl">
          What can {BRAND_NAME} do for you?
        </h2>
        <p className="mx-auto mt-4 max-w-lg text-center text-sm leading-relaxed text-neutral-300 sm:text-base">
          Describe what you want to build. Preview your first version, refine it with AI and publish when you’re ready.
        </p>
        <div className="mt-10 grid items-center gap-8 md:mt-16 md:grid-cols-2 md:gap-12">
          <div className="divide-y divide-white/15">
            {OPTIONS.map((option) => {
              const active = selected.id === option.id;
              const id = group + option.id;
              return (
                <div key={option.id} className="py-5">
                  <h3>
                    <button type="button" aria-expanded={active} aria-controls={id} aria-disabled={active}
                      className="flex w-full cursor-pointer items-center gap-2.5 text-left text-lg font-medium tracking-tight hover:text-cyan-100 aria-expanded:text-cyan-300"
                      onClick={() => setSelected(option)}>
                      <option.icon size={19} aria-hidden="true" />{option.title}
                    </button>
                  </h3>
                  <p id={id} hidden={!active} className="mt-2 max-w-md text-sm leading-relaxed text-neutral-300">{option.detail}</p>
                </div>
              );
            })}
          </div>
          <div data-capability-demo="" role="group" aria-label={selected.title + " preview"}>
            <Preview />
          </div>
        </div>
      </div>
    </section>
  );
}
