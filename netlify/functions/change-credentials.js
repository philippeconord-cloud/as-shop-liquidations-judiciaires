const { credentialsStore } = require("./_lib/store");
const { hashPassword, verifyPassword, signToken, requireAuth } = require("./_lib/auth");

const JSON_HEADERS = { "Content-Type": "application/json" };

exports.handler = async (event) => {
  try {
    return await handleChangeCredentials(event);
  } catch (err) {
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: `Erreur serveur : ${err.message}` }) };
  }
};

async function handleChangeCredentials(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: "Méthode non autorisée." }) };
  }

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

  const { currentCode, newIdentifiant, newCode } = body;
  if (!currentCode || !newIdentifiant || !newCode) {
    return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Champs manquants." }) };
  }
  if (String(newCode).length < 4) {
    return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Le nouveau code confidentiel doit contenir au moins 4 caractères." }) };
  }

  const store = credentialsStore();
  const record = await store.get("credentials", { type: "json" });
  if (!record || !verifyPassword(currentCode, record.passwordHash)) {
    return { statusCode: 401, headers: JSON_HEADERS, body: JSON.stringify({ error: "Code confidentiel actuel incorrect." }) };
  }

  const updated = { username: String(newIdentifiant).trim(), passwordHash: hashPassword(newCode) };
  await store.setJSON("credentials", updated);

  const token = signToken({ u: updated.username });
  return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ token, username: updated.username }) };
}
