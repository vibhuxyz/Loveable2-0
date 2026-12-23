import { Link } from "@tanstack/react-router";
import { ArrowLeft, HelpCircle } from "lucide-react";
import { ProfileMenu } from "@/app/layouts/ProfileMenu";
import { CONSOLE_TABS, parseConsoleTab, type ConsoleTab } from "../navigation";

interface Props {
  activeTab: ConsoleTab;
  onSelect: (tab: ConsoleTab) => void;
  onOpenAddCredits: () => void;
}

export function ProjectConsoleHeader({ activeTab, onSelect, onOpenAddCredits }: Props) {
  return (
    <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border bg-white px-3 text-xs font-semibold sm:px-6">
      <Link to="/" className="flex shrink-0 items-center gap-2 hover:text-lime">
        <ArrowLeft size={16} /> All apps
      </Link>
      <select aria-label="Project section" value={activeTab} className="rounded-xl bg-surface-2 p-2 lg:hidden"
        onChange={(event) => {
          const tab = parseConsoleTab(event.target.value);
          if (tab) onSelect(tab);
        }}>
        {CONSOLE_TABS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
      <div className="flex items-center gap-4">
        <a href="mailto:support@appwright.dev" className="hidden items-center gap-2 text-muted hover:text-lime sm:flex">
          <HelpCircle size={16} /> Support
        </a>
        <ProfileMenu onAddCredits={onOpenAddCredits} />
      </div>
    </header>
  );
}
