import { MongoClient } from "mongodb";
import { redactSecrets } from "@repo/contracts";
import { getProjectRuntimeMongoUri } from "../lib/project-database-env";

const PROBE_TIMEOUT_MS = 5_000;
const MAX_COLLECTIONS = 40;
const PROBE_COLLECTION = "_appwright_probe";

export interface CollectionCount {
  readonly name: string;
  readonly count: number;
}

export type DatabaseProbe =
  | { readonly kind: "reachable"; readonly latencyMs: number; readonly collections: readonly CollectionCount[]; readonly hiddenCollections: number; readonly writeProbe: "passed" | string }
  | { readonly kind: "unreachable"; readonly message: string };

async function writeProbe(client: MongoClient, now: Date): Promise<"passed" | string> {
  const probes = client.db().collection(PROBE_COLLECTION);
  const inserted = await probes.insertOne({ probedAt: now });
  const found = await probes.findOne({ _id: inserted.insertedId });
  await probes.deleteOne({ _id: inserted.insertedId });
  return found ? "passed" : "the probe document was written but could not be read back";
}

async function collectionCounts(client: MongoClient): Promise<{ collections: CollectionCount[]; hidden: number }> {
  const names = (await client.db().listCollections({}, { nameOnly: true }).toArray()).map((entry) => entry.name).filter((name) => name !== PROBE_COLLECTION).sort();
  const shown = names.slice(0, MAX_COLLECTIONS);
  const counts = await Promise.all(shown.map((name) => client.db().collection(name).estimatedDocumentCount()));
  return { collections: shown.map((name, index) => ({ name, count: counts[index] ?? 0 })), hidden: names.length - shown.length };
}

export async function probeDatabase(uri: string, now: Date): Promise<DatabaseProbe> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: PROBE_TIMEOUT_MS, connectTimeoutMS: PROBE_TIMEOUT_MS });
  const started = performance.now();
  try {
    await client.connect();
    await client.db().command({ ping: 1 });
    const latencyMs = Math.round(performance.now() - started);
    const [{ collections, hidden }, probe] = await Promise.all([collectionCounts(client), writeProbe(client, now)]);
    return { kind: "reachable", latencyMs, collections, hiddenCollections: hidden, writeProbe: probe };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { kind: "unreachable", message: redactSecrets(message, [uri]) };
  } finally {
    await client.close();
  }
}

export async function probeDevelopmentDatabase(projectId: string, now: Date): Promise<DatabaseProbe> {
  const uri = await getProjectRuntimeMongoUri({ projectId, environment: "development" });
  return probeDatabase(uri, now);
}
