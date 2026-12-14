// Telas do site: agenda, sugestão, login e moderação.
// As regras de data, busca e agrupamento ficam em agenda-core.js; os dados vêm de api-supabase.js.
{
const API = window.AgendaAPI, Core = window.AgendaCore;
const CATS = ["Festa", "Show", "Pagode", "Axé", "Samba", "Eletrônica", "Reggae", "Rock", "Forró", "Teatro", "Dança", "Exposição", "Cinema", "Feira", "Gastronomia", "Esporte", "Infantil", "Religioso", "Cultura popular", "Outro"];
const BAIRROS = ["Barra", "Boca do Rio", "Bonfim", "Brotas", "Cajazeiras", "Caminho das Árvores", "Campo Grande", "Candeal", "Centro", "Centro Histórico", "Comércio", "Costa Azul", "Dois de Julho", "Federação", "Garcia", "Graça", "Ilha de Itaparica", "Itaigara", "Itapuã", "Liberdade", "Nazaré", "Ondina", "Paralela", "Patamares", "Pelourinho", "Pituaçu", "Pituba", "Ribeira", "Rio Vermelho", "Santo Antônio", "Stella Maris", "Stiep", "Vitória", "Outro"];
const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const TITLES = { agenda: "Agenda SSA", sugerir: "Sugerir evento | Agenda SSA", login: "Área do organizador | Agenda SSA", moderar: "Moderação | Agenda SSA" };
const FILTERS_KEY = "agssa-f";
const WEEKEND = "fds";
const LONGEST_RIBBON = 6;     // a partir daqui a fita não cresce mais
const ARROW_STEP = 372;       // seis fitas por clique
const UNFURL_MS = 1500;
const MESSAGE_MS = 5000;
const CONFIRM_MS = 4000;
const SKELETON = '<div class="skel"></div>'.repeat(4);
const ICON_OUT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const okUrl = (u) => /^https:\/\//i.test(String(u || "").trim());
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const isOn = (b) => b.getAttribute("aria-pressed") === "true";
const setOn = (b, on) => b.setAttribute("aria-pressed", String(on));
const behavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

const today = () => Core.ymd(new Date());
const weekday = (day) => WD[Core.parse(day).getDay()];
const shortDate = (day) => { const d = Core.parse(day); return `${d.getDate()} de ${MO[d.getMonth()]}`; };
const longDate = (day) => Core.parse(day).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
function dayName(day) {
  if (day === today()) return "Hoje";
  if (day === Core.addDays(today(), 1)) return "Amanhã";
  return capital(Core.parse(day).toLocaleDateString("pt-BR", { weekday: "long" }));
}

let eventos = [], sugestoes = [], isAdmin = false, loaded = false;
let dia = "", modTab = "pend", editing = null, confirmId = null;
let sugConfirmed = "", evConfirmed = "", sheet = null, sheetText = "";

/* ---------- peças ---------- */
const options = (list) => list.map((c) => `<option>${esc(c)}</option>`).join("");

function ribbon(day, count = 1, index = 0) {
  const d = Core.parse(day);
  return `<span class="ribbon" data-wd="${d.getDay()}" style="--n:${Math.min(count, LONGEST_RIBBON)};--i:${Math.min(index, 20)}"><small>${day === today() ? "hoje" : WD[d.getDay()]}</small> <b>${d.getDate()}</b> <small>${MO[d.getMonth()]}</small></span>`;
}

function whenHtml(ev, mode) {
  const date = mode ? `<div>${weekday(ev.data)}, ${shortDate(ev.data)}</div>` : "";
  const hour = ev.hora ? `<time datetime="${esc(ev.hora)}">${esc(Core.hourLabel(ev.hora))}</time>` : Core.needsHour(ev) ? "<small>Horário a confirmar</small>" : "";
  const until = ev.data_fim && ev.data_fim !== ev.data ? `<small>até ${shortDate(ev.data_fim)}</small>` : "";
  return date + hour + until;
}

function priceHtml(ev) {
  if (ev.gratuito) return '<b class="free">Grátis</b>';
  if (Core.isSoldOut(ev)) return '<b class="out">Esgotado</b>';
  const { value, seller } = Core.splitPrice(ev.preco);
  return value ? `<b>${esc(value)}</b>${seller ? `<small>${esc(seller)}</small>` : ""}` : "";
}

function actionsHtml(ev, mode) {
  const id = esc(ev.id);
  if (mode === "pend") return `<p class="small">Enviado em ${esc(new Date(ev.criado_em || 0).toLocaleString("pt-BR"))}${ev.contato ? `. Contato: ${esc(ev.contato)}` : ""}</p>
    <div class="act"><button class="btn" data-a="aprovar" data-id="${id}">Aprovar</button><button class="btn ghost" data-a="editarSug" data-id="${id}">Editar e aprovar</button><button class="btn no" data-a="recusar" data-id="${id}">Recusar</button></div>`;
  if (mode === "evs") return `<div class="act"><button class="btn ghost" data-a="editar" data-id="${id}">Editar</button><button class="btn no" data-a="excluir" data-id="${id}">Excluir</button></div>`;
  return "";
}

function rowHtml(ev, mode = "", extra = "") {
  const place = [ev.local, ev.bairro !== ev.local ? ev.bairro : ""].filter(Boolean).join(", ");
  const text = Core.description(ev);
  return `<article class="ev">
    <div class="when">${whenHtml(ev, mode)}</div>
    <div class="body">
      <h3>${esc(ev.titulo)}</h3>
      <p>${ev.categoria ? `<span class="cat">${esc(ev.categoria)}</span> ` : ""}${esc(place)}</p>
      ${text ? `<p>${esc(text)}</p>` : ""}
      ${okUrl(ev.link) ? `<a class="more" href="${esc(ev.link.trim())}" target="_blank" rel="noopener noreferrer">Ingressos e informações ${ICON_OUT}</a>` : ""}
      ${extra}${actionsHtml(ev, mode)}
    </div>
    <div class="price">${priceHtml(ev)}</div>
  </article>`;
}

function emptyHtml(title, text, actions = "") {
  return `<div class="empty"><b>${esc(title)}</b>${esc(text)}${actions ? `<div class="act">${actions}</div>` : ""}</div>`;
}

/** "Ensaio do Olodum (20 de jan)" para os avisos de repetido. */
const dupName = (ev) => `"${ev.titulo}" (${shortDate(ev.data)})`;
const sameAs = (o) => JSON.stringify(o);

function showMessage(el, text, kind) {
  el.innerHTML = `<div class="note ${kind}"></div>`;
  el.firstChild.textContent = text;
}

/* ---------- agenda ---------- */
$("#cat").innerHTML = '<option value="">Categoria</option>' + options(CATS);
$("#bairro").innerHTML = '<option value="">Bairro</option>' + options(BAIRROS);

function restoreFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem(FILTERS_KEY) || "{}");
    if (saved.cat) $("#cat").value = saved.cat;
    if (saved.bairro) $("#bairro").value = saved.bairro;
    if (saved.free) setOn($("#free"), true);
  } catch { /* sem armazenamento (aba anônima): começa sem filtros */ }
}
function saveFilters() {
  try {
    localStorage.setItem(FILTERS_KEY, JSON.stringify({ cat: $("#cat").value, bairro: $("#bairro").value, free: isOn($("#free")) }));
  } catch { /* sem armazenamento: o filtro vale só nesta visita */ }
}
const readFilters = () => ({ query: $("#q").value.trim(), category: $("#cat").value, neighborhood: $("#bairro").value, freeOnly: isOn($("#free")), day: dia });

/** Leva a tela ao começo dos resultados; `always` também desce quando a pessoa ainda está no topo. */
function showResults(always = false) {
  const distance = $("#v-agenda").getBoundingClientRect().top - $("#bar").offsetHeight;
  if (always || distance < 0) window.scrollBy({ top: distance, behavior: always ? behavior() : "auto" });
}
function applyFilters() {
  saveFilters();
  renderList();
  showResults();
}
function clearFilters() {
  $("#q").value = ""; $("#cat").value = ""; $("#bairro").value = "";
  setOn($("#free"), false);
  dia = "";
  applyFilters();
}

function renderDays() {
  const t = today(), days = Core.countByDay(Core.upcoming(eventos, t), t);
  if (dia && dia !== WEEKEND && !days.some((d) => d.day === dia)) dia = "";
  const firstTime = !$("#days").children.length;
  $("#days").innerHTML = days.map(({ day, count }, i) => `<button class="day" type="button" data-d="${esc(day)}" aria-pressed="false">${ribbon(day, count, i)}<span class="sr">, ${plural(count, "evento")}</span></button>`).join("");
  $("#dia").innerHTML = '<option value="">Qualquer dia</option>' + days.map(({ day, count }) => `<option value="${esc(day)}">${weekday(day)}, ${shortDate(day)} (${count})</option>`).join("");
  if (firstTime && days.length) {
    $("#days").classList.add("unfurl");
    setTimeout(() => $("#days").classList.remove("unfurl"), UNFURL_MS);
  }
}

function syncControls() {
  $$("#days .day").forEach((b) => setOn(b, b.dataset.d === dia));
  $("#dia").value = dia === WEEKEND ? "" : dia;
  setOn($("#fds"), dia === WEEKEND);
  ["#dia", "#cat", "#bairro"].forEach((s) => $(s).classList.toggle("on", !!$(s).value));
}

function countText(found, active, t) {
  if (!found.length) return active ? "Nenhum evento encontrado" : "";
  if (active) return `${plural(found.length, "evento")} ${found.length === 1 ? "encontrado" : "encontrados"}`;
  const last = found.map(Core.lastDay).reduce((a, b) => (a > b ? a : b), t);
  return `${plural(found.length, "evento")} até ${longDate(last)}`;
}

function groupHtml([day, list]) {
  return `<section class="group"><div class="dh"><span class="tie" aria-hidden="true">${ribbon(day)}</span><div><h2>${dayName(day)}<span class="sr">, ${longDate(day)}</span></h2><p>${plural(list.length, "evento")}</p></div></div><div>${list.map((ev) => rowHtml(ev)).join("")}</div></section>`;
}

function renderList() {
  syncControls();
  const f = readFilters(), active = !!(f.query || f.category || f.neighborhood || f.freeOnly || f.day);
  $("#clear").hidden = !active;
  if (!loaded) return;
  const t = today(), found = Core.sortEvents(Core.upcoming(eventos, t).filter((ev) => Core.matchesFilters(ev, f, t)));
  const firstDay = dia === WEEKEND ? Core.weekend(t).from : dia || t;
  $("#count").textContent = countText(found, active, t);
  const suggest = '<a class="btn ghost" href="#sugerir">Sugerir um evento</a>';
  if (found.length) $("#list").innerHTML = Core.groupByDay(found, firstDay).map(groupHtml).join("");
  else if (active) $("#list").innerHTML = emptyHtml("Nada com esses filtros", "Tente outro dia, categoria ou bairro.", '<button class="btn" type="button" data-clear>Limpar filtros</button>' + suggest);
  else $("#list").innerHTML = emptyHtml("A agenda ainda está vazia", "Conhece um evento? Mande pra gente.", suggest);
}

function scrollRibbonIntoView() {
  const box = $("#days"), picked = box.querySelector('[aria-pressed="true"]');
  if (!picked) return;
  const a = box.getBoundingClientRect(), b = picked.getBoundingClientRect();
  if (b.left < a.left || b.right > a.right) box.scrollBy({ left: b.left - a.left - a.width / 2, behavior: behavior() });
}

$("#q").addEventListener("input", renderList);
$("#fSearch").addEventListener("submit", (e) => { e.preventDefault(); $("#q").blur(); showResults(true); });
["#cat", "#bairro"].forEach((s) => $(s).addEventListener("change", applyFilters));
$("#dia").addEventListener("change", (e) => { dia = e.target.value; applyFilters(); scrollRibbonIntoView(); });
$("#fds").addEventListener("click", () => { dia = dia === WEEKEND ? "" : WEEKEND; applyFilters(); });
$("#free").addEventListener("click", (e) => { setOn(e.currentTarget, !isOn(e.currentTarget)); applyFilters(); });
$("#clear").addEventListener("click", clearFilters);
$("#days").addEventListener("click", (e) => {
  const b = e.target.closest(".day");
  if (!b) return;
  dia = b.dataset.d === dia ? "" : b.dataset.d;
  renderList();
});
$(".arrows").addEventListener("click", (e) => {
  const b = e.target.closest("[data-step]");
  if (b) $("#days").scrollBy({ left: Number(b.dataset.step) * ARROW_STEP, behavior: behavior() });
});
$("#list").addEventListener("click", (e) => {
  if (e.target.closest("[data-clear]")) clearFilters();
  if (e.target.closest("[data-retry]")) {
    $("#count").textContent = "Carregando a agenda…";
    $("#list").innerHTML = SKELETON;
    API.reload();
  }
});

/* ---------- formulários ---------- */
const FIELDS = [
  ["titulo", "Nome do evento", "text", true, "full"],
  ["data", "Data", "date", true],
  ["data_fim", "Termina em <small>se durar mais de um dia</small>", "date", false],
  ["hora", "Horário", "time", false],
  ["categoria", "Categoria", "cat", true],
  ["local", "Local", "text", true],
  ["bairro", "Bairro", "bairro", false],
  ["preco", "Preço <small>ex.: a partir de R$ 40</small>", "text", false],
  ["gratuito", "É gratuito", "check", false],
  ["link", "Link de ingressos ou Instagram", "url", false, "full"],
  ["descricao", "Descrição", "area", false, "full"],
];

function fieldHtml(prefix, [name, text, type, required, cls = ""]) {
  const id = prefix + name, req = required ? " required" : "";
  const label = `<span>${text}${required ? " <small>obrigatório</small>" : ""}</span>`;
  if (type === "cat" || type === "bairro") return `<label for="${id}">${label}<select class="inp" id="${id}" name="${name}"${req}><option value="">Escolha</option>${options(type === "cat" ? CATS : BAIRROS)}</select></label>`;
  if (type === "check") return `<label class="chk" for="${id}"><input type="checkbox" id="${id}" name="${name}">${text}</label>`;
  if (type === "area") return `<label class="${cls}" for="${id}">${label}<textarea class="inp" id="${id}" name="${name}" rows="4" maxlength="1200"></textarea></label>`;
  return `<label class="${cls}" for="${id}">${label}<input class="inp" id="${id}" name="${name}" type="${type}"${req} maxlength="300"${type === "url" ? ' placeholder="https://"' : ""}></label>`;
}
const formHtml = (prefix, end) => FIELDS.map((field) => fieldHtml(prefix, field)).join("") + end;

$("#fSug").innerHTML = formHtml("s_", `<label class="full" for="s_contato"><span>Seu contato <small>opcional, só a moderação vê</small></span><input class="inp" id="s_contato" name="contato" maxlength="200"></label><input class="trap" name="site" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="full row"><button class="btn" type="submit">Enviar sugestão</button></div>`);
$("#fEv").innerHTML = formHtml("e_", `<div class="full foot"><div id="dlgMsg" role="alert"></div><div class="row"><button class="btn" type="submit">Salvar e publicar</button><button class="btn ghost" type="button" id="cancelEv">Cancelar</button></div></div>`);

function readForm(form) {
  const o = Object.fromEntries(FIELDS.map(([name, , type]) => {
    const el = form.elements[name];
    return [name, type === "check" ? el.checked : el.value.trim()];
  }));
  return {
    ...o,
    data_fim: o.data_fim > o.data ? o.data_fim : "",
    link: o.link && !okUrl(o.link) ? "https://" + o.link.replace(/^\w+:\/\//, "") : o.link,
  };
}
/** O fim nunca pode vir antes do começo: o próprio navegador avisa no campo. */
const limitEndDate = (form) => { form.elements.data_fim.min = form.elements.data.value; };
function fillForm(form, ev) {
  FIELDS.forEach(([name, , type]) => {
    const el = form.elements[name];
    if (type === "check") el.checked = !!ev[name];
    else el.value = ev[name] || "";
  });
}
["#fSug", "#fEv"].forEach((s) => $(s).elements.data.addEventListener("input", () => limitEndDate($(s))));
$("#s_data").min = today();

$("#fSug").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target, button = form.querySelector("[type=submit]");
  if (form.elements.site.value) { form.reset(); return; }
  const item = readForm(form), dups = Core.findDuplicates(item, eventos);
  if (Core.hasSame(dups)) {
    showMessage($("#sugMsg"), `Esse evento já está na agenda: ${dupName(dups[0].ev)}. Obrigado por avisar!`, "ok");
    return;
  }
  if (dups.length && sugConfirmed !== sameAs(item)) {
    sugConfirmed = sameAs(item);
    showMessage($("#sugMsg"), `Parece que já temos ${dupName(dups[0].ev)}. Se for outro evento, clique em Enviar sugestão de novo.`, "warn");
    return;
  }
  button.disabled = true;
  try {
    await API.suggest({ ...item, contato: form.elements.contato.value.trim() });
    form.reset();
    sugConfirmed = "";
    showMessage($("#sugMsg"), "Sugestão enviada! Ela entra na agenda assim que for aprovada.", "ok");
  } catch (err) {
    showMessage($("#sugMsg"), String((err && err.userMsg) || "Não deu para enviar agora. Confira os campos e tente de novo."), "err");
  }
  button.disabled = false;
});

/* ---------- moderação ---------- */
function eventsTabHtml() {
  const t = today(), all = [...eventos].sort((a, b) => a.data.localeCompare(b.data));
  const next = all.filter((ev) => Core.lastDay(ev) >= t), past = all.filter((ev) => Core.lastDay(ev) < t);
  const rows = (list) => list.map((ev) => rowHtml(ev, "evs")).join("");
  return (next.length ? `<h2 class="sr">Próximos eventos</h2>${rows(next)}` : emptyHtml("Nenhum evento futuro", "Cadastre o primeiro."))
    + (past.length ? `<h2 class="sub">Já aconteceram (${past.length})</h2>${rows(past)}` : "");
}
function renderMod() {
  const pend = sugestoes.filter((s) => s.status === "pendente").sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)));
  $("#pendCount").textContent = pend.length;
  $("#pendCount").hidden = !pend.length;
  $("#tabPend").textContent = pend.length;
  $("#tabEvs").textContent = eventos.length;
  $$("#modTabs [data-t]").forEach((b) => setOn(b, b.dataset.t === modTab));
  if (modTab === "evs") $("#modList").innerHTML = eventsTabHtml();
  else $("#modList").innerHTML = pend.length ? pendingHtml(pend) : emptyHtml("Tudo em dia", "Nenhuma sugestão esperando revisão.");
}
/** Cada sugestão é comparada com a agenda e com as sugestões mais antigas. */
function pendingDups(pend) {
  return pend.map((s, i) => {
    const inAgenda = Core.findDuplicates(s, eventos), inPend = Core.findDuplicates(s, pend.slice(0, i));
    const same = Core.hasSame(inAgenda) || Core.hasSame(inPend);
    const first = inAgenda[0] || inPend[0];
    return { s, same, text: !first ? "" : same ? `Repetido: ${inAgenda.length && Core.hasSame(inAgenda) ? "já está na agenda como" : "igual à sugestão"} ${dupName(first.ev)}.` : `Parecido com ${dupName(first.ev)}${inAgenda[0] ? ", que já está na agenda" : ", outra sugestão"}. Confira antes de aprovar.` };
  });
}
function pendingHtml(pend) {
  const list = pendingDups(pend), repeated = list.filter((x) => x.same).length;
  const bulk = repeated ? `<div class="note warn bulk"><span>${plural(repeated, "sugestão repete", "sugestões repetem")} o que já existe.</span><button class="btn" data-a="recusarRepetidas">Recusar ${repeated === 1 ? "a repetida" : `as ${repeated} repetidas`}</button></div>` : "";
  return `<h2 class="sr">Sugestões pendentes</h2>${bulk}${list.map((x) => rowHtml(x.s, "pend", x.text ? `<p class="dup${x.same ? " same" : ""}">${esc(x.text)}</p>` : "")).join("")}`;
}
function openEv(ev, title, fromSug = false) {
  const form = $("#fEv");
  editing = { id: ev?.id || null, fromSug };
  evConfirmed = "";
  $("#dlgT").textContent = title;
  $("#dlgMsg").innerHTML = "";
  form.reset();
  if (ev) fillForm(form, ev);
  limitEndDate(form);
  $("#dlg").showModal();
  $("#dlg").scrollTop = 0;
}
function flash(text) {
  showMessage($("#modMsg"), text, "err");
  setTimeout(() => { $("#modMsg").innerHTML = ""; }, MESSAGE_MS);
}

/** Excluir pede um segundo clique, e desiste sozinho depois de alguns segundos. */
async function deleteEv(id, button) {
  if (confirmId === id) {
    confirmId = null;
    button.disabled = true;
    return API.deleteEvent(id);
  }
  confirmId = id;
  button.textContent = "Confirmar exclusão";
  setTimeout(() => {
    if (confirmId !== id) return;
    confirmId = null;
    button.textContent = "Excluir";
  }, CONFIRM_MS);
}

$("#modTabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-t]");
  if (b) { modTab = b.dataset.t; renderMod(); }
});
$("#newEv").addEventListener("click", () => openEv(null, "Cadastrar evento"));
$("#cancelEv").addEventListener("click", () => $("#dlg").close());
$("#fEv").addEventListener("submit", async (e) => {
  e.preventDefault();
  const o = readForm(e.target), button = e.target.querySelector("[type=submit]");
  const others = editing.fromSug ? eventos : eventos.filter((ev) => ev.id !== editing.id);
  const dups = Core.findDuplicates(o, others);
  if (dups.length && evConfirmed !== sameAs(o)) {
    evConfirmed = sameAs(o);
    const what = Core.hasSame(dups) ? "Já existe" : "Parece que já existe";
    showMessage($("#dlgMsg"), `${what} ${dupName(dups[0].ev)} na agenda. Se for outro evento, clique em salvar de novo.`, "warn");
    return;
  }
  button.disabled = true;
  $("#dlgMsg").innerHTML = "";
  try {
    if (editing.fromSug) await API.approve(sugestoes.find((s) => s.id === editing.id), o);
    else await API.saveEvent(editing.id, o);
    evConfirmed = "";
    $("#dlg").close();
  } catch (err) {
    showMessage($("#dlgMsg"), err?.repeated ? "O banco recusou: já existe um evento com esse nome, nesse dia e nesse local." : "Não foi possível salvar. Nada foi perdido: confira a conexão e tente de novo.", "err");
  }
  button.disabled = false;
});
$("#modList").addEventListener("click", async (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const { id, a } = b.dataset;
  const sug = sugestoes.find((s) => s.id === id), ev = eventos.find((x) => x.id === id);
  try {
    if (a === "aprovar" && Core.hasSame(Core.findDuplicates(sug, eventos))) flash("Essa sugestão já está na agenda. Use Recusar.");
    else if (a === "aprovar") { b.disabled = true; await API.approve(sug, sug); }
    else if (a === "recusarRepetidas") { b.disabled = true; await rejectRepeated(); }
    else if (a === "editarSug") openEv(sug, "Revisar antes de publicar", true);
    else if (a === "recusar") { b.disabled = true; await API.reject(sug); }
    else if (a === "editar") openEv(ev, "Editar evento");
    else if (a === "excluir") await deleteEv(id, b);
  } catch {
    b.disabled = false;
    flash("A ação falhou. Tente de novo.");
  }
});

async function rejectRepeated() {
  const pend = sugestoes.filter((s) => s.status === "pendente").sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em)));
  for (const { s } of pendingDups(pend).filter((x) => x.same)) await API.reject(s);
}

/* ---------- importar planilha ---------- */
const SHEET_MODEL = "titulo;data;data_fim;hora;categoria;local;bairro;preco;gratuito;link;descricao\r\nEnsaio de verão;20/01/2027;;20h;Show;Largo do Pelourinho;Pelourinho;A partir de R$ 40;não;https://instagram.com/exemplo;Ensaio aberto ao público\r\n";
const STATUS_TEXT = { novo: "Novo", parecido: "Parecido", repetido: "Repetido", erro: "Com erro" };
$("#impModel").href = "data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + SHEET_MODEL);

/** Excel em português costuma salvar em Windows-1252; o resto, em UTF-8. */
function decodeSheet(buffer) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
  catch { return new TextDecoder("windows-1252").decode(buffer); }
}
function sheetRowHtml(r) {
  const why = r.status === "erro" ? r.problems.join(", ")
    : r.status === "repetido" ? (r.inFile ? `igual a ${dupName(r.matches[0].ev)}, mais acima no arquivo` : `já está na agenda como ${dupName(r.matches[0].ev)}`)
    : r.status === "parecido" ? `parecido com ${dupName(r.matches[0].ev)}` : "";
  const pick = r.status === "parecido" ? `<label class="chk"><input type="checkbox" data-line="${r.line}">Importar mesmo assim</label>` : "";
  const when = r.ev.data ? `${weekday(r.ev.data)}, ${shortDate(r.ev.data)}` : "sem data";
  return `<li class="imp ${r.status}"><span class="tag">${STATUS_TEXT[r.status]}</span><div><b>${esc(r.ev.titulo || "(sem nome)")}</b><small>Linha ${r.line} · ${esc(when)}${why ? ` · ${esc(why)}` : ""}</small>${pick}</div></li>`;
}
function chosenRows() {
  const picked = new Set($$("#impList [data-line]:checked").map((c) => Number(c.dataset.line)));
  return (sheet || []).filter((r) => r.status === "novo" || (r.status === "parecido" && picked.has(r.line)));
}
function updateImportButton() {
  const n = chosenRows().length;
  $("#impGo").disabled = !n;
  $("#impGo").textContent = n ? `Importar ${plural(n, "evento")}` : "Importar";
}
function renderSheet() {
  const read = Core.readSheet(sheetText);
  if (read.error) { sheet = null; $("#impSum").innerHTML = ""; $("#impList").innerHTML = ""; showMessage($("#impMsg"), read.error, "err"); updateImportButton(); return; }
  sheet = Core.classifyImport(read.rows, eventos);
  const count = (st) => sheet.filter((r) => r.status === st).length;
  const parts = [[count("novo"), "novo", "novos"], [count("parecido"), "parecido", "parecidos"], [count("repetido"), "repetido", "repetidos"], [count("erro"), "com erro", "com erro"]].filter(([n]) => n);
  $("#impSum").innerHTML = `<p><b>${plural(sheet.length, "linha")}:</b> ${parts.map(([n, one, many]) => plural(n, one, many)).join(", ")}. Repetidos e linhas com erro não entram; os parecidos só entram se você marcar.</p>`;
  const order = { erro: 0, parecido: 1, repetido: 2, novo: 3 };
  $("#impList").innerHTML = `<ul class="imps">${[...sheet].sort((a, b) => order[a.status] - order[b.status] || a.line - b.line).map(sheetRowHtml).join("")}</ul>`;
  updateImportButton();
}
$("#impOpen").addEventListener("click", () => {
  sheet = null; sheetText = "";
  $("#impFile").value = "";
  ["#impSum", "#impList", "#impMsg"].forEach((s) => { $(s).innerHTML = ""; });
  updateImportButton();
  $("#dlgImp").showModal();
});
$("#impClose").addEventListener("click", () => $("#dlgImp").close());
$("#impFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  $("#impMsg").innerHTML = "";
  if (!file) return;
  sheetText = decodeSheet(await file.arrayBuffer());
  renderSheet();
});
$("#impList").addEventListener("change", updateImportButton);
$("#impGo").addEventListener("click", async () => {
  const rows = chosenRows(), button = $("#impGo");
  button.disabled = true;
  button.textContent = "Importando…";
  try {
    const saved = await API.importEvents(rows.map((r) => r.ev));
    renderSheet();
    showMessage($("#impMsg"), `${plural(saved, "evento importado", "eventos importados")}. Eles já estão no ar.`, "ok");
  } catch (err) {
    renderSheet();
    const done = err?.saved ? `${plural(err.saved, "evento foi importado", "eventos foram importados")} antes do erro. A lista acima já mostra o que falta. ` : "";
    showMessage($("#impMsg"), done + (err?.repeated ? "O banco recusou um evento repetido." : "Não foi possível importar agora. Tente de novo."), "err");
  }
});

/* ---------- login ---------- */
$("#fLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    await API.login($("#l_email").value.trim(), $("#l_pass").value);
    $("#l_pass").value = "";
    $("#loginMsg").innerHTML = "";
  } catch (err) {
    showMessage($("#loginMsg"), String((err && err.userMsg) || "E-mail ou senha incorretos."), "err");
  }
});
$("#logout").addEventListener("click", async () => { await API.logout(); location.hash = "#agenda"; });

/* ---------- rotas ---------- */
function route() {
  const asked = (location.hash || "#agenda").slice(1).replace(/^admin$/, "moderar");
  const view = ["agenda", "sugerir", "moderar"].includes(asked) ? asked : "agenda";
  const section = view === "moderar" && !isAdmin ? (API.needsLogin ? "login" : "agenda") : view;
  ["agenda", "sugerir", "moderar", "login"].forEach((k) => { $("#v-" + k).hidden = k !== section; });
  $("#hero").hidden = $("#bar").hidden = section !== "agenda";
  document.title = TITLES[section];
  $$(".links a").forEach((a) => {
    if (a.dataset.v === view) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  if (section === "moderar") renderMod();
}
window.addEventListener("hashchange", () => {
  route();
  scrollTo(0, 0);
  $("#conteudo").focus({ preventScroll: true });
});
$("#skip").addEventListener("click", (e) => { e.preventDefault(); $("#conteudo").focus(); });

restoreFilters();
renderDays();
route();
renderList();

API.start({
  events(list) {
    eventos = list;
    loaded = true;
    renderDays();
    renderList();
    if (isAdmin) renderMod();
  },
  suggestions(list) { sugestoes = list; renderMod(); },
  admin(on) {
    isAdmin = on;
    $("#navMod").hidden = !on;
    $("#logout").hidden = !on || !API.needsLogin;
    route();
  },
  status(text, canRetry = false) {
    $("#count").textContent = "";
    $("#list").innerHTML = emptyHtml(text, canRetry ? "Confira sua internet e tente de novo." : "", canRetry ? '<button class="btn" type="button" data-retry>Tentar de novo</button>' : "");
  },
});
}
