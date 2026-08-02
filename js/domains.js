// Classification des annonces BODACC en deux facettes distinctes, toutes deux déduites
// par mots-clés du texte d'activité libre (BODACC ne fournit aucun code NAF/APE structuré,
// ni de nomenclature de biens : ces classements sont donc approximatifs et assumés comme tels).
//
// - SECTORS      : secteur d'activité de l'entreprise (restauration, BTP, industrie...)
// - GOODS_CATEGORIES : catégorie de biens d'équipement probablement associée à l'activité
//                  (ce que l'utilisatrice cherche concrètement à acheter en revente)

const REGIONS = [
  "Auvergne-Rhône-Alpes", "Bourgogne-Franche-Comté", "Bretagne", "Centre-Val de Loire",
  "Corse", "Grand Est", "Guadeloupe", "Guyane", "Hauts-de-France", "Île-de-France",
  "La Réunion", "Martinique", "Mayotte", "Normandie", "Nouvelle-Aquitaine", "Occitanie",
  "Pays de la Loire", "Provence-Alpes-Côte d'Azur",
];

const SECTORS = [
  { id: "restauration", label: "Restauration & hôtellerie", keywords: ["restaurant", "restauration", "hôtel", "hotel", "café", "cafe", "brasserie", "traiteur", "snack", "crêperie", "creperie", "pizzeria", "bar à", "débit de boissons"] },
  { id: "automobile", label: "Automobile & réparation", keywords: ["automobile", "véhicule", "vehicule", "garage", "carrosserie", "mécanique auto", "mecanique auto", "deux-roues", "motocycle"] },
  { id: "construction", label: "Construction & BTP", keywords: ["construction", "bâtiment", "batiment", "travaux", "maçonnerie", "maconnerie", "plomberie", "charpente", "couverture", "gros œuvre", "gros oeuvre", "second œuvre", "second oeuvre", "terrassement", "électricité générale", "electricite generale"] },
  { id: "industrie", label: "Industrie & fabrication", keywords: ["fabrication", "industrie", "production de", "usine", "atelier de", "transformation de"] },
  { id: "transport", label: "Transport & logistique", keywords: ["transport", "logistique", "messagerie", "déménagement", "demenagement", "fret", "affrètement", "affretement"] },
  { id: "immobilier", label: "Immobilier", keywords: ["immobilier", "agence immobilière", "agence immobiliere", "gestion locative", "syndic", "promotion immobilière", "promotion immobiliere"] },
  { id: "sante", label: "Santé & action sociale", keywords: ["médical", "medical", "paramédical", "paramedical", "pharmacie", "infirmier", "kinésithér", "kinesither", "soins", "santé", "sante", "action sociale", "aide à domicile", "aide a domicile"] },
  { id: "beaute", label: "Coiffure, beauté & bien-être", keywords: ["coiffure", "esthétique", "esthetique", "institut de beauté", "institut de beaute", "spa", "bien-être", "bien-etre", "onglerie"] },
  { id: "numerique", label: "Informatique & numérique", keywords: ["informatique", "logiciel", "développement web", "developpement web", "numérique", "numerique", "programmation", "conception de sites"] },
  { id: "conseil", label: "Conseil & services aux entreprises", keywords: ["conseil", "consulting", "comptabilité", "comptabilite", "expertise comptable", "ingénierie", "ingenierie", "études techniques", "etudes techniques", "agence de communication", "marketing", "juridique", "avocat"] },
  { id: "enseignement", label: "Enseignement & formation", keywords: ["enseignement", "formation", "école", "ecole", "cours particuliers", "auto-école", "auto-ecole"] },
  { id: "agriculture", label: "Agriculture, sylviculture & pêche", keywords: ["agricole", "agriculture", "viticulture", "élevage", "elevage", "sylviculture", "pêche", "peche", "exploitation forestière", "exploitation forestiere", "maraîchage", "maraichage"] },
  { id: "loisirs", label: "Arts, spectacles & loisirs", keywords: ["spectacle", "culturel", "loisir", "salle de sport", "fitness", "cinéma", "cinema", "spectacle vivant"] },
  { id: "services-personnes", label: "Services aux particuliers & nettoyage", keywords: ["nettoyage", "sécurité", "securite", "gardiennage", "blanchisserie", "pressing"] },
  { id: "finance", label: "Activités financières & assurance", keywords: ["assurance", "banque", "financ", "courtage", "gestion de patrimoine"] },
  { id: "commerce-gros", label: "Commerce de gros", keywords: ["commerce de gros", "vente en gros", "grossiste", "négoce", "negoce"] },
  { id: "commerce-detail", label: "Commerce de détail", keywords: ["commerce de détail", "commerce de detail", "vente au détail", "vente au detail"] },
  { id: "autres-secteur", label: "Autres secteurs", keywords: [] },
];

const GOODS_CATEGORIES = [
  { id: "cuisine-resto", label: "Matériel de cuisine & restauration", keywords: ["restaurant", "restauration", "hôtel", "hotel", "café", "cafe", "brasserie", "traiteur", "snack", "crêperie", "creperie", "pizzeria", "boulangerie", "pâtisserie", "patisserie", "boucherie", "chambre froide", "cuisine professionnelle"] },
  { id: "btp-chantier", label: "Matériel BTP & chantier", keywords: ["bâtiment", "batiment", "construction", "travaux", "maçonnerie", "maconnerie", "charpente", "couverture", "gros œuvre", "gros oeuvre", "terrassement", "chantier", "échafaudage", "echafaudage"] },
  { id: "vehicules-engins", label: "Véhicules & engins", keywords: ["véhicule", "vehicule", "automobile", "garage", "carrosserie", "poids lourd", "engin", "remorque", "deux-roues", "motocycle", "transport", "logistique", "fret"] },
  { id: "informatique-bureau", label: "Informatique & mobilier de bureau", keywords: ["informatique", "logiciel", "bureautique", "conseil", "consulting", "comptabilité", "comptabilite", "agence de communication", "assurance", "banque", "juridique", "avocat"] },
  { id: "machines-industrie", label: "Machines & outillage industriel", keywords: ["fabrication", "industrie", "production de", "usine", "atelier de", "transformation de", "outillage", "usinage", "presse"] },
  { id: "medical", label: "Matériel médical & paramédical", keywords: ["médical", "medical", "paramédical", "paramedical", "pharmacie", "infirmier", "kinésithér", "kinesither", "dentaire", "soins"] },
  { id: "agricole", label: "Matériel agricole", keywords: ["agricole", "agriculture", "viticulture", "élevage", "elevage", "sylviculture", "pêche", "peche", "maraîchage", "maraichage", "tracteur"] },
  { id: "stock-marchandises", label: "Stock de marchandises (commerce)", keywords: ["commerce de détail", "commerce de detail", "vente au détail", "vente au detail", "commerce de gros", "vente en gros", "grossiste", "négoce", "negoce", "textile", "vêtement", "vetement", "chaussure"] },
  { id: "coiffure-beaute", label: "Matériel de coiffure & institut", keywords: ["coiffure", "esthétique", "esthetique", "institut de beauté", "institut de beaute", "spa", "onglerie"] },
  { id: "autre-materiel", label: "Autre matériel professionnel", keywords: [] },
];

function classify(activite, list) {
  const low = (activite || "").toLowerCase();
  for (const item of list) {
    if (item.keywords.some((k) => low.includes(k))) return item;
  }
  return list[list.length - 1];
}

function classifySector(activite) { return classify(activite, SECTORS); }
function classifyGoods(activite) { return classify(activite, GOODS_CATEGORIES); }
