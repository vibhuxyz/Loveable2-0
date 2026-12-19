import { Nav, Panel, Pill } from "./parts";

const LINES = [["Basmati Rice 5kg", "2", "₹1,240"], ["Cooking Oil 1L", "4", "₹760"], ["Tea Powder 500g", "3", "₹540"]] as const;
const RECENT = [["INV-1042", "Sharma Traders", "₹4,820", "Paid"], ["INV-1041", "Patel Stores", "₹2,150", "Due"], ["INV-1040", "Walk-in", "₹680", "Paid"]] as const;

export function BillingScreen() {
  return (
    <div className="space-y-4 p-4">
      <Nav brand="BillBook" links={["Invoices", "Customers", "Reports"]} />
      <div className="grid grid-cols-2 gap-2">
        <Panel><p className="text-[9px] text-muted">Today&apos;s sales</p><p className="text-lg font-bold text-foreground">₹18,450</p><Pill>+14%</Pill></Panel>
        <Panel><p className="text-[9px] text-muted">Outstanding</p><p className="text-lg font-bold text-foreground">₹6,970</p><Pill>3 invoices</Pill></Panel>
      </div>
      <Panel className="space-y-2">
        <div className="flex items-center justify-between"><p className="text-xs font-semibold text-foreground">New invoice · INV-1043</p><Pill>GST 18%</Pill></div>
        {LINES.map(([item, quantity, amount]) => (
          <div key={item} className="flex justify-between text-[11px] text-foreground-secondary"><span>{item} × {quantity}</span><span>{amount}</span></div>
        ))}
        <div className="flex justify-between border-t border-border/50 pt-2 text-xs font-bold text-foreground"><span>Total</span><span>₹2,987</span></div>
        <div className="rounded-lg bg-lime py-2 text-center text-[11px] font-bold text-black">Send payment link</div>
      </Panel>
      {RECENT.map(([number, customer, amount, status]) => (
        <div key={number} className="flex items-center justify-between text-[11px] text-foreground-secondary">
          <span className="font-mono">{number}</span><span>{customer}</span><span>{amount}</span><Pill>{status}</Pill>
        </div>
      ))}
    </div>
  );
}
