import type { SelectedIntegration } from "./store";

export function composeIntegrationPrompt(integration: SelectedIntegration, userText: string): string {
  const request = userText.trim();
  if (!request) return integration.basePrompt;
  return `${integration.basePrompt}\n\nHow I want ${integration.name} used in this app: ${request}`;
}
