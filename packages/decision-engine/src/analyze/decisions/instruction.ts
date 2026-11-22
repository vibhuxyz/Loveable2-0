import { OPEN_DECISION_IMPACTS, OPEN_DECISION_LIMITS } from "@repo/contracts";

const LIMITS = OPEN_DECISION_LIMITS;
const [HIGH_IMPACT, LOW_IMPACT] = OPEN_DECISION_IMPACTS;

export const DECISIONS_INSTRUCTION = [
  `This request starts a new app, so also include "decisions" and "known".`,
  `"decisions": up to ${LIMITS.maxDecisions} product decisions the request leaves open that would change what gets built. Each is`,
  `{"need": kebab-case id, "label": 1-3 word heading, "text": the question, "options": ${LIMITS.minOptions}-${LIMITS.maxOptions} short distinct answers, "defaultOptionIndex": index of the safest default, "impact": "${HIGH_IMPACT}" | "${LOW_IMPACT}"}.`,
  `Use impact "${HIGH_IMPACT}" only when the answer changes accounts, permissions, money, orders or the core data model; every other decision is "${LOW_IMPACT}".`,
  `Decisions must be about THIS product. Never list a decision the request already states, and never list visual style, colours, photos or images, languages, frameworks, hosting, or standard engineering work. Return an empty array when nothing material is open.`,
  `"known": facts the request states word for word that a question would otherwise ask, as [{"need": "business-name", "value": "Sunrise Loaves"}]. Copy each value exactly from the request; empty array if none.`,
].join("\n");
