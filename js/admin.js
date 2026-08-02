let session = null;

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str == null ? "" : String(str);
  return div.innerHTML;
}

async function submitCredentials(e) {
  e.preventDefault();
  const errorBox = document.getElementById("cred-error");
  const successBox = document.getElementById("cred-success");
  errorBox.hidden = true;
  successBox.hidden = true;

  const btn = document.getElementById("btn-cred-submit");
  btn.disabled = true;
  btn.textContent = "Mise à jour…";

  const currentCode = document.getElementById("f-current-code").value;
  const newIdentifiant = document.getElementById("f-new-identifiant").value.trim();
  const newCode = document.getElementById("f-new-code").value;

  try {
    const res = await fetch("/.netlify/functions/change-credentials", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ currentCode, newIdentifiant, newCode }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Échec de la mise à jour.");

    setSession(data.token);
    session = { token: data.token, username: data.username };
    document.getElementById("nav-user").textContent = data.username;
    successBox.textContent = "Identifiants mis à jour.";
    successBox.hidden = false;
    document.getElementById("cred-form").reset();
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = "Mettre à jour";
  }
}

function renderSources(sources) {
  const list = document.getElementById("source-list");
  list.innerHTML = "";
  sources.forEach((s) => {
    const li = document.createElement("li");
    li.className = "source-item";
    li.innerHTML = `
      <div class="source-item-info">
        <strong>${escapeHtml(s.label)}</strong>
        <span>${escapeHtml(s.description)}</span>
      </div>
      <span class="source-status ${s.active ? "active" : "inactive"}">${s.active ? "Active" : "Inactive"}</span>
    `;
    list.appendChild(li);
  });
}

async function loadSources() {
  const res = await fetch("/.netlify/functions/sources");
  const data = await res.json();
  renderSources(data.sources || []);
}

async function submitSource(e) {
  e.preventDefault();
  const errorBox = document.getElementById("source-error");
  errorBox.hidden = true;
  const input = document.getElementById("f-source-label");
  const label = input.value.trim();
  if (!label) return;

  try {
    const res = await fetch("/.netlify/functions/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ label }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Impossible d'ajouter cette source.");
    renderSources(data.sources || []);
    input.value = "";
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  }
}

function initAdminPage() {
  session = initTopbarSession();
  if (!session) return;

  document.getElementById("cred-form").addEventListener("submit", submitCredentials);
  document.getElementById("source-form").addEventListener("submit", submitSource);
  loadSources();
}

document.addEventListener("DOMContentLoaded", initAdminPage);
