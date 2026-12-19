import { useAgentStore } from "../store/agentStore";
import { AgentBlock } from "../transcript";

export function StreamingBlock() {
  const delta = useAgentStore((state) => state.delta);
  return delta ? <AgentBlock text={delta} isStreaming /> : null;
}
