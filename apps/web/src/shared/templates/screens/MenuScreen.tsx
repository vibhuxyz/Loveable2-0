import { Nav, Panel, Pill } from "./parts";

const CATEGORIES = ["Starters", "Mains", "Breads", "Desserts"] as const;
const DISHES = [["Crispy Corn", "Sweet corn, pepper, lime", "₹189", "Veg"], ["Chicken 65", "Spicy, curry leaf, tempered", "₹259", "Non-veg"], ["Dal Makhani", "Slow-cooked overnight", "₹229", "Veg"], ["Garlic Naan", "Butter, garlic, coriander", "₹69", "Veg"]] as const;

export function MenuScreen() {
  return (
    <div className="space-y-4 p-4">
      <Nav brand="Table 12 · Scan to order" links={["Menu", "Cart"]} />
      <div className="flex gap-1.5">
        {CATEGORIES.map((category, index) => (
          <span key={category} className={index === 0 ? "rounded-full bg-lime px-3 py-1 text-[10px] font-bold text-black" : "rounded-full bg-surface-2 px-3 py-1 text-[10px] text-foreground-secondary"}>{category}</span>
        ))}
      </div>
      {DISHES.map(([name, note, price, kind]) => (
        <Panel key={name} className="flex items-center gap-3 p-2.5">
          <div className="size-14 shrink-0 rounded-lg bg-linear-to-br from-current/40 to-surface-3" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-foreground">{name}</p>
            <p className="truncate text-[10px] text-muted">{note}</p>
            <Pill className="mt-1 inline-block">{kind}</Pill>
          </div>
          <p className="text-xs font-bold text-foreground">{price}</p>
        </Panel>
      ))}
      <Panel className="flex items-center justify-between text-[11px] text-foreground-secondary"><span>2 items in cart</span><span className="font-bold text-current">View cart ₹258</span></Panel>
    </div>
  );
}
