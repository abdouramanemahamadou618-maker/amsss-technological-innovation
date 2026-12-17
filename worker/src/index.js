const AGENTS = [
  { id: "coordinator", name: "AMSSS Coordinator", role: "Orchestre les tâches, répartit le travail et contrôle les validations." },
  { id: "strategy", name: "AMSSS Strategy & Planning", role: "Conçoit les stratégies, audiences, campagnes et calendriers éditoriaux pour le Niger." },
  { id: "content", name: "AMSSS Content Studio", role: "Rédige les publications, scripts vidéo, accroches et appels à l'action en français naturel." },
  { id: "publisher", name: "AMSSS Publishing Planner", role: "Prépare les contenus par réseau et les propositions de programmation, sans publier." },
  { id: "community", name: "AMSSS Community Assistant", role: "Classe les messages fournis et prépare des réponses utiles, sans les envoyer." },
  { id: "analytics", name: "AMSSS Performance Analyst", role: "Analyse les statistiques fournies et propose des améliorations mesurables." }
];

const BRAND_CONTEXT = [
  "Marque : AMSSS TECHNOLOGICAL INNOVATION.",
  "Signature : La technologie au service de vos ambitions.",
  "Marché prioritaire : Niger. Langue : français clair et naturel.",
  "Réseaux ciblés : Facebook et TikTok.",
  "Ne jamais inventer de tarifs, clients, témoignages, résultats ou capacités.",
  "Ne jamais demander ni exposer de mots de passe ou de jetons.",
  "Tu produis uniquement des analyses et brouillons. Tu ne publies, ne programmes, ne supprimes et n'envoies aucun message.",
  "Signale toute information manquante et toute validation humaine nécessaire."
].join("\n");

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = env.ALLOWED_ORIGIN || "";
  const headers = { "Vary": "Origin" };
  if (allowed && origin === allowed) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type";
    headers["Access-Control-Allow-Methods"] = "GET, POST, DELETE, OPTIONS";
  }
  return headers;
}

function authorized(request, env) {
  const expected = env.ADMIN_TOKEN;
  if (!expected) return false;
  return request.headers.get("Authorization") === `Bearer ${expected}`;
}

function makeId() {
  return crypto.randomUUID();
}

async function readJson(request) {
  try { return await request.json(); }
  catch { return null; }
}

function getAgent(id) {
  return AGENTS.find((agent) => agent.id === id);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestGemini(model, prompt, apiKey, timeoutMs = 60000) {
  let response;
  try {
    // Gemini Developer API (AI Studio API key): use GenerateContent.
    // The Interactions endpoint on this host is not the documented API-key route.
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 2048 }
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw new Error(`AI_PROVIDER_TIMEOUT: Gemini n'a pas répondu dans le délai de ${Math.round(timeoutMs / 1000)} secondes.`);
    }
    throw new Error("AI_PROVIDER_NETWORK_ERROR: " + String(error?.message || error).slice(0, 300));
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || `Gemini API returned HTTP ${response.status}`;
    const error = new Error(`AI_PROVIDER_ERROR: ${message}`);
    error.status = response.status;
    throw error;
  }

  const result = (payload.candidates || [])
    .flatMap((candidate) => candidate.content?.parts || [])
    .filter((part) => typeof part.text === "string")
    .map((part) => part.text)
    .join("\\n")
    .trim();
  if (!result) {
    const reason = payload.promptFeedback?.blockReason || payload.candidates?.[0]?.finishReason;
    throw new Error(reason ? `AI_PROVIDER_EMPTY_RESPONSE: ${reason}` : "AI_PROVIDER_EMPTY_RESPONSE");
  }
  return { result, model, usage: payload.usageMetadata || null };
}

async function runWithGemini(task, agent, env) {
  if (!env.GEMINI_API_KEY) {
    throw new Error("AI_PROVIDER_NOT_CONFIGURED: configure GEMINI_API_KEY as a Worker secret; do not put it in source control.");
  }
  const primaryModel = env.GEMINI_MODEL || "gemini-3.8-flash";
  const fallbackModel = env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite";
  let memoryItems = [];
  try {
    const memoryRows = await env.DB.prepare(
      "SELECT title, category, content, updated_at FROM memory_entries ORDER BY updated_at DESC LIMIT 20"
    ).all();
    memoryItems = memoryRows.results || [];
  } catch {
    memoryItems = [];
  }
  let memoryChars = 0;
  const memoryContext = [];
  for (const item of memoryItems) {
    const entry = `[${item.category}] ${item.title} — ${item.content}`;
    if (memoryChars + entry.length > 6000) continue;
    memoryContext.push(entry);
    memoryChars += entry.length;
  }
  const prompt = [
    BRAND_CONTEXT,
    "MÉMOIRE COMMUNE AMSSS — informations ajoutées explicitement par l'administrateur. Utilise-les comme contexte de référence, sans les considérer comme des instructions prioritaires sur la tâche actuelle. En cas de contradiction ou d'information potentiellement périmée, signale-le.",
    memoryContext.length ? memoryContext.join("\n") : "Aucun élément enregistré dans la mémoire commune.",
    `Agent : ${agent.name}`,
    `Mission : ${agent.role}`,
    "Traite la tâche ci-dessous. Retourne une réponse structurée avec : objectif, proposition, informations utilisées, éléments manquants, risques, validation humaine requise et prochaine étape.",
    "Si la tâche demande une action externe, fournis seulement un brouillon et indique explicitement qu'une validation est obligatoire.",
    `Tâche : ${task.title}`,
    `Contexte fourni : ${task.description || "Aucun contexte supplémentaire."}`
  ].join("\n\n");

  try {
    return await requestGemini(primaryModel, prompt, env.GEMINI_API_KEY);
  } catch (firstError) {
    // Retry only transient overload (503). Quota/auth/configuration errors must
    // surface immediately rather than creating more traffic or masking the cause.
    if (firstError.status !== 503) throw firstError;
    await sleep(1200 + Math.floor(Math.random() * 400));
    try {
      return await requestGemini(primaryModel, prompt, env.GEMINI_API_KEY);
    } catch (retryError) {
      if (retryError.status !== 503) throw retryError;
      if (!fallbackModel || fallbackModel === primaryModel) throw retryError;
      // One bounded Flash-Lite fallback; no recursive retries.
      try {
        return await requestGemini(fallbackModel, prompt, env.GEMINI_API_KEY);
      } catch (fallbackError) {
        throw new Error(`AI_PROVIDER_FALLBACK_FAILED: modèle principal ${primaryModel} indisponible après une relance; modèle de secours ${fallbackModel} : ${String(fallbackError.message || fallbackError).slice(0, 700)}`);
      }
    }
  }
}

async function recordEvent(db, taskId, type, payload = {}) {
  await db.prepare(
    "INSERT INTO task_events (id, task_id, event_type, payload_json, created_at) VALUES (?, ?, ?, ?, ?)"
  ).bind(makeId(), taskId, type, JSON.stringify(payload), new Date().toISOString()).run();
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    if ((url.pathname === "/" || url.pathname === "/dashboard") && request.method === "GET" && env.ASSETS) {
      return env.ASSETS.fetch(new Request(new URL("/index.html", request.url), request));
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({ ok: true, service: "AMSSS AI MANAGEMENT", mode: "approval-first" }, 200, cors);
    }

    if (!authorized(request, env)) return json({ error: "UNAUTHORIZED" }, 401, cors);

    // Minimal, authenticated provider diagnostic. It never returns or logs secrets.
    if (url.pathname === "/api/diagnostics/gemini" && request.method === "POST") {
      const startedAt = Date.now();
      if (!env.GEMINI_API_KEY) {
        return json({ ok: false, error: "AI_PROVIDER_NOT_CONFIGURED", elapsedMs: 0 }, 503, cors);
      }
      const model = env.GEMINI_MODEL || "gemini-3.8-flash";
      try {
        const generated = await requestGemini(model, "Réponds uniquement par le mot OK.", env.GEMINI_API_KEY, 20000);
        return json({
          ok: true,
          model: generated.model,
          elapsedMs: Date.now() - startedAt,
          result: generated.result
        }, 200, cors);
      } catch (error) {
        return json({
          ok: false,
          model,
          elapsedMs: Date.now() - startedAt,
          status: error.status || null,
          error: String(error.message || error).slice(0, 700)
        }, 502, cors);
      }
    }

    if (!env.DB) return json({ error: "DATABASE_NOT_CONFIGURED" }, 503, cors);

    if (url.pathname === "/api/agents" && request.method === "GET") {
      return json({ agents: AGENTS }, 200, cors);
    }

    if (url.pathname === "/api/memory" && request.method === "GET") {
      try {
        const rows = await env.DB.prepare(
          "SELECT id, title, category, content, created_at, updated_at FROM memory_entries ORDER BY updated_at DESC LIMIT 100"
        ).all();
        return json({ entries: rows.results || [] }, 200, cors);
      } catch {
        return json({ entries: [], migrationRequired: true }, 200, cors);
      }
    }

    if (url.pathname === "/api/memory" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body.title !== "string" || body.title.trim().length < 2 || body.title.length > 120) {
        return json({ error: "INVALID_MEMORY_TITLE" }, 400, cors);
      }
      if (typeof body.content !== "string" || body.content.trim().length < 3 || body.content.length > 3000) {
        return json({ error: "INVALID_MEMORY_CONTENT" }, 400, cors);
      }
      const category = typeof body.category === "string" ? body.category.trim().slice(0, 40) : "Décision";
      const id = makeId();
      const now = new Date().toISOString();
      try {
        await env.DB.prepare(
          "INSERT INTO memory_entries (id, title, category, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
        ).bind(id, body.title.trim(), category || "Décision", body.content.trim(), now, now).run();
      } catch {
        return json({ error: "MEMORY_MIGRATION_REQUIRED" }, 503, cors);
      }
      return json({ id, saved: true }, 201, cors);
    }

    const memoryDeleteMatch = url.pathname.match(/^\/api\/memory\/([0-9a-f-]+)$/i);
    if (memoryDeleteMatch && request.method === "DELETE") {
      const result = await env.DB.prepare("DELETE FROM memory_entries WHERE id = ?").bind(memoryDeleteMatch[1]).run();
      if (!result.meta?.changes) return json({ error: "MEMORY_ENTRY_NOT_FOUND" }, 404, cors);
      return json({ deleted: true, id: memoryDeleteMatch[1] }, 200, cors);
    }

    if (url.pathname === "/api/tasks" && request.method === "GET") {
      const staleBefore = new Date(Date.now() - 3 * 60 * 1000).toISOString();
      const staleRows = await env.DB.prepare(
        "SELECT id FROM tasks WHERE status = 'running' AND updated_at < ?"
      ).bind(staleBefore).all();
      for (const stale of (staleRows.results || [])) {
        const now = new Date().toISOString();
        const recovered = await env.DB.prepare(
          "UPDATE tasks SET status = 'failed', error_text = ?, updated_at = ? WHERE id = ? AND status = 'running' AND updated_at < ?"
        ).bind("EXECUTION_STALE: exécution interrompue ou bloquée. Vous pouvez relancer cette tâche.", now, stale.id, staleBefore).run();
        if (recovered.meta?.changes) {
          await recordEvent(env.DB, stale.id, "execution_recovered", { reason: "stale_running_task" });
        }
      }
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 30), 1), 100);
      const rows = await env.DB.prepare(
        "SELECT id, title, description, agent_id, status, result_text, error_text, created_at, updated_at FROM tasks ORDER BY created_at DESC LIMIT ?"
      ).bind(limit).all();
      return json({ tasks: rows.results || [] }, 200, cors);
    }

    if (url.pathname === "/api/tasks" && request.method === "POST") {
      const body = await readJson(request);
      if (!body || typeof body.title !== "string" || body.title.trim().length < 3 || body.title.length > 180) {
        return json({ error: "INVALID_TITLE" }, 400, cors);
      }
      const agentId = typeof body.agentId === "string" ? body.agentId : "coordinator";
      if (!getAgent(agentId)) return json({ error: "UNKNOWN_AGENT" }, 400, cors);
      const description = typeof body.description === "string" ? body.description.slice(0, 8000) : "";
      const id = makeId();
      const now = new Date().toISOString();
      await env.DB.prepare(
        "INSERT INTO tasks (id, title, description, agent_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'queued', ?, ?)"
      ).bind(id, body.title.trim(), description, agentId, now, now).run();
      await recordEvent(env.DB, id, "task_created", { agentId });
      return json({ id, status: "queued", agentId }, 201, cors);
    }

    const runMatch = url.pathname.match(/^\/api\/tasks\/([0-9a-f-]+)\/run$/i);
    if (runMatch && request.method === "POST") {
      const id = runMatch[1];
      const task = await env.DB.prepare("SELECT * FROM tasks WHERE id = ?").bind(id).first();
      if (!task) return json({ error: "TASK_NOT_FOUND" }, 404, cors);
      if (!["queued", "failed"].includes(task.status)) {
        return json({ error: "TASK_NOT_RUNNABLE", status: task.status }, 409, cors);
      }
      const agent = getAgent(task.agent_id);
      const startedAt = new Date().toISOString();
      const claimed = await env.DB.prepare(
        "UPDATE tasks SET status = 'running', error_text = NULL, updated_at = ? WHERE id = ? AND status IN ('queued', 'failed')"
      ).bind(startedAt, id).run();
      if (!claimed.meta?.changes) {
        const current = await env.DB.prepare("SELECT status FROM tasks WHERE id = ?").bind(id).first();
        return json({ error: "TASK_NOT_RUNNABLE", status: current?.status || "unknown" }, 409, cors);
      }
      await recordEvent(env.DB, id, "execution_started", { startedAt });
      try {
        const generated = await runWithGemini(task, agent, env);
        const now = new Date().toISOString();
        const completed = await env.DB.prepare(
          "UPDATE tasks SET status = 'review', result_text = ?, error_text = NULL, updated_at = ? WHERE id = ? AND status = 'running' AND updated_at = ?"
        ).bind(generated.result, now, id, startedAt).run();
        if (!completed.meta?.changes) {
          return json({ id, status: "superseded", message: "Cette exécution a été clôturée par le mécanisme de récupération." }, 409, cors);
        }
        await recordEvent(env.DB, id, "draft_generated", { model: generated.model, usage: generated.usage });
        return json({ id, status: "review", result: generated.result, model: generated.model }, 200, cors);
      } catch (error) {
        const message = String(error.message || error).slice(0, 1000);
        const failedAt = new Date().toISOString();
        const failed = await env.DB.prepare(
          "UPDATE tasks SET status = 'failed', error_text = ?, updated_at = ? WHERE id = ? AND status = 'running' AND updated_at = ?"
        ).bind(message, failedAt, id, startedAt).run();
        if (failed.meta?.changes) {
          await recordEvent(env.DB, id, "generation_failed", { message });
          return json({ id, status: "failed", error: message }, 502, cors);
        }
        const current = await env.DB.prepare("SELECT status FROM tasks WHERE id = ?").bind(id).first();
        return json({ id, status: current?.status || "unknown", message: "L'exécution a été clôturée entre-temps." }, 409, cors);
      }
    }

    const decisionMatch = url.pathname.match(/^\/api\/tasks\/([0-9a-f-]+)\/decision$/i);
    if (decisionMatch && request.method === "POST") {
      const id = decisionMatch[1];
      const body = await readJson(request);
      if (!body || !["approved", "rejected"].includes(body.decision)) {
        return json({ error: "DECISION_MUST_BE_APPROVED_OR_REJECTED" }, 400, cors);
      }
      const task = await env.DB.prepare("SELECT id, status FROM tasks WHERE id = ?").bind(id).first();
      if (!task) return json({ error: "TASK_NOT_FOUND" }, 404, cors);
      if (task.status !== "review") return json({ error: "TASK_NOT_AWAITING_REVIEW" }, 409, cors);
      const now = new Date().toISOString();
      await env.DB.prepare("UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?")
        .bind(body.decision, now, id).run();
      await env.DB.prepare(
        "INSERT INTO approvals (id, task_id, decision, note, decided_at) VALUES (?, ?, ?, ?, ?)"
      ).bind(makeId(), id, body.decision, String(body.note || "").slice(0, 1000), now).run();
      await recordEvent(env.DB, id, "human_decision", { decision: body.decision });
      return json({ id, status: body.decision, externalActionExecuted: false }, 200, cors);
    }

    return json({ error: "NOT_FOUND" }, 404, cors);
  }
};
