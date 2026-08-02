const { sourcesStore, BUILTIN_SOURCES } = require("./_lib/store");
const { requireAuth } = require("./_lib/auth");

const JSON_HEADERS = { "Content-Type": "application/json" };

exports.handler = async (event) => {
  try {
    return await handleSources(event);
  } catch (err) {
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: `Erreur serveur : ${err.message}` }) };
  }
};

async function handleSources(event) {
  const store = sourcesStore();

  if (event.httpMethod === "GET") {
    const custom = (await store.get("custom", { type: "json" })) || [];
    return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ sources: [...BUILTIN_SOURCES, ...custom] }) };
  }

  if (event.httpMethod === "POST") {
    const session = requireAuth(event);
    if (!session) {
      return { statusCode: 401, headers: JSON_HEADERS, body: JSON.stringify({ error: "Session expirée, reconnectez-vous." }) };
    }
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch (e) {
      return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Requête invalide." }) };
    }
    const label = (body.label || "").trim();
    if (!label) {
      return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Nom de source requis." }) };
    }
    const custom = (await store.get("custom", { type: "json" })) || [];
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `source-${Date.now()}`;
    if (BUILTIN_SOURCES.some((s) => s.id === id) || custom.some((s) => s.id === id)) {
      return { statusCode: 409, headers: JSON_HEADERS, body: JSON.stringify({ error: "Cette source existe déjà." }) };
    }
    const entry = { id, label, description: "Ajoutée manuellement — aucune API connectée pour l'instant.", active: false, builtin: false };
    custom.push(entry);
    await store.setJSON("custom", custom);
    return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ sources: [...BUILTIN_SOURCES, ...custom] }) };
  }

  return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: "Méthode non autorisée." }) };
}
