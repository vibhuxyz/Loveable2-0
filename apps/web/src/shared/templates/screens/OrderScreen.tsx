import { Nav, Panel, Pill } from "./parts";

const COLUMNS = [
  ["New", [["Table 4", "2 × Dosa, 1 × Filter Coffee"], ["Takeaway #118", "1 × Thali"]]],
  ["Preparing", [["Table 2", "3 × Biryani, 2 × Raita"], ["Table 7", "1 × Paneer Wrap"]]],
  ["Ready", [["Table 5", "2 × Cold Coffee"]]],
] as const;

export function OrderScreen() {
  return (
    <div className="space-y-4 p-4">
      <Nav brand="KitchenPass" links={["Orders", "Tables", "History"]} />
      <div className="flex items-center justify-between">
        <h4 className="text-lg font-bold text-foreground">Live orders</h4>
        <Pill>6 active</Pill>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {COLUMNS.map(([name, orders]) => (
          <div key={name} className="space-y-2">
            <p className="text-[10px] font-semibold text-muted">{name}</p>
            {orders.map(([table, items]) => (
              <Panel key={table} className="space-y-1 p-2">
                <p className="text-[10px] font-bold text-current">{table}</p>
                <p className="text-[9px] leading-snug text-foreground-secondary">{items}</p>
              </Panel>
            ))}
          </div>
        ))}
      </div>
      <Panel className="space-y-2">
        <p className="text-xs font-semibold text-foreground">Table 4 · Bill</p>
        <div className="flex justify-between text-[11px] text-foreground-secondary"><span>Subtotal</span><span>₹520</span></div>
        <div className="flex justify-between text-[11px] text-foreground-secondary"><span>GST 5%</span><span>₹26</span></div>
        <div className="rounded-lg bg-lime py-2 text-center text-[11px] font-bold text-black">Collect ₹546 via UPI</div>
      </Panel>
    </div>
  );
}
