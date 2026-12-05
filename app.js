const STATI = {
  uplevel: { label: "Ancora UP Level", sigla: "U" },
  lavori:  { label: "Chiusa per lavori", sigla: "L" },
  aperta:  { label: "Aperta GreenTheory", sigla: "G" },
  arrivo:  { label: "In arrivo", sigla: "A" },
  chiusa:  { label: "Chiusa definitiva", sigla: "X" }
};
const KEY = "gt-tracker-v1";
// Icone disegnate qui (SVG): marchi stilizzati per UP Level e GreenTheory, simboli per gli altri stati.
const svg = (corpo) => `<svg viewBox="0 0 24 24" width="62%" height="62%" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${corpo}</svg>`;
const ICONE = {
  // Loghi ufficiali (ritagliati dai siti uplevelfitness.shop e greentheory.it)
  uplevel: '<img src="logo-uplevel.png" alt="">',
  aperta: '<img src="logo-greentheory.png" alt="">',
  // Lavori: cono stradale
  lavori: svg('<path d="M9.5 4h5l4 15h-13z"/><path d="M8 11h8M4 20h16"/>'),
  // In arrivo: orologio
  arrivo: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  // Chiusa: lucchetto
  chiusa: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')
};

const $ = (id) => document.getElementById(id);

// salvati = { idSede: { stato?, nota?, instagram?, aggiornato?, apertura?, storico?: [{stato, data}] } }
const CON_DATA = ["lavori", "arrivo"]; // stati per cui si può indicare quando apre
let salvati = leggi();
let filtro = "tutte";
let regione = localStorage.getItem(KEY + "-regione") || "";
let ordine = localStorage.getItem(KEY + "-ordine") || "regione";
let posizione = null;
let corrente = null;

function leggi() {
  try { return pulisci(JSON.parse(localStorage.getItem(KEY)) || {}); }
  catch { return {}; }
}
// Tiene solo sedi note e campi del tipo atteso (vale anche per i backup importati).
function pulisci(dati) {
  const out = {};
  for (const sede of SEDI) {
    const v = dati?.[sede.id];
    if (!v || typeof v !== "object") continue;
    const r = {};
    if (Object.hasOwn(STATI, v.stato)) r.stato = v.stato;
    if (typeof v.nota === "string") r.nota = v.nota.slice(0, 2000);
    if (typeof v.instagram === "string") r.instagram = handle(v.instagram);
    if (typeof v.aggiornato === "string" && !isNaN(Date.parse(v.aggiornato))) r.aggiornato = v.aggiornato;
    if (dataValida(v.apertura)) r.apertura = v.apertura;
    if (dataValida(v.inizio)) r.inizio = v.inizio;
    if (Array.isArray(v.storico)) {
      const st = v.storico.filter((h) => Object.hasOwn(STATI, h?.stato) && typeof h.data === "string" && !isNaN(Date.parse(h.data)))
        .slice(-50).map((h) => ({ stato: h.stato, data: h.data }));
      if (st.length) r.storico = st;
    }
    if (Object.keys(r).length) out[sede.id] = r;
  }
  return out;
}
function salva() {
  try { localStorage.setItem(KEY, JSON.stringify(salvati)); }
  catch { avvisa("Impossibile salvare su questo dispositivo: usa Salva backup."); }
}
function modifica(id, campi) {
  salvati[id] = { ...salvati[id], ...campi };
  salva();
}
// Accetta "nome", "@nome" o l'indirizzo completo del profilo.
function handle(testo) {
  return testo.trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/^@/, "").split(/[/?#]/)[0].replace(/[^A-Za-z0-9._]/g, "").slice(0, 30);
}
const stato = (s) => salvati[s.id]?.stato ?? s.statoIniziale;
const instagram = (s) => salvati[s.id]?.instagram ?? s.instagram;

// La data di apertura è salvata come "AAAA-MM-GG" e letta nel fuso del dispositivo.
function dataValida(testo) {
  return typeof testo === "string" && /^20\d\d-\d\d-\d\d$/.test(testo) && !isNaN(Date.parse(testo));
}
// Testo sull'apertura prevista: solo per le sedi chiuse per lavori.
const giorno = (d) => { const [a, m, g] = d.split("-").map(Number); return new Date(a, m - 1, g); };
function inizioTesto(s) {
  const d = salvati[s.id]?.inizio;
  if (!CON_DATA.includes(stato(s)) || !d) return "";
  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  const n = Math.round((giorno(d) - oggi) / 86400000);
  const q = giorno(d).toLocaleDateString("it-IT");
  if (n > 0) return `lavori dal ${q} (tra ${n} ${n === 1 ? "giorno" : "giorni"})`;
  if (n === 0) return `lavori iniziano oggi`;
  return `lavori iniziati il ${q} (${-n} ${n === -1 ? "giorno" : "giorni"} fa)`;
}
function previsione(s) {
  const data = salvati[s.id]?.apertura;
  if (!CON_DATA.includes(stato(s)) || !data) return "";
  const [a, m, g] = data.split("-").map(Number);
  const giorno = new Date(a, m - 1, g);
  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  const mancano = Math.round((giorno - oggi) / 86400000);
  const quando = giorno.toLocaleDateString("it-IT");
  if (mancano > 1) return `apre il ${quando} (tra ${mancano} giorni)`;
  if (mancano === 1) return `apre domani, ${quando}`;
  if (mancano === 0) return `apre oggi, ${quando}`;
  return `apertura prevista il ${quando}, data passata: da controllare`;
}
const descrizione = (s) => [STATI[stato(s)].label, inizioTesto(s), previsione(s)].filter(Boolean).join(" · ");

function avvisa(testo) {
  $("msg").textContent = testo;
  $("msg").hidden = false;
  clearTimeout(avvisa.timer);
  avvisa.timer = setTimeout(() => ($("msg").hidden = true), 5000);
}
// Quanto manca all'apertura, da 0 a 1: parte quando la sede entra in lavori/in arrivo, arriva a 1 il giorno dell'apertura.
function riempimento(s) {
  const v = salvati[s.id];
  if (!s || !CON_DATA.includes(stato(s)) || !v?.apertura) return null;
  const [a, m, g] = v.apertura.split("-").map(Number);
  const fine = new Date(a, m - 1, g).getTime();
  // parte dall'inizio lavori indicato; se manca, dal giorno in cui hai cambiato lo stato
  const inizio = v.inizio ? giorno(v.inizio).getTime() : (Date.parse(v.aggiornato || "") || Date.now());
  if (Date.now() < inizio) return 0.02; // lavori non ancora cominciati
  if (fine <= inizio) return 1;
  return Math.min(1, Math.max(0.04, (Date.now() - inizio) / (fine - inizio)));
}
function pallino(chiave, sede) {
  const el = document.createElement("span");
  const p = sede ? riempimento(sede) : null;
  if (p !== null) {
    // Icona "liquido": si riempie di verde avvicinandosi alla data; a 100% diventa GreenTheory
    el.className = `dot liquid${p >= 1 ? " full" : ""}`;
    el.style.setProperty("--p", `${Math.round(p * 100)}%`);
    el.innerHTML = `<i class="wave"></i>${p >= 1 ? ICONE.aperta : ICONE[chiave]}`;
    el.title = `${Math.round(p * 100)}% verso l'apertura`;
    el.setAttribute("aria-hidden", "true");
    return el;
  }
  el.className = `dot s-${chiave}`;
  el.innerHTML = ICONE[chiave];
  el.setAttribute("aria-hidden", "true");
  return el;
}

// Mappa (se Leaflet non si carica, lista e stati funzionano lo stesso)
let mappa = null, livello = null;
if (window.L) {
  mappa = L.map("map");
  // OpenStreetMap risponde "Access blocked" (403) alle pagine che non dicono da dove arrivano,
  // come un file aperto con doppio clic: in quel caso non si chiede lo sfondo.
  if (location.protocol !== "file:") {
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      referrerPolicy: "strict-origin-when-cross-origin",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mappa);
  }
  livello = L.layerGroup().addTo(mappa);
  mappa.fitBounds(SEDI.map((s) => [s.lat, s.lng]), { padding: [24, 24] });
} else {
  $("map").textContent = "Mappa non disponibile senza connessione.";
}

function visibili() {
  const q = $("search").value.trim().toLowerCase();
  const lista = SEDI.filter((s) =>
    (filtro === "tutte" || stato(s) === filtro) &&
    (!regione || s.regione === regione) &&
    `${s.nome} ${s.regione} ${s.via}`.toLowerCase().includes(q));
  const apre = (s) => (CON_DATA.includes(stato(s)) && salvati[s.id]?.apertura) || "9999";
  const conf = {
    regione: () => 0,
    nome: (a, b) => a.nome.localeCompare(b.nome, "it"),
    apertura: (a, b) => apre(a).localeCompare(apre(b)),
    aggiornate: (a, b) => (salvati[b.id]?.aggiornato || "").localeCompare(salvati[a.id]?.aggiornato || ""),
    vicine: (a, b) => posizione ? distanza(a) - distanza(b) : 0
  }[ordine] || (() => 0);
  return lista.sort(conf);
}

function distanza(s) {
  const r = Math.PI / 180, [la, lo] = posizione;
  const x = (s.lng - lo) * r * Math.cos(((s.lat + la) / 2) * r), y = (s.lat - la) * r;
  return Math.hypot(x, y) * 6371;
}

function avanzamento() {
  const totale = SEDI.filter((s) => s.exUpLevel).length;
  const fatte = SEDI.filter((s) => s.exUpLevel && stato(s) === "aperta").length;
  const lavori = SEDI.filter((s) => stato(s) === "lavori").length;
  $("p-num").textContent = `${fatte}/${totale}`;
  $("p-label").textContent = ` ex UP Level già GreenTheory${lavori ? ` · ${lavori} in lavori` : ""}`;
  $("p-bar").style.width = `${totale ? (fatte / totale) * 100 : 0}%`;
}

function disegna() {
  avanzamento();
  const voci = [["tutte", `Tutte ${SEDI.length}`], ...Object.entries(STATI).map(([k, v]) => [k, `${v.label} ${SEDI.filter((s) => stato(s) === k).length}`])];
  $("filters").replaceChildren(...voci.map(([chiave, testo]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", filtro === chiave);
    if (chiave !== "tutte") b.append(pallino(chiave));
    b.append(testo);
    b.onclick = () => { filtro = chiave; disegna(); };
    return b;
  }));

  const sedi = visibili();
  $("list").replaceChildren(...sedi.map((s) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    const testo = document.createElement("span");
    const nome = document.createElement("strong");
    nome.textContent = s.nome;
    const info = document.createElement("small");
    const km = ordine === "vicine" && posizione ? ` · ${Math.round(distanza(s))} km` : "";
    info.textContent = `${descrizione(s)} · ${s.regione}${km}`;
    if (salvati[s.id]?.nota) { const n = document.createElement("em"); n.textContent = salvati[s.id].nota; testo.append(n); }
    testo.prepend(nome, info);
    b.append(pallino(stato(s), s), testo);
    b.onclick = () => { mappa?.setView([s.lat, s.lng], Math.max(mappa.getZoom(), 10)); apri(s); };
    li.append(b);
    return li;
  }));
  $("count").textContent = `${sedi.length} ${sedi.length === 1 ? "sede" : "sedi"}`;
  if (!sedi.length) $("list").textContent = "Nessuna sede con questi filtri.";
  prossime();

  if (!livello) return;
  livello.clearLayers();
  for (const s of sedi) {
    L.marker([s.lat, s.lng], {
      title: `${s.nome}: ${descrizione(s)}`,
      // le sedi con uno stato diverso da "UP Level" restano sopra quelle vicine
      zIndexOffset: stato(s) === "uplevel" ? 0 : 1000,
      icon: L.divIcon({ className: "pin", html: pallino(stato(s), s), iconSize: [28, 28] })
    }).on("click", () => apri(s)).addTo(livello);
  }
}

function apri(s) {
  corrente = s;
  $("d-name").textContent = s.nome;
  $("d-address").textContent = `${s.via} (${s.regione})`;
  $("d-origin").textContent = s.exUpLevel ? "Nell'elenco ex UP Level di GreenTheory" : "Non è nell'elenco ex UP Level";
  $("d-note").value = salvati[s.id]?.nota ?? "";
  $("d-ig").value = instagram(s);
  $("d-opening").value = salvati[s.id]?.apertura ?? "";
  $("d-start").value = salvati[s.id]?.inizio ?? "";
  $("d-maps").href = `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`;
  scheda();
  $("sheet").showModal();
}
function scheda() {
  const s = corrente;
  const legenda = $("d-states").querySelector("legend");
  $("d-states").replaceChildren(legenda, ...Object.entries(STATI).map(([chiave, v]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-pressed", stato(s) === chiave);
    b.append(pallino(chiave), v.label);
    b.onclick = () => {
      if (stato(s) === chiave) return;
      const ora = new Date().toISOString();
      const storico = [...(salvati[s.id]?.storico || []), { stato: chiave, data: ora }].slice(-50);
      modifica(s.id, { stato: chiave, aggiornato: ora, storico });
      if (chiave === "aperta") festa();
      scheda();
      disegna();
    };
    return b;
  }));
  $("d-opening-box").hidden = !CON_DATA.includes(stato(s));
  const st = salvati[s.id]?.storico || [];
  $("d-history").hidden = !st.length;
  $("d-history-list").replaceChildren(...[...st].reverse().map((h) => {
    const li = document.createElement("li");
    li.append(pallino(h.stato), `${STATI[h.stato].label} · ${new Date(h.data).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}`);
    return li;
  }));
  $("d-countdown").textContent = [inizioTesto(s), previsione(s)].filter(Boolean).join(" · ");
  const p = riempimento(s);
  if (p !== null) $("d-countdown").textContent += ` · ${Math.round(p * 100)}% del percorso`;
  const data = salvati[s.id]?.aggiornato;
  $("d-updated").textContent = data ? `Stato aggiornato il ${new Date(data).toLocaleDateString("it-IT")}` : "Stato mai aggiornato da te";
  const ig = instagram(s);
  $("d-iglink").hidden = !ig;
  if (ig) {
    $("d-iglink").href = `https://www.instagram.com/${ig}/`;
    $("d-iglink").textContent = `Instagram @${ig}`;
  }
}

$("d-note").oninput = (e) => modifica(corrente.id, { nota: e.target.value });
$("d-ig").onchange = (e) => {
  e.target.value = handle(e.target.value);
  modifica(corrente.id, { instagram: e.target.value });
  scheda();
};
$("search").oninput = disegna;
// Menu "⋯" sul telefono
$("more").onclick = (e) => {
  e.stopPropagation();
  const aperto = $("actions").classList.toggle("open");
  $("more").setAttribute("aria-expanded", aperto);
};
document.addEventListener("click", (e) => {
  if (!e.target.closest("#actions") || e.target.closest("button")) { $("actions").classList.remove("open"); $("more").setAttribute("aria-expanded", "false"); }
});
// Regioni e ordinamento
$("region").append(...[...new Set(SEDI.map((s) => s.regione))].sort().map((r) => new Option(r, r)));
$("region").value = regione;
$("region").onchange = (e) => { regione = e.target.value; localStorage.setItem(KEY + "-regione", regione); disegna(); adatta(); };
$("sort").value = ordine;
$("sort").onchange = (e) => {
  ordine = e.target.value;
  localStorage.setItem(KEY + "-ordine", ordine);
  if (ordine === "vicine" && !posizione) return localizza();
  disegna();
};
function localizza() {
  if (!navigator.geolocation) return avvisa("Posizione non disponibile su questo dispositivo.");
  navigator.geolocation.getCurrentPosition((p) => {
    posizione = [p.coords.latitude, p.coords.longitude];
    if (mappa) {
      (localizza.punto ||= L.circleMarker(posizione, { radius: 7, color: "#fff", weight: 3, fillColor: "#39e26a", fillOpacity: 1 }).addTo(mappa)).setLatLng(posizione);
      mappa.setView(posizione, 9);
    }
    ordine = "vicine"; $("sort").value = "vicine";
    disegna();
  }, () => avvisa("Non ho potuto leggere la tua posizione: controlla i permessi del browser."), { timeout: 10000 });
}
$("locate").onclick = localizza;
function adatta() {
  const s = visibili();
  if (mappa && s.length) mappa.fitBounds(s.map((x) => [x.lat, x.lng]), { padding: [30, 30], maxZoom: 11 });
}
$("fit").onclick = adatta;
// Prossime aperture (sedi con data impostata)
function prossime() {
  const oggi = new Date().toISOString().slice(0, 10);
  const lista = SEDI.filter((s) => CON_DATA.includes(stato(s)) && salvati[s.id]?.apertura)
    .sort((a, b) => salvati[a.id].apertura.localeCompare(salvati[b.id].apertura));
  $("upcoming").hidden = !lista.length;
  $("upcoming-list").replaceChildren(...lista.map((s) => {
    const b = document.createElement("button");
    b.type = "button";
    const d = salvati[s.id].apertura;
    const [a, m, g] = d.split("-");
    const quando = document.createElement("b");
    quando.textContent = `${g}/${m}`;
    if (d < oggi) b.classList.add("late");
    b.append(quando, s.nome);
    b.onclick = () => { mappa?.setView([s.lat, s.lng], Math.max(mappa.getZoom(), 10)); apri(s); };
    return b;
  }));
}
// Piccola festa quando una sede diventa GreenTheory
function festa() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate?.(60);
  const box = document.createElement("div");
  box.className = "confetti";
  for (let i = 0; i < 40; i++) {
    const p = document.createElement("i");
    p.style.cssText = `left:${Math.random() * 100}%;background:${["#39e26a", "#fff", "#1fae4a", "#b6ffcb"][i % 4]};animation-delay:${Math.random() * .3}s;transform:rotate(${Math.random() * 360}deg)`;
    box.append(p);
  }
  document.body.append(box);
  setTimeout(() => box.remove(), 1800);
}
// Esporta in CSV (si apre con Excel / Numbers)
$("csv").onclick = () => {
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const righe = [["Sede", "Regione", "Indirizzo", "Stato", "Apertura prevista", "Ultimo aggiornamento", "Instagram", "Nota"]]
    .concat(SEDI.map((s) => [s.nome, s.regione, s.via, STATI[stato(s)].label, salvati[s.id]?.apertura || "",
      salvati[s.id]?.aggiornato ? new Date(salvati[s.id].aggiornato).toLocaleDateString("it-IT") : "",
      instagram(s) ? `https://www.instagram.com/${instagram(s)}/` : "", salvati[s.id]?.nota || ""]));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + righe.map((r) => r.map(q).join(";")).join("\n")], { type: "text/csv" }));
  a.download = `sedi-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
// Tasto Esc / "/" per cercare
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA" && !$("sheet").open) { e.preventDefault(); $("search").focus(); }
});
$("sheet").addEventListener("click", (e) => { if (e.target === $("sheet")) $("sheet").close(); });
$("d-start").onchange = (e) => {
  const v = dataValida(e.target.value) ? e.target.value : undefined;
  const ap = salvati[corrente.id]?.apertura;
  if (v && ap && v > ap) { avvisa("L'inizio lavori è dopo la data di apertura: controlla le date."); }
  modifica(corrente.id, { inizio: v });
  scheda();
  disegna();
};
$("d-opening").onchange = (e) => {
  // campo svuotato o data incompleta: si toglie la previsione
  modifica(corrente.id, { apertura: dataValida(e.target.value) ? e.target.value : undefined });
  scheda();
  disegna();
};

$("export").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(salvati, null, 2)], { type: "application/json" }));
  a.download = `backup-sedi-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("import").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const nuovi = pulisci(JSON.parse(await file.text()));
    if (!Object.keys(nuovi).length) throw new Error("vuoto");
    // Unisce: le sedi presenti nel backup sovrascrivono, le altre restano.
    salvati = { ...salvati, ...nuovi };
    salva();
    disegna();
    avvisa(`Backup caricato: ${Object.keys(nuovi).length} sedi aggiornate.`);
  } catch {
    avvisa("File non valido: scegli un backup salvato da questa app.");
  }
  e.target.value = "";
};

// ---------- Pagina Statistiche ----------
const ORDINE_GRAF = ["aperta", "lavori", "arrivo", "uplevel", "chiusa"]; // verde e arancio separati da tratteggio
const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo != null) e.textContent = testo; return e; };
const gg = (ms) => Math.round(ms / 86400000);

function statistiche() {
  const ex = SEDI.filter((s) => s.exUpLevel);
  const conta = (k, lista = SEDI) => lista.filter((s) => stato(s) === k).length;
  const fatte = conta("aperta", ex), pct = ex.length ? Math.round((fatte / ex.length) * 100) : 0;
  $("st-pct").textContent = `${pct}%`;
  $("st-ring").style.strokeDashoffset = `${314.16 * (1 - pct / 100)}`;
  $("st-title").textContent = `${fatte} su ${ex.length} sedi ex UP Level sono GreenTheory`;
  const restanti = ex.length - fatte;
  $("st-sub").textContent = restanti ? `Ne mancano ${restanti}. ${conta("lavori")} in ristrutturazione ora.` : "Conversione completata!";

  const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
  const tra30 = SEDI.filter((s) => {
    const d = salvati[s.id]?.apertura; if (!CON_DATA.includes(stato(s)) || !d) return false;
    const n = gg(new Date(d + "T00:00") - oggi); return n >= 0 && n <= 30;
  }).length;
  const tiles = [
    ["aperta", "Aperte GreenTheory", conta("aperta")],
    ["lavori", "In ristrutturazione", conta("lavori")],
    ["arrivo", "In arrivo", conta("arrivo")],
    ["uplevel", "Ancora UP Level", conta("uplevel")],
    ["chiusa", "Chiuse definitive", conta("chiusa")],
    [null, "Aprono entro 30 giorni", tra30]
  ];
  $("st-tiles").replaceChildren(...tiles.map(([k, label, n]) => {
    const t = el("div", "tile");
    const top = el("div", "tile-top");
    if (k) top.append(pallino(k)); else top.append(el("span", "dot cal", "30"));
    top.append(el("span", null, label));
    t.append(top, el("strong", null, String(n)));
    return t;
  }));

  // Legenda + barre per regione
  $("st-legend").replaceChildren(...ORDINE_GRAF.map((k) => { const l = el("span"); l.append(el("i", `sw s-${k}`), STATI[k].label); return l; }));
  const regioni = [...new Set(SEDI.map((s) => s.regione))]
    .map((r) => ({ r, sedi: SEDI.filter((s) => s.regione === r) }))
    .sort((a, b) => b.sedi.length - a.sedi.length);
  $("st-regions").replaceChildren(...regioni.map(({ r, sedi }) => {
    const riga = el("div", "rrow");
    const nome = el("span", "rname", r);
    const barra = el("div", "rbar");
    barra.style.width = `${(sedi.length / regioni[0].sedi.length) * 100}%`;
    for (const k of ORDINE_GRAF) {
      const n = conta(k, sedi); if (!n) continue;
      const seg = el("i", `seg s-${k}`);
      seg.style.flex = n;
      seg.title = `${r} · ${STATI[k].label}: ${n} su ${sedi.length}`;
      seg.tabIndex = 0;
      barra.append(seg);
    }
    const fatte = conta("aperta", sedi);
    riga.append(nome, el("div", "rtrack"), el("span", "rnum", `${fatte}/${sedi.length}`));
    riga.children[1].append(barra);
    return riga;
  }));
  // Tabella accessibile
  const th = el("tr"); ["Regione", ...ORDINE_GRAF.map((k) => STATI[k].label), "Totale"].forEach((h) => th.append(el("th", null, h)));
  $("st-table").replaceChildren(th, ...regioni.map(({ r, sedi }) => {
    const tr = el("tr"); tr.append(el("td", null, r));
    ORDINE_GRAF.forEach((k) => tr.append(el("td", null, String(conta(k, sedi)))));
    tr.append(el("td", null, String(sedi.length))); return tr;
  }));

  // Aperture per mese (dallo storico)
  const mesi = [];
  for (let i = 11; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); mesi.push({ k: d.toISOString().slice(0, 7), label: d.toLocaleDateString("it-IT", { month: "short" }), n: 0 }); }
  for (const v of Object.values(salvati)) for (const h of v.storico || []) if (h.stato === "aperta") { const m = mesi.find((x) => x.k === h.data.slice(0, 7)); if (m) m.n++; }
  const max = Math.max(1, ...mesi.map((m) => m.n));
  $("st-months").replaceChildren(...mesi.map((m) => {
    const c = el("div", "mcol");
    c.title = `${m.label}: ${m.n} ${m.n === 1 ? "apertura" : "aperture"}`;
    c.tabIndex = 0;
    const b = el("i"); b.style.height = `${(m.n / max) * 100}%`; if (!m.n) b.className = "zero";
    c.append(el("span", "mval", m.n ? String(m.n) : ""), el("div", "mbar"), el("span", "mlab", m.label));
    c.children[1].append(b);
    return c;
  }));

  // Tempi dei lavori: dal passaggio a "lavori" al passaggio ad "aperta"
  const durate = [];
  for (const v of Object.values(salvati)) {
    if (v.inizio && v.stato === "aperta") continue; // calcolata sotto dalla data d'inizio
    let inizio = null;
    for (const h of v.storico || []) {
      if (h.stato === "lavori") inizio = Date.parse(h.data);
      else if (h.stato === "aperta" && inizio) { durate.push(gg(Date.parse(h.data) - inizio)); inizio = null; }
    }
  }
  // durata da inizio lavori ad apertura effettiva, quando hai indicato l'inizio
  for (const s of SEDI) {
    const v = salvati[s.id];
    if (stato(s) !== "aperta" || !v?.inizio) continue;
    const ap = [...(v.storico || [])].reverse().find((h) => h.stato === "aperta");
    if (ap) durate.push(Math.max(0, gg(Date.parse(ap.data) - giorno(v.inizio))));
  }
  const inCorso = SEDI.filter((s) => stato(s) === "lavori" && (!salvati[s.id]?.inizio || giorno(salvati[s.id].inizio) <= Date.now()))
    .map((s) => gg(Date.now() - (salvati[s.id]?.inizio ? giorno(salvati[s.id].inizio) : (Date.parse(salvati[s.id]?.aggiornato || "") || Date.now()))));
  const daIniziare = SEDI.filter((s) => CON_DATA.includes(stato(s)) && salvati[s.id]?.inizio && giorno(salvati[s.id].inizio) > Date.now()).length;
  const media = (a) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  const righe = [
    ["Durata media dei lavori conclusi", media(durate) != null ? `${media(durate)} giorni` : "—", durate.length ? `su ${durate.length} sedi` : "nessuna sede ancora riaperta dopo i lavori"],
    ["Lavori più brevi", durate.length ? `${Math.min(...durate)} giorni` : "—", ""],
    ["Cantieri aperti ora", String(inCorso.length), inCorso.length ? `in corso da ${media(inCorso)} giorni in media` : ""],
    ["Lavori che devono ancora iniziare", String(daIniziare), ""]
  ];
  $("st-times").replaceChildren(...righe.map(([a, b, c]) => { const d = el("div", "trow"); d.append(el("span", null, a), el("strong", null, b)); if (c) d.append(el("small", null, c)); return d; }));

  // Prossime aperture e ultime modifiche
  const riga = (s, destra) => { const li = el("li"); const b = el("button"); b.type = "button"; b.append(pallino(stato(s), s), el("span", null, s.nome), el("em", null, destra)); b.onclick = () => apri(s); li.append(b); return li; };
  const prox = SEDI.filter((s) => CON_DATA.includes(stato(s)) && salvati[s.id]?.apertura).sort((a, b) => salvati[a.id].apertura.localeCompare(salvati[b.id].apertura));
  $("st-next").replaceChildren(...(prox.length ? prox.map((s) => riga(s, `${new Date(salvati[s.id].apertura + "T00:00").toLocaleDateString("it-IT")} · ${Math.round((riempimento(s) ?? 0) * 100)}%`)) : [el("li", "muted", "Nessuna data inserita.")]));
  const ult = SEDI.filter((s) => salvati[s.id]?.aggiornato).sort((a, b) => salvati[b.id].aggiornato.localeCompare(salvati[a.id].aggiornato)).slice(0, 8);
  $("st-last").replaceChildren(...(ult.length ? ult.map((s) => riga(s, new Date(salvati[s.id].aggiornato).toLocaleDateString("it-IT"))) : [el("li", "muted", "Nessuna modifica ancora.")]));
}

// Navigazione Mappa / Statistiche
const mobile = () => matchMedia("(max-width: 959px)").matches;
function vista() {
  const h = location.hash.slice(1);
  const v = h === "statistiche" ? "statistiche" : "sedi"; // #mappa e #elenco vecchi portano a Sedi
  document.body.dataset.view = v;
  document.querySelectorAll("#bottomnav a").forEach((a) => a.toggleAttribute("aria-current", a.dataset.v === v));
  const stats = v === "statistiche";
  if (mobile()) scrollTo(0, 0);
  $("stats").hidden = !stats;
  for (const id of ["progress", "filters", "upcoming"]) $(id).classList.toggle("off", stats);
  document.querySelector("main").hidden = stats;
  $("tab-map").toggleAttribute("aria-current", !stats);
  $("tab-stats").toggleAttribute("aria-current", stats);
  if (stats) statistiche(); else setTimeout(() => mappa?.invalidateSize(), 0);
}
addEventListener("hashchange", vista);
$("tab-map").onclick = (e) => { e.preventDefault(); history.pushState(null, "", location.pathname); vista(); };
// Dalla scheda: torna alla mappa centrata sulla sede
$("d-onmap").onclick = () => {
  const s = corrente;
  $("sheet").close();
  if (location.hash === "#statistiche") location.hash = "#sedi";
  scrollTo({ top: 0, behavior: "smooth" });
  setTimeout(() => { mappa?.invalidateSize(); mappa?.setView([s.lat, s.lng], 14); }, 60);
};
// Al cambio di orientamento o dimensione la mappa si ricalcola
addEventListener("resize", () => mappa?.invalidateSize());
// Chiusura della scheda con un trascinamento verso il basso (telefono)
{
  let y0 = null;
  $("sheet").addEventListener("touchstart", (e) => { y0 = $("sheet").scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  $("sheet").addEventListener("touchend", (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 90) $("sheet").close(); y0 = null; }, { passive: true });
}
$("sheet").addEventListener("close", () => { if (location.hash === "#statistiche") statistiche(); });

disegna();
vista();
if (location.protocol === "file:") {
  $("msg").textContent = "Hai aperto il file direttamente: per vedere la mappa chiudi questa pagina e fai doppio clic su avvia.command.";
  $("msg").hidden = false;
} else if ("serviceWorker" in navigator) {
  // Aggiornamento automatico: controlla una nuova versione all'apertura e quando l'app torna in primo piano
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
    const controlla = () => reg.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") controlla(); });
    controlla();
  });
  // quando la nuova versione prende il controllo, ricarica una volta
  let ricaricata = false;
  const avevaController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!avevaController || ricaricata) return;
    ricaricata = true;
    location.reload();
  });
}
