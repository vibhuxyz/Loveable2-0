export interface TemplateItem {
  id: string;
  name: string;
  description: string;
  tags: string[];
  features: readonly string[];
  previewVideoUrl?: string;
  templateId: "vite-react" | "nextjs-fullstack";
  color: string;
  accent: string;
}

export const TEMPLATES: TemplateItem[] = [
  {
    id: "restaurant-app",
    name: "Restaurant App",
    description: "Your restaurant online with menu, table reservations and delivery orders.",
    tags: ["Next.js", "MongoDB", "Razorpay"],
    features: ["Table reservations with instant confirmation", "Online ordering with UPI and card payments", "Opening hours, location map and reviews"],
    templateId: "nextjs-fullstack",
    color: "from-amber-500/20 via-orange-500/10 to-transparent",
    accent: "text-amber-400",
  },
  {
    id: "billing-app",
    name: "Billing & Invoicing",
    description: "GST-ready billing for shops and services, with invoices customers can pay online.",
    tags: ["Next.js", "MongoDB", "Razorpay"],
    features: ["Create and send GST invoices in seconds", "Payment links with automatic reminders", "Daily sales and outstanding reports"],
    templateId: "nextjs-fullstack",
    color: "from-emerald-500/20 via-cyan-500/10 to-transparent",
    accent: "text-emerald-400",
  },
  {
    id: "order-taking",
    name: "Order Taking",
    description: "Take dine-in and takeaway orders and send them straight to the kitchen.",
    tags: ["Next.js", "MongoDB", "Realtime"],
    features: ["Table and QR code ordering for guests", "Live kitchen display with order status", "Split bills and print-ready receipts"],
    templateId: "nextjs-fullstack",
    color: "from-rose-500/20 via-red-500/10 to-transparent",
    accent: "text-rose-400",
  },
  {
    id: "digital-menu",
    name: "Digital Menu",
    description: "A beautiful, scannable menu you can update in seconds without reprinting.",
    tags: ["Next.js", "MongoDB", "Cloudinary"],
    features: ["QR code menu with photos and categories", "Mark dishes sold out or on special instantly", "Veg, spicy and allergen labels"],
    templateId: "nextjs-fullstack",
    color: "from-lime-500/20 via-green-500/10 to-transparent",
    accent: "text-lime-400",
  },
  {
    id: "business-profile",
    name: "Business Profile",
    description: "A professional website for your local business with services, gallery and contact.",
    tags: ["Next.js", "MongoDB", "SEO"],
    features: ["Services, gallery and customer reviews", "Click-to-call, WhatsApp and directions", "Local SEO with fast loading pages"],
    templateId: "nextjs-fullstack",
    color: "from-sky-500/20 via-indigo-500/10 to-transparent",
    accent: "text-sky-400",
  },
];
