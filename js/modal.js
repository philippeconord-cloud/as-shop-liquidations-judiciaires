// Pop-up de détail d'une annonce : carte de localisation, description complète,
// contact du liquidateur (extrait du texte BODACC quand disponible), et liens utiles.
//
// BODACC ne fournit ni photos, ni documents joints, ni fiche de contact structurée du
// liquidateur : ces champs sont donc affichés avec leurs limites assumées plutôt que
// simulés. Le contact du liquidateur, quand il est mentionné dans le complément de
// jugement, est extrait par une expression régulière (best effort).

const GEOCODE_BASE = "https://data.geopf.fr/geocodage/search/";
let leafletMap = null;
let leafletMarker = null;

function extractLiquidateur(complement) {
  if (!complement) return null;
  const m = complement.match(/(?:liquidateur judiciaire|mandataire liquidateur|liquidateur)\s*:?\s*([^.]+\.)/i);
  return m ? m[1].trim() : null;
}

function els(id) { return document.getElementById(id); }

function ensureMap() {
  if (leafletMap) return leafletMap;
  leafletMap = L.map("modal-map", { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
  }).addTo(leafletMap);
  return leafletMap;
}

async function geocodeAndShowMap(record) {
  const mapEmpty = els("modal-map-empty");
  mapEmpty.hidden = false;
  mapEmpty.textContent = "Localisation…";

  const query = [record.ville, record.cp].filter(Boolean).join(" ");
  if (!query) {
    mapEmpty.textContent = "Localisation non disponible.";
    return;
  }

  try {
    const params = new URLSearchParams({ q: query, limit: "1" });
    if (record.cp) params.set("postcode", record.cp);
    const res = await fetch(`${GEOCODE_BASE}?${params.toString()}`);
    if (!res.ok) throw new Error("geocode failed");
    const data = await res.json();
    const feature = data.features && data.features[0];
    if (!feature) throw new Error("no match");

    const [lon, lat] = feature.geometry.coordinates;
    mapEmpty.hidden = true;
    const map = ensureMap();
    // Le conteneur est déjà visible à ce stade (la pop-up est ouverte depuis
    // l'appel à openRecordModal, avant même le lancement du géocodage).
    map.invalidateSize();
    map.setView([lat, lon], 11);
    if (leafletMarker) leafletMarker.remove();
    leafletMarker = L.marker([lat, lon]).addTo(map);
  } catch (e) {
    mapEmpty.hidden = false;
    mapEmpty.textContent = "Localisation approximative indisponible.";
  }
}

function openRecordModal(record) {
  els("modal-title").textContent = record.nom;

  const badges = [record.goodsLabel, record.sectorLabel, [record.ville, record.deptNom].filter(Boolean).join(" · "), record.region]
    .filter(Boolean)
    .map((t) => `<span class="badge">${escapeHtml(t)}</span>`)
    .join("");
  els("modal-badges").innerHTML = badges;

  const descParts = [];
  if (record.formeJuridique) descParts.push(record.formeJuridique);
  if (record.activite) descParts.push(record.activite);
  if (record.adresseLigne) descParts.push(`Adresse : ${record.adresseLigne}, ${record.cp} ${record.ville}`.trim());
  if (record.tribunal) descParts.push(`Tribunal : ${record.tribunal}`);
  if (record.complement) descParts.push(record.complement);
  els("modal-description").textContent = descParts.filter(Boolean).join(" — ") || "Aucune description disponible pour cette annonce.";

  const liquidateur = extractLiquidateur(record.complement);
  els("modal-liquidateur").textContent = liquidateur
    || "Non communiqué dans l'annonce BODACC — consultez l'avis officiel pour les coordonnées du mandataire.";

  els("modal-photos").innerHTML = `<div class="modal-photo-placeholder" title="BODACC ne fournit pas de photos">🖼</div>`;

  els("modal-notice").textContent =
    "BODACC (source utilisée pour cette annonce) ne publie ni photos, ni documents joints, ni fiche de contact structurée du liquidateur. "
    + "Pour ces informations, consultez l'avis officiel ci-dessous ou recherchez l'entreprise sur Interencheres.";

  const linkBodacc = els("modal-link-bodacc");
  linkBodacc.href = record.urlOfficiel;

  const linkInterencheres = els("modal-link-interencheres");
  linkInterencheres.href = `https://www.interencheres.com/recherche/?recherche=${encodeURIComponent(record.nom)}`;

  els("modal-backdrop").hidden = false;
  document.body.style.overflow = "hidden";

  geocodeAndShowMap(record);
}

function closeRecordModal() {
  els("modal-backdrop").hidden = true;
  document.body.style.overflow = "";
}

document.addEventListener("DOMContentLoaded", () => {
  els("modal-close").addEventListener("click", closeRecordModal);
  els("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeRecordModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els("modal-backdrop").hidden) closeRecordModal();
  });
});
