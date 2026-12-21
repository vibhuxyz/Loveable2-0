import { ArrowUpRight } from "lucide-react";
import { BrandMark, BrandName } from "@/shared/components/brand";

interface LandingHeaderProps {
  onLoginClick: () => void;
  onSignupClick: () => void;
}

export function LandingHeader({ onLoginClick, onSignupClick }: LandingHeaderProps) {
  return (
    <header className="relative z-20 flex h-16 items-center justify-between bg-white px-4 text-sm font-medium text-zinc-950 sm:h-18 sm:px-[3vw]">
      <a href="#top" className="flex items-center gap-2">
        <BrandMark className="size-7" />
        <BrandName className="text-xl" />
      </a>
      <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 gap-7 lg:flex">
        <a href="#capabilities">Features</a>
        <a href="#workspace">Showcase</a>
        <a href="#templates">Templates</a>
        <a href="#platform">Platform</a>
        <a href="#pricing">Pricing</a>
      </nav>
      <div className="flex items-center gap-3 text-xs sm:gap-6 sm:text-sm">
        <button className="cursor-pointer hover:underline" onClick={onLoginClick}>Log in</button>
        <button onClick={onSignupClick} className="flex cursor-pointer items-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-white hover:bg-zinc-700">
          Start free <ArrowUpRight size={15} />
        </button>
      </div>
    </header>
  );
}
