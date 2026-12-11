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

const AgendaCore = {
  ymd, parse, addDays, lastDay, upcoming, weekend, matchesFilters, countByDay,
  sortEvents, groupByDay, hourLabel, needsHour, description, isSoldOut, splitPrice,
};
if (typeof module !== "undefined") module.exports = AgendaCore;
else window.AgendaCore = AgendaCore;
}
