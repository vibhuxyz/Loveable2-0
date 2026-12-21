import { SHOWCASES } from "./cases";
import { report } from "./report";
import { runShowcase } from "./run";

const CONCURRENCY = 3;
const signal = new AbortController().signal;
const trials = [];
for (let start = 0; start < SHOWCASES.length; start += CONCURRENCY) {
  const batch = SHOWCASES.slice(start, start + CONCURRENCY);
  trials.push(...await Promise.all(batch.map((example) => runShowcase(example, signal))));
}
process.stdout.write(report(trials));
if (trials.some((trial) => !trial.passed)) process.exitCode = 1;
