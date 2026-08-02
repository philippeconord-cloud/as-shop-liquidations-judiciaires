(function () {
  // Si une session valide existe déjà, on saute directement à la recherche.
  if (getSession()) {
    window.location.href = "index.html";
    return;
  }

  const form = document.getElementById("login-form");
  const errorBox = document.getElementById("login-error");
  const btn = document.getElementById("btn-login");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.hidden = true;
    btn.disabled = true;
    btn.textContent = "Connexion…";

    const identifiant = document.getElementById("f-identifiant").value.trim();
    const code = document.getElementById("f-code").value;

    try {
      const res = await fetch("/.netlify/functions/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifiant, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Échec de la connexion.");

      setSession(data.token);
      window.location.href = "index.html";
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.hidden = false;
      btn.disabled = false;
      btn.textContent = "Se connecter";
    }
  });
})();
