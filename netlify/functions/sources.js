const { getCustomSources, addCustomSource, BUILTIN_SOURCES } = require("./_lib/store");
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
  if (event.httpMethod === "GET") {
    const custom = await getCustomSources();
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
    const custom = await getCustomSources();
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `source-${Date.now()}`;
    if (BUILTIN_SOURCES.some((s) => s.id === id) || custom.some((s) => s.id === id)) {
      return { statusCode: 409, headers: JSON_HEADERS, body: JSON.stringify({ error: "Cette source existe déjà." }) };
    }
    const entry = { id, label, description: "Ajoutée manuellement — aucune API connectée pour l'instant.", active: false };
    await addCustomSource(entry);
    return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ sources: [...BUILTIN_SOURCES, ...custom, { ...entry, builtin: false }] }) };
  }

  return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: "Méthode non autorisée." }) };
}
