import "./categories.css";

const CATEGORIES = [
  "Portfolios", "Online stores", "Business cards", "Restaurants",
  "Travel journals", "Invitations", "Dashboards", "Booking sites",
] as const;

function CategoryList() {
  return (
    <div>
      {CATEGORIES.map((category) => <span key={category}>{category}</span>)}
    </div>
  );
}

export function CategoryRail() {
  return (
    <div data-categories="" aria-hidden="true">
      <CategoryList />
      <CategoryList />
    </div>
  );
}
