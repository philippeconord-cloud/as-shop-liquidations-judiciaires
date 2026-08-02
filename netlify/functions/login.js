const { credentialsStore } = require("./_lib/store");
const { hashPassword, verifyPassword, signToken } = require("./_lib/auth");

const JSON_HEADERS = { "Content-Type": "application/json" };

exports.handler = async (event) => {
  try {
    return await handleLogin(event);
  } catch (err) {
    return { statusCode: 500, headers: JSON_HEADERS, body: JSON.stringify({ error: `Erreur serveur : ${err.message}` }) };
  }
};

async function handleLogin(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: JSON_HEADERS, body: JSON.stringify({ error: "Méthode non autorisée." }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Requête invalide." }) };
  }

  const identifiant = (body.identifiant || "").trim();
  const code = body.code || "";
  if (!identifiant || !code) {
    return { statusCode: 400, headers: JSON_HEADERS, body: JSON.stringify({ error: "Identifiant et code confidentiel requis." }) };
  }

  const store = credentialsStore();
  let record = await store.get("credentials", { type: "json" });

  if (!record) {
    // Amorçage initial : au tout premier login, on crée le compte à partir des
    // identifiants fournis (aucun compte n'existe encore côté serveur). Cela évite
    // une étape de configuration manuelle en plus des variables d'environnement.
    const bootstrapUser = process.env.ADMIN_USERNAME_INITIAL;
    const bootstrapPass = process.env.ADMIN_PASSWORD_INITIAL;
    if (bootstrapUser && bootstrapPass) {
      record = { username: bootstrapUser, passwordHash: hashPassword(bootstrapPass) };
      await store.setJSON("credentials", record);
    } else {
      return {
        statusCode: 401,
        headers: JSON_HEADERS,
        body: JSON.stringify({
          error:
            "Aucun compte configuré. Définissez ADMIN_USERNAME_INITIAL et ADMIN_PASSWORD_INITIAL dans les variables d'environnement Netlify, puis reconnectez-vous.",
        }),
      };
    }
  }

  const userMatches = identifiant.toLowerCase() === String(record.username).toLowerCase();
  const codeMatches = verifyPassword(code, record.passwordHash);

  if (!userMatches || !codeMatches) {
    return { statusCode: 401, headers: JSON_HEADERS, body: JSON.stringify({ error: "Identifiant ou code confidentiel incorrect." }) };
  }

  const token = signToken({ u: record.username });
  return { statusCode: 200, headers: JSON_HEADERS, body: JSON.stringify({ token, username: record.username }) };
}
