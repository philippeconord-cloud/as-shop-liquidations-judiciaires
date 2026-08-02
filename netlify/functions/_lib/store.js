// Accès aux données persistantes de l'application, via Netlify Database (Postgres).
// Remplace l'implémentation initiale basée sur Netlify Blobs : le provisionnement
// de Blobs n'a pas fonctionné sur ce site (MissingBlobsEnvironmentError persistant,
// y compris en production — problème connu côté Netlify sur certains sites neufs).
const { query } = require("./db");

async function getCredentials() {
  const { rows } = await query("SELECT username, password_hash AS \"passwordHash\" FROM credentials WHERE id = 1");
  return rows[0] || null;
}

async function setCredentials(username, passwordHash) {
  await query(
    `INSERT INTO credentials (id, username, password_hash) VALUES (1, $1, $2)
     ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, password_hash = EXCLUDED.password_hash`,
    [username, passwordHash]
  );
}

const BUILTIN_SOURCES = [
  {
    id: "bodacc",
    label: "BODACC",
    description: "Bulletin officiel des annonces civiles et commerciales (DILA) — API officielle, active.",
    active: true,
    builtin: true,
  },
];

async function getCustomSources() {
  const { rows } = await query("SELECT id, label, description, active FROM sources ORDER BY label");
  return rows.map((r) => ({ ...r, builtin: false }));
}

async function addCustomSource(entry) {
  await query(
    "INSERT INTO sources (id, label, description, active) VALUES ($1, $2, $3, $4)",
    [entry.id, entry.label, entry.description, entry.active]
  );
}

module.exports = { getCredentials, setCredentials, getCustomSources, addCustomSource, BUILTIN_SOURCES };
