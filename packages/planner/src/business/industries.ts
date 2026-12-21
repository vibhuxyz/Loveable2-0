interface Industry {
  readonly industry: string;
  readonly matches: RegExp;
  readonly audience: string;
  readonly imagery: string;
  readonly services: readonly (readonly [string, RegExp])[];
}

const FLOOR_PLAN = /\bna[kq]a?sha\b|(?:घर|मकान)\s+का\s+नक्शा|\b(?:floor|house) plans?\b/i;

export const INDUSTRIES: readonly Industry[] = [
  {
    industry: "Residential planning",
    matches: /\b(?:home|house|residential)[ -](?:plann?(?:er|ing)s?|panners?|design(?:ers?)?|building|architecture)|\b(?:(?:ghar|maka+n)\s+(?:ka|ke|ki)|[23]d)\s+na[kq]a?sha\b|(?:घर|मकान)\s+का\s+नक्शा|\b(?:architectural (?:firm|studio|drawings?)|house plans?|floor plans?)\b/i,
    audience: "Homeowners and plot owners comparing residential planning services",
    imagery: "Residential architecture, floor plans and exterior details, using only stated location cues",
    services: [
      ["House floor plans", FLOOR_PLAN],
      ["2D drawings", /\b2[ -]?d\b|२डी|2डी/i],
      ["3D visualization", /\b3[ -]?d\b|३डी|3डी/i],
      ["Site measurement", /\b(?:na+pi|na+pee|site measurements?|plot measurements?)\b|नापी|मापी/i],
      ["Elevation design", /\belevations?\b|एलिवेशन/i],
      ["Interior design", /\binterior design\b/i],
    ],
  },
  {
    industry: "Salon",
    matches: /\b(?:hair salon|beauty parlou?r|salon|barber ?shop)\b/i,
    audience: "Local clients comparing personal care services",
    imagery: "Natural salon lighting and close-ups of the stated services",
    services: [
      ["Haircuts", /\bhair[ -]?cuts?\b/i],
      ["Hair coloring", /\bhair colou?r(?:ing)?\b/i],
      ["Bridal makeup", /\bbridal make[ -]?up\b/i],
    ],
  },
  {
    industry: "Photography",
    matches: /\b(?:photography studio|wedding photographer|portrait photographer|photo studio)\b/i,
    audience: "Prospective clients comparing photographic styles",
    imagery: "Use supplied work for portfolios. Reserve stock photography for illustrative backgrounds",
    services: [
      ["Wedding photography", /\bwedding (?:photography|photographer)\b/i],
      ["Portrait photography", /\bportraits?\b/i],
      ["Product photography", /\bproduct photography\b/i],
    ],
  },
  {
    industry: "Home repairs",
    matches: /\b(?:plumbers?|electricians?|home repairs?|appliance repair)\b/i,
    audience: "Residents looking for local repair help",
    imagery: "Tools, service details and residential settings",
    services: [
      ["Plumbing", /\bplumb(?:ers?|ing)\b/i],
      ["Electrical services", /\belectricians?|electrical repairs?\b/i],
      ["Appliance repair", /\bappliance repairs?\b/i],
    ],
  },
];
