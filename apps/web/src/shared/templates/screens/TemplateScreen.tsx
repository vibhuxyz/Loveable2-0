import { BillingScreen } from "./BillingScreen";
import { MenuScreen } from "./MenuScreen";
import { OrderScreen } from "./OrderScreen";
import { ProfileScreen } from "./ProfileScreen";
import { RestaurantScreen } from "./RestaurantScreen";

export function TemplateScreen({ templateId }: { readonly templateId: string }) {
  switch (templateId) {
    case "billing-app":
      return <BillingScreen />;
    case "order-taking":
      return <OrderScreen />;
    case "digital-menu":
      return <MenuScreen />;
    case "business-profile":
      return <ProfileScreen />;
    case "restaurant-app":
      return <RestaurantScreen />;
    default:
      return <div className="grid size-full min-h-60 place-items-center text-sm text-muted">Preview coming soon</div>;
  }
}
