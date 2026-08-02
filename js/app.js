// Page de recherche — interroge l'open data BODACC en direct depuis le navigateur
// (CORS ouvert, licence ouverte 2.0). Aucun backend requis pour la recherche elle-même ;
// les fonctions Netlify ne servent qu'à l'authentification et à l'administration.

const BODACC_BASE = "https://bodacc-datadila.opendatasoft.com/api/records/1.0/search/";
const ROWS_PER_PAGE = 100;
const MAX_PAGES = 150; // garde-fou : 150 x 100 = 15000 annonces max par recherche (Toute la France / 3 mois)
const JUGEMENT_PHRASE = "Jugement d'ouverture de liquidation judiciaire";

let session = null;
let allResults = [];
let resultsById = new Map();
let lastFetchRegion = undefined; // undefined = aucune recherche encore lancée
const selectedGoods = new Set();
const selectedSectors = new Set();
const searchState = { running: false, aborted: false, controller: null };

const dom = {};

function isoDate(d) { return d.toISOString().slice(0, 10); }

function dateRangeLast3Months() {
  const end = new Date();
  const start = new Date();
  start.setMonth(start.getMonth() - 3);
  return { start: isoDate(start), end: isoDate(end) };
}

function fmtDate(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

function buildUrl(region, start, end, page) {
  const params = new URLSearchParams();
  params.set("dataset", "annonces-commerciales");
  params.set("q", `"${JUGEMENT_PHRASE}" AND dateparution:[${start} TO ${end}]`);
  params.set("refine.familleavis_lib", "Procédures collectives");
  if (region) params.set("refine.region_nom_officiel", region);
  params.set("rows", String(ROWS_PER_PAGE));
  params.set("start", String(page * ROWS_PER_PAGE));
  return `${BODACC_BASE}?${params.toString()}`;
}

function parseRecord(rec) {
  const f = rec.fields;
  let personne = {};
  let jugement = {};
  try { personne = JSON.parse(f.listepersonnes).personne || {}; } catch (e) { /* champ absent/mal formé */ }
  try { jugement = JSON.parse(f.jugement) || {}; } catch (e) { /* champ absent/mal formé */ }

  const nature = jugement.nature || "";
  if (!nature.toLowerCase().includes("liquidation judiciaire")) return null;

  const isMorale = personne.typePersonne === "pm";
  const nom = f.commercant
    || personne.denomination
    || [personne.nom, personne.prenom].filter(Boolean).join(" ")
    || "(nom non renseigné)";
  const activite = personne.activite && personne.activite !== "non précisée" ? personne.activite : "";

  const addr = isMorale ? personne.adresseSiegeSocial : personne.adressePP;
  const adresseLigne = addr
    ? [addr.numeroVoie, addr.typeVoie, addr.nomVoie].filter(Boolean).join(" ")
    : "";

  const goods = classifyGoods(activite);
  const sector = classifySector(activite);

  return {
    id: f.id,
    nom,
    formeJuridique: personne.formeJuridique || "",
    activite,
    adresseLigne,
    ville: f.ville || "",
    cp: f.cp || "",
    dept: f.numerodepartement || "",
    deptNom: f.departement_nom_officiel || "",
    region: f.region_nom_officiel || "",
    date: f.dateparution,
    tribunal: f.tribunal || "",
    complement: jugement.complementJugement || "",
    urlOfficiel: f.url_complete || `https://www.bodacc.fr/pages/annonces-commerciales-detail/?q.id=id:${encodeURIComponent(f.id)}`,
    goodsId: goods.id,
    goodsLabel: goods.label,
    sectorId: sector.id,
    sectorLabel: sector.label,
  };
}

function setStatus(text, cls) {
  dom.status.textContent = text;
  dom.status.className = "filter-status" + (cls ? ` is-${cls}` : "");
}

function setRunning(running) {
  searchState.running = running;
  dom.btnStart.disabled = running;
  dom.btnStop.disabled = !running;
}

function filteredSortedResults() {
  const filtered = allResults.filter((r) => {
    if (selectedGoods.size && !selectedGoods.has(r.goodsId)) return false;
    if (selectedSectors.size && !selectedSectors.has(r.sectorId)) return false;
    return true;
  });
  return [...filtered].sort((a, b) => b.date.localeCompare(a.date));
}

function renderResults() {
  const sorted = filteredSortedResults();
  dom.register.innerHTML = "";
  dom.countN.textContent = sorted.length;
  dom.empty.hidden = sorted.length > 0;

  if (sorted.length === 0) {
    dom.empty.textContent = allResults.length === 0
      ? (searchState.running ? "Recherche en cours…" : "Aucune recherche lancée pour l'instant.")
      : "Aucune entreprise ne correspond à ces filtres.";
  }

  sorted.forEach((r) => {
    const li = document.createElement("li");
    li.className = "record";
    li.tabIndex = 0;
    li.setAttribute("role", "button");
    li.innerHTML = `
      <span class="record-name">${escapeHtml(r.nom)}</span>
      <span class="record-date">${fmtDate(r.date)}</span>
      <div class="record-meta">
        <span class="badge type-bien">${escapeHtml(r.goodsLabel)}</span>
        <span class="badge">${escapeHtml(r.sectorLabel)}</span>
        <span class="badge">${escapeHtml(r.ville)}${r.dept ? " · " + escapeHtml(r.dept) : ""}</span>
      </div>
      ${r.activite ? `<p class="record-activite">${escapeHtml(r.activite)}</p>` : ""}
    `;
    const open = () => openRecordModal(r);
    li.addEventListener("click", open);
    li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    dom.register.appendChild(li);
  });
}

async function runSearch() {
  const region = dom.region.value;

  // Si la zone géographique n'a pas changé depuis la dernière recherche et qu'on a déjà
  // des résultats, on se contente de réappliquer les filtres (catégorie/secteur) côté
  // client, sans reproduire d'appel BODACC : c'est l'affinage décrit dans le cahier des charges.
  if (allResults.length > 0 && region === lastFetchRegion) {
    renderResults();
    setStatus(`Filtres réappliqués sur les ${allResults.length} résultat(s) déjà chargé(s) — aucune nouvelle recherche BODACC.`, "done");
    return;
  }

  const { start, end } = dateRangeLast3Months();
  allResults = [];
  resultsById = new Map();
  searchState.aborted = false;
  searchState.controller = new AbortController();
  setRunning(true);
  renderResults();

  let page = 0;
  let total = null;

  try {
    while (page < MAX_PAGES) {
      setStatus(`Recherche en cours… ${allResults.length} annonce(s) récupérée(s) (page ${page + 1}).`, "running");
      const res = await fetch(buildUrl(region, start, end, page), { signal: searchState.controller.signal });
      if (!res.ok) throw new Error(`Erreur réseau (${res.status})`);
      const data = await res.json();
      total = data.nhits;

      for (const rec of data.records) {
        const parsed = parseRecord(rec);
        if (parsed) {
          allResults.push(parsed);
          resultsById.set(parsed.id, parsed);
        }
      }
      renderResults();

      const fetchedSoFar = (page + 1) * ROWS_PER_PAGE;
      if (data.records.length < ROWS_PER_PAGE || fetchedSoFar >= total) break;
      page += 1;
    }

    lastFetchRegion = region;

    if (searchState.aborted) {
      setStatus(`Recherche interrompue. ${allResults.length} résultat(s) partiel(s) affiché(s).`, "stopped");
    } else if (page >= MAX_PAGES) {
      setStatus(`Limite de ${MAX_PAGES * ROWS_PER_PAGE} annonces atteinte (sur ${total} au total sur la période). Affinez par région pour un résultat plus précis.`, "error");
    } else {
      setStatus(`Terminé — ${allResults.length} entreprise(s) en liquidation judiciaire trouvée(s) sur les 3 derniers mois.`, "done");
    }
  } catch (err) {
    if (err.name === "AbortError") {
      setStatus(`Recherche interrompue. ${allResults.length} résultat(s) partiel(s) affiché(s).`, "stopped");
    } else {
      setStatus(`Erreur pendant la recherche : ${err.message}`, "error");
    }
  } finally {
    setRunning(false);
    renderResults();
  }
}

function stopSearch() {
  if (searchState.controller) {
    searchState.aborted = true;
    searchState.controller.abort();
  }
}

function makePillGroup(container, list, selectedSet) {
  list.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pill";
    btn.textContent = item.label;
    btn.addEventListener("click", () => {
      if (selectedSet.has(item.id)) { selectedSet.delete(item.id); btn.classList.remove("is-active"); }
      else { selectedSet.add(item.id); btn.classList.add("is-active"); }
      if (allResults.length > 0) renderResults();
    });
    container.appendChild(btn);
  });
}

function fillRegionSelect() {
  REGIONS.forEach((r) => {
    const opt = document.createElement("option");
    opt.value = r;
    opt.textContent = r;
    dom.region.appendChild(opt);
  });
}

async function loadSources() {
  const container = document.getElementById("source-pills");
  try {
    const res = await fetch("/.netlify/functions/sources");
    if (!res.ok) return;
    const data = await res.json();
    const extras = (data.sources || []).filter((s) => !s.builtin);
    extras.forEach((s) => {
      const span = document.createElement("span");
      span.className = "pill is-disabled";
      span.title = "Pas encore d'API connectée pour cette source.";
      span.innerHTML = `${escapeHtml(s.label)}<span class="pill-hint">bientôt</span>`;
      container.appendChild(span);
    });
  } catch (e) {
    // Le bandeau BODACC reste fonctionnel même si les sources additionnelles ne chargent pas.
  }
}

function initSearchPage() {
  session = initTopbarSession();
  if (!session) return;

  dom.region = document.getElementById("f-region");
  dom.btnStart = document.getElementById("btn-start");
  dom.btnStop = document.getElementById("btn-stop");
  dom.status = document.getElementById("search-status");
  dom.register = document.getElementById("register");
  dom.empty = document.getElementById("empty");
  dom.countN = document.getElementById("count-n");

  fillRegionSelect();
  makePillGroup(document.getElementById("goods-pills"), GOODS_CATEGORIES, selectedGoods);
  makePillGroup(document.getElementById("sector-pills"), SECTORS, selectedSectors);
  loadSources();

  dom.btnStart.addEventListener("click", runSearch);
  dom.btnStop.addEventListener("click", stopSearch);
}

document.addEventListener("DOMContentLoaded", initSearchPage);
