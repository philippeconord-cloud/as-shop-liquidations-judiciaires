// Accès à la base Netlify Database (Postgres). On utilise le pool `pg` classique
// exposé par @netlify/database plutôt que son API "waddler" (tagged templates),
// pour rester sur du SQL paramétré standard, simple à relire et à faire évoluer.
const { getDatabase } = require("@netlify/database");

let pool;
function getPool() {
  if (!pool) {
    // L'injection automatique de NETLIFY_DB_URL n'a pas fonctionné sur ce site
    // (même symptôme que Netlify Blobs). DATABASE_URL est la chaîne "Lire et
    // écrire" copiée manuellement depuis l'onglet Database du site, en secours.
    const connectionString = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL;
    pool = getDatabase(connectionString ? { connectionString } : {}).pool;
  }
  return pool;
}

let schemaReady;
async function ensureSchema() {
  if (schemaReady) return schemaReady;
  schemaReady = getPool().query(`
    CREATE TABLE IF NOT EXISTS credentials (
      id INTEGER PRIMARY KEY DEFAULT 1,
      username TEXT NOT NULL,
      password_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      description TEXT NOT NULL,
      active BOOLEAN NOT NULL DEFAULT false
    );
  `);
  return schemaReady;
}

async function query(text, params) {
  await ensureSchema();
  return getPool().query(text, params);
}

module.exports = { query };
