export interface PlatformTileStyle {
  readonly className: string;
  readonly tint: string;
  readonly hoverBorder: string;
}

export const AGENT_TILE_STYLE: PlatformTileStyle = {
  className: "md:col-span-2 md:row-span-2",
  tint: "from-lime/15 to-white/2",
  hoverBorder: "hover:border-lime/50",
};

export const FEATURE_TILE_STYLES: readonly PlatformTileStyle[] = [
  { className: "", tint: "from-blue/20 to-white/2", hoverBorder: "hover:border-blue/50" },
  { className: "", tint: "from-pink/20 to-white/2", hoverBorder: "hover:border-pink/50" },
  { className: "", tint: "from-lime/10 to-white/2", hoverBorder: "hover:border-lime/50" },
  { className: "", tint: "from-blue/15 to-pink/8", hoverBorder: "hover:border-blue/50" },
  { className: "md:col-span-2", tint: "from-pink/15 to-lime/8", hoverBorder: "hover:border-pink/50" },
  { className: "md:col-span-2", tint: "from-lime/12 to-blue/12", hoverBorder: "hover:border-lime/50" },
];
