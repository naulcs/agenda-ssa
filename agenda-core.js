// Regras da agenda que não dependem da tela: datas, busca, agrupamento e textos.
// Usado pelo site (window.AgendaCore) e pelos testes (tests/agenda-core.test.js).
{
const MAX_DAYS_PER_EVENT = 62; // proteção contra data_fim digitada errada
const NO_HOUR = "99";          // joga "sem horário" para o fim do dia

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const addDays = (day, n) => {
  const d = parse(day);
  return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

const lastDay = (ev) => ev.data_fim || ev.data;
const upcoming = (events, today) => events.filter((ev) => lastDay(ev) >= today);

/** De sexta a domingo da semana atual, sem incluir dias que já passaram. */
function weekend(today) {
  const weekday = parse(today).getDay();
  const friday = weekday === 0 ? addDays(today, -2) : addDays(today, 5 - weekday);
  return { from: friday < today ? today : friday, to: addDays(friday, 2) };
}

/** Sem acentos, minúsculo e com Y valendo I: "reveillon" acha Réveillon, "iemanja" acha Yemanjá. */
const normalize = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/y/g, "i");

function matchesText(ev, query) {
  const text = normalize([ev.titulo, ev.local, ev.bairro, ev.descricao, ev.categoria].join(" "));
  return normalize(query).split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

function matchesDay(ev, day, today) {
  if (!day) return true;
  const { from, to } = day === "fds" ? weekend(today) : { from: day, to: day };
  return ev.data <= to && lastDay(ev) >= from;
}

function matchesFilters(ev, f, today) {
  if (f.category && ev.categoria !== f.category) return false;
  if (f.neighborhood && ev.bairro !== f.neighborhood) return false;
  if (f.freeOnly && !ev.gratuito) return false;
  return matchesText(ev, f.query) && matchesDay(ev, f.day, today);
}

/** Todos os dias de um evento, de hoje em diante. */
function eventDays(ev, today) {
  const start = ev.data < today ? today : ev.data;
  const days = [];
  for (let day = start; day <= lastDay(ev) && days.length < MAX_DAYS_PER_EVENT; day = addDays(day, 1)) days.push(day);
  return days;
}

function countByDay(events, today) {
  const totals = new Map();
  events.flatMap((ev) => eventDays(ev, today)).forEach((day) => totals.set(day, (totals.get(day) || 0) + 1));
  return [...totals].map(([day, count]) => ({ day, count })).sort((a, b) => a.day.localeCompare(b.day));
}

const sortKey = (ev) => ev.data + (ev.hora || NO_HOUR);
const sortEvents = (events) => [...events].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));

/** Grupos [dia, eventos]; o que começou antes de `firstDay` entra em `firstDay`. */
function groupByDay(events, firstDay) {
  const groups = new Map();
  events.forEach((ev) => {
    const day = ev.data < firstDay ? firstDay : ev.data;
    groups.set(day, [...(groups.get(day) || []), ev]);
  });
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

const hourLabel = (hora) => String(hora ?? "").replace(":00", "h").replace(":", "h");
const needsHour = (ev) => !ev.hora && /hor[áa]rio[^.]*a confirmar/i.test(ev.descricao || "");
const description = (ev) => (ev.descricao || "").replace(/\s*Hor[áa]rio a confirmar\.?\s*/i, " ").trim();
const isSoldOut = (ev) => /^esgotado$/i.test((ev.preco || "").trim());

/** "A partir de R$ 32 (Eventim)" vira { value: "A partir de R$ 32", seller: "Eventim" }. */
function splitPrice(preco) {
  const text = (preco || "").trim();
  const [, value, seller] = text.match(/^(.+?)\s*\(([^()]+)\)$/) || [];
  return value ? { value, seller } : { value: text, seller: "" };
}

/* ---------- eventos repetidos ---------- */
const SIMILAR_SHORT = 0.75; // parte do nome menor que precisa bater
const SIMILAR_LONG = 0.5;   // parte do nome maior que precisa bater
const STOP_WORDS = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "as", "os", "com", "no", "na", "nos", "nas", "em"]);

/** Nome sem acento, pontuação e maiúsculas. O banco usa a mesma regra (supabase/repetidos.sql). */
const textKey = (s) => normalize(s).replace(/[^a-z0-9]+/g, " ").trim();
/** Palavras do nome sem as miúdas ("de", "do"…) e sem o plural: "ensaios" conta como "ensaio". */
const words = (s) => new Set(textKey(s).split(" ").filter((w) => w && !STOP_WORDS.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)));
const overlaps = (a, b) => Boolean(a.data && b.data) && a.data <= lastDay(b) && b.data <= lastDay(a);
const samePlace = (a, b) => !textKey(a.local) || !textKey(b.local) || textKey(a.local) === textKey(b.local);

function similarTitles(a, b) {
  const x = words(a), y = words(b);
  if (!x.size || !y.size) return false;
  const common = [...x].filter((w) => y.has(w)).length;
  return common / Math.min(x.size, y.size) >= SIMILAR_SHORT && common / Math.max(x.size, y.size) >= SIMILAR_LONG;
}

/** Eventos de `events` que repetem `item` nas mesmas datas: "igual" (mesmo nome e local) ou "parecido". */
function findDuplicates(item, events) {
  return events
    .filter((ev) => !(item.id && ev.id === item.id) && overlaps(item, ev))
    .map((ev) => {
      if (textKey(ev.titulo) === textKey(item.titulo) && samePlace(ev, item)) return { ev, kind: "igual" };
      return similarTitles(ev.titulo, item.titulo) ? { ev, kind: "parecido" } : null;
    })
    .filter(Boolean)
    .sort((a, b) => (a.kind === "igual" ? 0 : 1) - (b.kind === "igual" ? 0 : 1));
}
const hasSame = (dups) => dups.some((d) => d.kind === "igual");

/* ---------- planilha (CSV) ---------- */
const COLUMNS = {
  titulo: ["titulo", "nome", "evento", "nome do evento"],
  data: ["data", "inicio", "data inicio", "data de inicio", "comeca em"],
  data_fim: ["data fim", "termina", "termina em", "fim", "ate", "data final"],
  hora: ["hora", "horario"],
  categoria: ["categoria", "tipo"],
  local: ["local", "lugar"],
  bairro: ["bairro"],
  preco: ["preco", "valor", "ingresso"],
  gratuito: ["gratuito", "gratis", "de graca"],
  link: ["link", "site", "instagram", "ingressos"],
  descricao: ["descricao", "detalhes", "sobre"],
};
const LIMITS = { titulo: 300, hora: 20, categoria: 60, local: 300, bairro: 100, preco: 300, link: 500, descricao: 1200 };
const YES = /^(sim|s|x|true|1|verdadeiro|gratis|gratuito)$/;

/** Lê CSV com vírgula, ponto e vírgula (Excel em português) ou tabulação, e aspas. */
function parseCsv(text) {
  const src = String(text ?? "").replace(/^﻿/, "");
  const head = src.split(/\r?\n/, 1)[0];
  const count = (c) => head.split(c).length - 1;
  const sep = count(";") > count(",") ? ";" : count("\t") > count(",") ? "\t" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      rows.push([...row, cell]); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim()));
}

function validDate(y, m, d) {
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d ? ymd(date) : null;
}
/** "2027-01-20", "20/01/2027" ou "20/01/27". Vazio vira "", inválido vira null. */
function toDate(value) {
  const s = String(value ?? "").trim();
  if (!s) return "";
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return validDate(+iso[1], +iso[2], +iso[3]);
  const br = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/);
  if (br) return validDate(br[3].length === 2 ? 2000 + +br[3] : +br[3], +br[2], +br[1]);
  return null;
}
/** "20h", "20h30", "20:00" viram "20:00"/"20:30". Vazio vira "", inválido vira null. */
function toHour(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return "";
  const m = s.match(/^(\d{1,2})\s*(?:h|:)\s*(\d{2})?\s*h?$/) || s.match(/^(\d{1,2})$/);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return null;
  return `${pad(+m[1])}:${m[2] || "00"}`;
}
function toLink(value) {
  const s = String(value ?? "").trim();
  if (!s || /\s/.test(s)) return s;
  return /^https:\/\//i.test(s) ? s : "https://" + s.replace(/^\w+:\/\//, "");
}

function rowToEvent(cells, index, line) {
  const get = (field) => (index[field] == null ? "" : String(cells[index[field]] ?? "").trim());
  const data = toDate(get("data")), fim = toDate(get("data_fim")), hora = toHour(get("hora"));
  const ev = {
    titulo: get("titulo"), data: data || "", data_fim: fim && fim !== data ? fim : "", hora: hora || "",
    categoria: get("categoria"), local: get("local"), bairro: get("bairro"), preco: get("preco"),
    gratuito: YES.test(textKey(get("gratuito"))), link: toLink(get("link")), descricao: get("descricao"),
  };
  const problems = [];
  if (ev.titulo.length < 2) problems.push("falta o nome");
  if (data === null) problems.push(`data "${get("data")}" inválida`);
  else if (!data) problems.push("falta a data");
  if (fim === null) problems.push(`data de fim "${get("data_fim")}" inválida`);
  else if (fim && data && fim < data) problems.push("termina antes de começar");
  if (hora === null) problems.push(`horário "${get("hora")}" inválido`);
  if (ev.link && !/^https:\/\/\S+$/.test(ev.link)) problems.push("link inválido");
  Object.entries(LIMITS).forEach(([field, max]) => { if (ev[field].length > max) problems.push(`${field} longo demais`); });
  return { line, ev, problems };
}

/** Planilha em linhas { line, ev, problems }; `line` é a linha no arquivo (a 1 é o cabeçalho). */
function readSheet(text) {
  const [head, ...body] = parseCsv(text);
  if (!head) return { error: "O arquivo está vazio." };
  const index = {};
  head.forEach((name, i) => {
    const key = textKey(name);
    Object.entries(COLUMNS).forEach(([field, names]) => { if (index[field] == null && names.includes(key)) index[field] = i; });
  });
  if (index.titulo == null || index.data == null) return { error: "A planilha precisa ter as colunas titulo e data na primeira linha." };
  return { rows: body.map((cells, i) => rowToEvent(cells, index, i + 2)) };
}

/** Marca cada linha: "novo", "parecido" (você decide), "repetido" ou "erro" (não entram). */
function classifyImport(rows, events) {
  const accepted = [];
  return rows.map((row) => {
    if (row.problems.length) return { ...row, status: "erro", matches: [] };
    const inFile = findDuplicates(row.ev, accepted).filter((d) => d.kind === "igual");
    const inAgenda = findDuplicates(row.ev, events);
    const status = inFile.length || hasSame(inAgenda) ? "repetido" : inAgenda.length ? "parecido" : "novo";
    if (status !== "repetido") accepted.push(row.ev);
    return { ...row, status, inFile: inFile.length > 0, matches: inFile.length ? inFile : inAgenda };
  });
}

const AgendaCore = {
  ymd, parse, addDays, lastDay, upcoming, weekend, matchesFilters, countByDay,
  sortEvents, groupByDay, hourLabel, needsHour, description, isSoldOut, splitPrice,
  textKey, findDuplicates, hasSame, parseCsv, toDate, toHour, readSheet, classifyImport,
};
if (typeof module !== "undefined") module.exports = AgendaCore;
else window.AgendaCore = AgendaCore;
}
