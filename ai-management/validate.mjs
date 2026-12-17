import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { planTask, getAgentRoster } from "./orchestrator.mjs";

const [config, policy, queue] = await Promise.all([
  readFile(new URL("./agents.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("./approval-policy.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("./task-queue.json", import.meta.url), "utf8").then(JSON.parse)
]);

assert.equal(config.project, "AMSSS AI MANAGEMENT");
assert.equal(config.agents.length, 6);
assert.equal(getAgentRoster().length, 6);
assert.equal(queue.schemaVersion, 1);
assert.deepEqual(queue.tasks, []);
assert.ok(policy.approvalRequired.includes("publish_or_schedule"));
assert.ok(policy.approvalRequired.includes("reply_to_customer"));

assert.equal(planTask("Prépare une campagne Facebook").assignedAgent, "strategy");
assert.equal(planTask("Rédige un script vidéo TikTok").assignedAgent, "content");
assert.equal(planTask("Classe ce commentaire client").assignedAgent, "community");
assert.equal(planTask("Analyse les performances").assignedAgent, "analytics");
assert.equal(planTask("Prépare une publication").requiresHumanApproval, true);
assert.equal(planTask("Supprimer une publication").requiresHumanApproval, true);

console.log("AMSSS AI MANAGEMENT: validation réussie — 6 agents, règles et routage vérifiés.");
