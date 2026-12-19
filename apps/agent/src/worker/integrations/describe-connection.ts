import { AGENT_TOOL_RESULT_MARKERS, renderIntegrationContract } from "@repo/contracts";
import type { IntegrationRequestOutcome } from "@repo/db";

function modeLabel(credentialMode: string | undefined): string {
  return credentialMode === "APPWRITE_MANAGED" ? "the Loveable2.0 test key" : "the user's own key";
}

export function describeConnection(outcome: IntegrationRequestOutcome): string {
  if (outcome.status !== "CONNECTED") {
    return `${outcome.provider} was not connected (${outcome.status.toLowerCase()}). Build the feature against the gateway anyway, keep it disabled with a clear message, and tell the user to connect ${outcome.provider} from Connectors.`;
  }
  if (outcome.provider === "mongodb") {
    return `The database ${AGENT_TOOL_RESULT_MARKERS.integrationConnected} using ${outcome.credentialMode === "APPWRITE_MANAGED" ? "the Loveable2.0 database" : "the user's own MongoDB URI"}. Read it from process.env.MONGODB_URI on the server.`;
  }
  const contract = renderIntegrationContract(outcome.provider);
  const usage = contract ? `\nContract:\n${contract}` : "";
  return `${outcome.provider} ${AGENT_TOOL_RESULT_MARKERS.integrationConnected} using ${modeLabel(outcome.credentialMode)}.${usage}`;
}
