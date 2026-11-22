export interface AnalyzeTopic {
  readonly need: string;
  readonly text: string;
}

export interface AnalyzeInput {
  prompt: string;
  hasBuiltApp: boolean;
  hasAttachments: boolean;
  recentMessages: readonly string[];
  topics?: readonly AnalyzeTopic[];
}
