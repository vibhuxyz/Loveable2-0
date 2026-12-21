import { GALLERY_MAX_ITEMS, type GalleryItem } from "@repo/contracts";
import { useGallery } from "../hooks";
import "./orbit.css";

const EXAMPLES = [
  "studio-1831efa5", "pulse-f54b9416", "restaurant", "hiring-02c72ea0",
  "sound-b4751fcc", "build-1f3e8b31", "journal", "hiring-alt-9b3ad9a4",
] as const;
const START_ANGLE = -18;
const FULL_TURN = 360;

function Example({ name }: { name: string }) {
  if (name === "restaurant" || name === "journal") {
    return (
      <div data-cover={name} aria-hidden="true">
        <span>{name === "restaurant" ? "Pasta Club" : "Fieldnotes."}</span>
      </div>
    );
  }
  return <img alt="" src={`/showcase/${name}.webp`} width={768} height={432} className="size-full object-cover" />;
}

function PublicSite({ site }: { site: GalleryItem }) {
  return (
    <a href={site.publicUrl} target="_blank" rel="noopener noreferrer" aria-label={`Visit ${site.name}`}>
      <iframe src={site.publicUrl} title={site.name} loading="lazy" sandbox="allow-scripts"
        aria-hidden="true" tabIndex={-1} referrerPolicy="no-referrer" />
      <span>{site.name}</span>
    </a>
  );
}

export function PreviewRing({ isPaused }: { isPaused: boolean }) {
  const { data = [] } = useGallery();
  const sites = data.slice(0, GALLERY_MAX_ITEMS);
  const examples = EXAMPLES.slice(0, Math.max(0, EXAMPLES.length - sites.length));
  const entries = [...sites, ...examples];
  return (
    <div data-orbit="" data-paused={isPaused} data-count={entries.length}>
      <div data-rotor="">
        {entries.map((entry, index) => {
          const angle = START_ANGLE + index * FULL_TURN / entries.length;
          const isExample = typeof entry === "string";
          return (
            <div key={isExample ? entry : `site-${entry.id}`} data-spoke="" style={{ rotate: `${angle}deg` }}>
              <div data-position="" style={{ rotate: `${-angle}deg` }}>
                <div data-counter="">
                  <div data-tile="">
                    {isExample ? <Example name={entry} /> : <PublicSite site={entry} />}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
