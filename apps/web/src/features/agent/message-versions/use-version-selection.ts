import { useMemo, useState } from "react";
import { latestPromptGroup } from "@repo/contracts";
import type { Msg } from "../schemas/agentSchemas";

interface VersionChoice {
  readonly rootSeq: number;
  readonly versionCount: number;
  readonly seq: number;
}

export function useVersionSelection(messages: readonly Msg[]) {
  const [choice, setChoice] = useState<VersionChoice | null>(null);
  const latest = useMemo(() => latestPromptGroup(messages), [messages]);
  const selectedByRoot = useMemo(() => {
    const isCurrent = choice && latest && choice.rootSeq === latest.rootSeq && choice.versionCount === latest.versionSeqs.length;
    return isCurrent ? new Map([[choice.rootSeq, choice.seq]]) : new Map<number, number>();
  }, [choice, latest]);

  const select = (rootSeq: number, seq: number) => {
    if (!latest) return;
    setChoice({ rootSeq, versionCount: latest.versionSeqs.length, seq });
  };
  return { selectedByRoot, select };
}
