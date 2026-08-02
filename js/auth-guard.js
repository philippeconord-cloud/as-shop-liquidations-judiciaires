// Garde d'accès partagée par les pages protégées (recherche, admin).
// Le jeton est un JWT maison signé côté serveur (netlify/functions/_lib/auth.js) ;
// ce script ne fait que lire son échéance côté client pour l'UX (redirection immédiate
// si absent/expiré). La vérification qui compte réellement (signature) se fait côté
// serveur à chaque appel de fonction Netlify qui modifie des données.

const SESSION_KEY = "asShopSession";

function decodeTokenPayload(token) {
  try {
    const [encoded] = token.split(".");
    const padded = encoded.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((encoded.length + 3) % 4);
    return JSON.parse(atob(padded));
  } catch (e) {
    return null;
  }
}

function getSession() {
  const raw = localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    const payload = decodeTokenPayload(session.token);
    if (!payload || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return { token: session.token, username: payload.u };
  } catch (e) {
    return null;
  }
}

function setSession(token) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({ token }));
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function requireSession() {
  const session = getSession();
  if (!session) {
    window.location.href = "login.html";
    return null;
  }
  return session;
}

function initTopbarSession() {
  const session = requireSession();
  if (!session) return null;
  const userEl = document.getElementById("nav-user");
  if (userEl) userEl.textContent = session.username;
  const logoutBtn = document.getElementById("btn-logout");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      clearSession();
      window.location.href = "login.html";
    });
  }
  return session;
}
