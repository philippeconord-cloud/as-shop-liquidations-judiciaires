// Accès aux magasins Netlify Blobs utilisés par l'application.
const { getStore } = require("@netlify/blobs");

function credentialsStore() {
  return getStore("as-shop-auth");
}

function sourcesStore() {
  return getStore("as-shop-sources");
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

module.exports = { credentialsStore, sourcesStore, BUILTIN_SOURCES };
