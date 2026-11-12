export { describeResource, type FieldDescriptor, type ResourceDescriptor } from "./describe";
export { readRecordForServer } from "./server-read";
export type { SerializedRecord } from "./serialize";
export { findUnknownAccessEntries, crudConfig, resourceOrNotFound } from "./settings";
export type { CrudHooks, RecordEvent } from "./hooks";
export type { CrudConfig, ResourceConfig, Verb } from "./schema";
