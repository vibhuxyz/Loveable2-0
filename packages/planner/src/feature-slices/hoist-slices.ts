import { canonicalizeDeclaration, resourcesOverlap, type CanonicalResource } from "../ownership";
import type { SliceDraft } from "./types";

interface Canonical {
  readonly key: string;
  readonly owns: readonly CanonicalResource[];
  readonly reads: readonly CanonicalResource[];
}

function canonicalOf(draft: SliceDraft): Canonical {
  return { key: draft.key, owns: draft.owns.map(canonicalizeDeclaration), reads: draft.reads.map(canonicalizeDeclaration) };
}

function readsFrom(reader: Canonical, owner: Canonical): boolean {
  return reader.key !== owner.key && reader.reads.some((read) => owner.owns.some((owned) => resourcesOverlap(read, owned)));
}

function ownerKeysByReader(canonical: readonly Canonical[]): Map<string, readonly string[]> {
  return new Map(canonical.map((reader) => [reader.key, canonical.filter((owner) => readsFrom(reader, owner)).map((owner) => owner.key)]));
}

export function hoistSlices(drafts: readonly SliceDraft[], initial: ReadonlyMap<string, number>): Map<string, number> {
  const owners = ownerKeysByReader(drafts.map(canonicalOf));
  const index = new Map(initial);
  for (let pass = 0; pass <= drafts.length; pass += 1) {
    const changed = drafts.filter((draft) => {
      const own = index.get(draft.key) ?? 0;
      const highest = Math.max(own, ...(owners.get(draft.key) ?? []).map((key) => index.get(key) ?? 0));
      if (highest === own) return false;
      index.set(draft.key, highest);
      return true;
    });
    if (changed.length === 0) break;
  }
  return index;
}
