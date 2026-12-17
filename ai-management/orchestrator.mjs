/**
 * AMSSS AI MANAGEMENT — lightweight, dependency-free task router.
 * This is a planning layer, not a deployed autonomous service.
 * External actions remain disabled until a trusted execution adapter is connected.
 */
import { readFile } from "node:fs/promises";

const configUrl = new URL("./agents.json", import.meta.url);
const config = JSON.parse(await readFile(configUrl, "utf8"));
const agents = new Map(config.agents.map((agent) => [agent.id, agent]));

const routes = [
  { test: /strat(e|é)gie|campagne|calendrier|audience/i, agent: "strategy" },
  { test: /publication|publier|programmer|planning/i, agent: "publisher" },
  { test: /commentaire|message|client|r(e|é)ponse|communaut(e|é)/i, agent: "community" },
  { test: /statistique|analyse|performance|r(e|é)sultat/i, agent: "analytics" },
  { test: /post|contenu|script|vid(e|é)o|caption|visuel/i, agent: "content" }
];

const approvalTerms = /publier|publication|programmer|supprimer|payer|publicit(e|é) sponsoris(e|é)e|rembourser|promettre|modifier.*compte/i;

export function planTask(task) {
  if (typeof task !== "string" || task.trim().length < 3) {
    throw new TypeError("La tâche doit contenir au moins 3 caractères.");
  }

  const normalized = task.trim();
  const selected = routes.find((route) => route.test.test(normalized))?.agent ?? "coordinator";
  const agent = agents.get(selected);

  return {
    project: config.project,
    task: normalized,
    assignedAgent: agent.id,
    assignedAgentName: agent.name,
    status: "planned",
    requiresHumanApproval: approvalTerms.test(normalized) || agent.externalActionsRequireApproval === true,
    externalActionExecuted: false,
    nextStep: "Produire un brouillon ou un plan, puis demander une validation humaine avant toute action externe."
  };
}

export function getAgentRoster() {
  return config.agents.map(({ id, name, role, limitations }) => ({
    id, name, role, ...(limitations ? { limitations } : {})
  }));
}

if (process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url) {
  const task = process.argv.slice(2).join(" ");
  if (!task) {
    console.log(JSON.stringify({ project: config.project, agents: getAgentRoster() }, null, 2));
  } else {
    console.log(JSON.stringify(planTask(task), null, 2));
  }
}
