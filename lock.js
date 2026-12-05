// Blocco con parola fissa. Nel codice c'è solo l'hash, ma il sito è statico e pubblico:
// ferma il curioso, non chi sa cercare (scelta consapevole).
(() => {
  const K = "gt-tracker-lock";
  const HASH = "cca91cdd3faeb2b93ee3bdba59b8a9950204b52d0de494d9fa33f2b293408143"; // SHA-256 di "gt-tracker:" + parola
  const $ = (id) => document.getElementById(id);
  const sblocca = () => { document.body.classList.remove("locked"); $("lock").hidden = true; window.dispatchEvent(new Event("resize")); };
  try { localStorage.removeItem(K); } catch {} // vecchio blocco per dispositivo, non più usato
  async function hash(pw) {
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gt-tracker:" + pw.trim().toLowerCase()));
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  if (!window.crypto?.subtle) { sblocca(); return; }
  try { if (sessionStorage.getItem(K) === HASH) return sblocca(); } catch {}
  setTimeout(() => $("lock-pw").focus(), 50);
  let tentativi = 0;
  $("lock-form").onsubmit = async (e) => {
    e.preventDefault();
    $("lock-err").textContent = "";
    if ((await hash($("lock-pw").value)) !== HASH) {
      tentativi++;
      $("lock-pw").value = "";
      $("lock-err").textContent = "Parola sbagliata.";
      if (tentativi >= 3) { $("lock-btn").disabled = true; setTimeout(() => ($("lock-btn").disabled = false), 3000 * tentativi); }
      return;
    }
    try { sessionStorage.setItem(K, HASH); } catch {}
    $("lock-pw").value = "";
    sblocca();
  };
  $("logout").onclick = () => { try { sessionStorage.removeItem(K); } catch {} location.reload(); };
})();
