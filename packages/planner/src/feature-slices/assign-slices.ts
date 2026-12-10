import type { Blueprint, Entity, Page } from "@repo/contracts";
import { isOwnedEntity } from "@repo/contracts";
import {
  ACCOUNT_ID,
  ACCOUNT_PAGE_ROUTE,
  AUTH_FEATURE,
  AUTH_ID,
  AUTH_PAGE_ROUTE,
  ENTITY_ID_PREFIX,
  FINISH_ID,
  FINISH_TASK_TYPES,
  FOUNDATION_ID,
  MAX_FEATURE_ID_CHARS,
  PAGES_ID,
  USER_ENTITY_NAME,
} from "./constants";
import { matchPageEntity } from "./match-page-entity";
import type { FeatureSlice, SliceDraft, SliceKeys } from "./types";

export interface SliceAssignment {
  readonly slices: readonly FeatureSlice[];
  readonly indexByKey: ReadonlyMap<string, number>;
}

const SLUG_BOUNDARY = /([a-z0-9])([A-Z])/g;
const NON_SLUG = /[^a-z0-9]+/g;

function entitySliceId(entity: Entity): string {
  const slug = entity.name.replace(SLUG_BOUNDARY, "$1-$2").toLowerCase().replace(NON_SLUG, "-");
  return `${ENTITY_ID_PREFIX}${slug}`.slice(0, MAX_FEATURE_ID_CHARS);
}

function pageSliceId(page: Page, blueprint: Blueprint, candidates: readonly Entity[]): string {
  const hasAuth = blueprint.features.includes(AUTH_FEATURE);
  if (hasAuth && AUTH_PAGE_ROUTE.test(page.route)) return AUTH_ID;
  if (hasAuth && ACCOUNT_PAGE_ROUTE.test(page.route)) return ACCOUNT_ID;
  const homeFallback = candidates.find((entity) => isOwnedEntity(entity, blueprint.entities));
  const entity = matchPageEntity(page, candidates, homeFallback);
  return entity ? entitySliceId(entity) : PAGES_ID;
}

function entityCandidates(blueprint: Blueprint): Entity[] {
  const hasAuth = blueprint.features.includes(AUTH_FEATURE);
  return blueprint.entities.filter((entity) => !(hasAuth && entity.name === USER_ENTITY_NAME));
}

function orderedSlices(candidates: readonly Entity[], usedIds: ReadonlySet<string>): FeatureSlice[] {
  const entitySlices = candidates.map((entity): FeatureSlice => ({ id: entitySliceId(entity), kind: "entity", entityName: entity.name }));
  const all: FeatureSlice[] = [
    { id: FOUNDATION_ID, kind: "foundation" },
    { id: AUTH_ID, kind: "auth" },
    ...entitySlices,
    { id: ACCOUNT_ID, kind: "account" },
    { id: PAGES_ID, kind: "pages" },
    { id: FINISH_ID, kind: "finish" },
  ];
  return all.filter((slice, index) => usedIds.has(slice.id) && all.findIndex((other) => other.id === slice.id) === index);
}

function draftSliceId(draft: SliceDraft, pageIds: ReadonlyMap<string, string>, apiIds: ReadonlyMap<string, string>): string {
  if (draft.type === "page") return pageIds.get(draft.key) ?? PAGES_ID;
  if (draft.type === "api") return apiIds.get(draft.key) ?? FOUNDATION_ID;
  if (draft.type === "auth") return AUTH_ID;
  return FINISH_TASK_TYPES.has(draft.type) ? FINISH_ID : FOUNDATION_ID;
}

export function assignSlices(blueprint: Blueprint, drafts: readonly SliceDraft[], keys: SliceKeys): SliceAssignment {
  const candidates = entityCandidates(blueprint);
  const pageIds = new Map(blueprint.pages.map((page) => [keys.page(page.route), pageSliceId(page, blueprint, candidates)]));
  const pagedEntityIds = new Set(pageIds.values());
  const apiIds = new Map(
    candidates
      .filter((entity) => pagedEntityIds.has(entitySliceId(entity)))
      .map((entity) => [keys.api(entity.name), entitySliceId(entity)]),
  );
  const idByKey = new Map(drafts.map((draft) => [draft.key, draftSliceId(draft, pageIds, apiIds)]));
  const slices = orderedSlices(candidates, new Set(idByKey.values()));
  const position = new Map(slices.map((slice, index) => [slice.id, index]));
  const indexByKey = new Map([...idByKey].map(([key, id]) => [key, position.get(id) ?? 0]));
  return { slices, indexByKey };
}
