import { LandingIntro } from "../intro";
import { Capabilities } from "../capabilities";
import { LandingHeader } from "./LandingHeader";
import { ShowcaseStrip } from "./ShowcaseStrip";
import { ModelsSection } from "./ModelsSection";
import { PlatformSection } from "./PlatformSection";
import { WorkspacePreviewSection } from "./WorkspacePreviewSection";
import { PricingSection } from "./PricingSection";
import { FinalCtaSection } from "./FinalCtaSection";
import { LandingFooter } from "./LandingFooter";

interface LandingPageProps {
  onLoginClick: () => void;
  onGetStartedClick: () => void;
}

export function LandingPage({ onLoginClick, onGetStartedClick }: LandingPageProps) {
  return (
    <div className="fixed inset-0 overflow-x-clip overflow-y-auto bg-white font-geist text-zinc-950 antialiased">
      <LandingIntro />
      <LandingHeader onLoginClick={onLoginClick} onSignupClick={onGetStartedClick} />
      <ShowcaseStrip onSubmit={onGetStartedClick} />
      <Capabilities />
      <div className="bg-background text-foreground [&_a]:text-foreground [&_a:hover]:text-lime">
        <WorkspacePreviewSection />
        <ModelsSection />
        <PlatformSection />
        <PricingSection onFreeClick={onGetStartedClick} onProClick={onGetStartedClick} />
        <FinalCtaSection onCtaClick={onGetStartedClick} />
        <LandingFooter />
      </div>
    </div>
  );
}
