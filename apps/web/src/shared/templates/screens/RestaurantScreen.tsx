import { Nav, Panel, Pill } from "./parts";

const SPECIALS = [["Butter Chicken", "₹349"], ["Paneer Tikka", "₹279"], ["Hyderabadi Biryani", "₹399"]] as const;
const SLOTS = ["7:00 PM", "7:30 PM", "8:00 PM", "8:30 PM"] as const;

export function RestaurantScreen() {
  return (
    <div className="space-y-4 p-4">
      <Nav brand="Spice Route" links={["Menu", "Reserve", "Order", "Contact"]} />
      <div className="rounded-xl bg-linear-to-br from-current/50 to-surface-3 p-5">
        <Pill>Open now · till 11 PM</Pill>
        <h4 className="mt-2 text-xl leading-tight font-bold text-foreground">Authentic North Indian, cooked fresh.</h4>
        <span className="mt-3 inline-block rounded-md bg-foreground px-3 py-1.5 text-[10px] font-bold text-background">Order online</span>
      </div>
      <p className="text-xs font-semibold text-foreground">Today&apos;s specials</p>
      <div className="grid grid-cols-3 gap-2">
        {SPECIALS.map(([name, price]) => (
          <Panel key={name} className="space-y-1.5 p-2">
            <div className="aspect-square rounded-lg bg-linear-to-br from-current/30 to-surface-3" />
            <p className="truncate text-[10px] font-semibold text-foreground">{name}</p>
            <p className="text-[10px] text-muted">{price}</p>
          </Panel>
        ))}
      </div>
      <Panel className="space-y-2">
        <p className="text-xs font-semibold text-foreground">Reserve a table · 2 guests</p>
        <div className="flex gap-1.5">
          {SLOTS.map((slot) => <span key={slot} className="rounded-md bg-current/15 px-2 py-1 text-[10px] font-medium text-current">{slot}</span>)}
        </div>
      </Panel>
      <Panel className="text-[11px] text-foreground-secondary">4.7 rating · 1,240 reviews · MG Road, Bengaluru</Panel>
    </div>
  );
}
