import { digestObservations } from "./progress";

export class EvidenceLog {
  private readonly observations: string[] = [];

  record(toolName: string, output: string): void {
    this.observations.push(`${toolName}\n${output}`);
  }

  hasEvidence(): boolean {
    return this.observations.length > 0;
  }

  digest(): string {
    return digestObservations(this.observations);
  }
}
