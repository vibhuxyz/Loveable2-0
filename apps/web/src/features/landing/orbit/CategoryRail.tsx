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

export function CategoryRail({ isPaused }: { isPaused: boolean }) {
  return (
    <div data-categories="" data-paused={isPaused} aria-hidden="true">
      <CategoryList />
      <CategoryList />
    </div>
  );
}
