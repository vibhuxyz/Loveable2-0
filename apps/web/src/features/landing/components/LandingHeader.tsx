import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { BrandMark, BrandName } from "@/shared/components/brand";

export function LandingHeader() {
  return (
    <header className="relative z-20 flex h-16 items-center justify-between bg-stone-200 px-4 text-sm font-medium text-zinc-950 sm:h-18 sm:px-[3vw]">
      <a href="#top" className="flex items-center gap-2">
        <BrandMark className="size-7" />
        <BrandName className="text-xl" />
      </a>
      <div className="flex items-center gap-3 text-xs sm:gap-6 sm:text-sm">
        <Link to="/sign-in" className="hover:underline">Sign in</Link>
        <Link to="/sign-up" className="flex items-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-white hover:bg-zinc-700">
          Sign up <ArrowUpRight size={15} />
        </Link>
      </div>
    </header>
  );
}
