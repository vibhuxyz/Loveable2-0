import { Nav, Panel, Pill } from "./parts";

const SERVICES = ["Haircut & Styling", "Beard Trim", "Facial", "Bridal Makeup"] as const;
const HOURS = [["Mon – Fri", "10 AM – 8 PM"], ["Saturday", "9 AM – 9 PM"], ["Sunday", "Closed"]] as const;

export function ProfileScreen() {
  return (
    <div className="space-y-4 p-4">
      <Nav brand="Glow Studio" links={["About", "Services", "Gallery", "Contact"]} />
      <div className="relative h-24 rounded-xl bg-linear-to-br from-current/50 to-surface-3">
        <div className="absolute -bottom-5 left-4 size-12 rounded-xl border-2 border-surface bg-current" />
      </div>
      <div className="pt-4">
        <h4 className="text-lg font-bold text-foreground">Glow Studio, Pune</h4>
        <p className="text-[11px] text-foreground-secondary">Unisex salon · 4.8 rating · 320 reviews</p>
        <div className="mt-2 flex gap-2"><Pill>Call now</Pill><Pill>WhatsApp</Pill><Pill>Directions</Pill></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {SERVICES.map((service) => <Panel key={service} className="text-[11px] font-medium text-foreground">{service}</Panel>)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((tile) => <div key={tile} className="aspect-square rounded-lg bg-linear-to-br from-current/30 to-surface-3" />)}
      </div>
      <Panel className="space-y-1.5">
        {HOURS.map(([day, time]) => <div key={day} className="flex justify-between text-[11px] text-foreground-secondary"><span>{day}</span><span>{time}</span></div>)}
      </Panel>
    </div>
  );
}
