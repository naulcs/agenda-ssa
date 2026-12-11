// Rode com: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const Core = require("../agenda-core.js");

const HOJE = "2026-12-11"; // sexta-feira
const evento = (extra = {}) => ({ titulo: "Show", data: "2026-12-18", categoria: "Show", ...extra });
const filtro = (extra = {}) => ({ query: "", category: "", neighborhood: "", freeOnly: false, day: "", ...extra });
const acha = (ev, f) => Core.matchesFilters(ev, filtro(f), HOJE);

test("busca ignora acentos e maiúsculas", () => {
  assert.ok(acha(evento({ titulo: "Réveillon da Baía" }), { query: "reveillon" }));
  assert.ok(acha(evento({ titulo: "Bênção do Olodum" }), { query: "BENCAO" }));
});

test("busca encontra Iemanjá escrita com I ou com Y", () => {
  assert.ok(acha(evento({ titulo: "Festa de Iemanjá" }), { query: "yemanja" }));
  assert.ok(acha(evento({ titulo: "Enxaguada de Yemanjá" }), { query: "iemanjá" }));
});

test("busca com várias palavras exige todas, em qualquer ordem", () => {
  const ev = evento({ titulo: "Circuito da Mainha – Ivete Sangalo", bairro: "Comércio" });
  assert.ok(acha(ev, { query: "comercio ivete" }));
  assert.ok(!acha(ev, { query: "ivete pituba" }));
});

test("filtros de categoria, bairro e gratuito se combinam", () => {
  const ev = evento({ categoria: "Samba", bairro: "Pelourinho", gratuito: true });
  assert.ok(acha(ev, { category: "Samba", neighborhood: "Pelourinho", freeOnly: true }));
  assert.ok(!acha(ev, { category: "Axé" }));
  assert.ok(!acha(ev, { neighborhood: "Barra" }));
  assert.ok(!acha(evento({ gratuito: false }), { freeOnly: true }));
});

test("evento de vários dias conta em todos os dias", () => {
  const carnaval = evento({ data: "2027-02-05", data_fim: "2027-02-09" });
  const dias = Core.countByDay([carnaval], HOJE).map((d) => d.day);
  assert.deepEqual(dias, ["2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09"]);
  assert.ok(acha(carnaval, { day: "2027-02-07" }));
  assert.ok(!acha(carnaval, { day: "2027-02-10" }));
});

test("evento em andamento só conta de hoje em diante", () => {
  const ev = evento({ data: "2026-12-09", data_fim: "2026-12-12" });
  assert.deepEqual(Core.countByDay([ev], HOJE).map((d) => d.day), ["2026-12-11", "2026-12-12"]);
});

test("a lista de dias não é cortada em 30", () => {
  const eventos = Array.from({ length: 45 }, (_, i) => evento({ data: Core.addDays("2026-12-18", i) }));
  assert.equal(Core.countByDay(eventos, HOJE).length, 45);
});

test("conta quantos eventos há em cada dia, em ordem", () => {
  const dias = Core.countByDay([evento({ data: "2026-12-19" }), evento(), evento()], HOJE);
  assert.deepEqual(dias, [{ day: "2026-12-18", count: 2 }, { day: "2026-12-19", count: 1 }]);
});

test("fim de semana vai de sexta a domingo e não volta no tempo", () => {
  assert.deepEqual(Core.weekend("2026-12-09"), { from: "2026-12-11", to: "2026-12-13" });
  assert.deepEqual(Core.weekend("2026-12-11"), { from: "2026-12-11", to: "2026-12-13" });
  assert.deepEqual(Core.weekend("2026-12-12"), { from: "2026-12-12", to: "2026-12-13" });
  assert.deepEqual(Core.weekend("2026-12-13"), { from: "2026-12-13", to: "2026-12-13" });
});

test("filtro de fim de semana inclui evento que atravessa o período", () => {
  assert.ok(acha(evento({ data: "2026-12-13" }), { day: "fds" }));
  assert.ok(acha(evento({ data: "2026-12-10", data_fim: "2026-12-20" }), { day: "fds" }));
  assert.ok(!acha(evento({ data: "2026-12-14" }), { day: "fds" }));
});

test("agrupa por dia, juntando no primeiro dia o que já começou", () => {
  const antigo = evento({ titulo: "A", data: "2026-12-01", data_fim: "2026-12-30" });
  const novo = evento({ titulo: "B" });
  assert.deepEqual(Core.groupByDay([novo, antigo], HOJE), [["2026-12-11", [antigo]], ["2026-12-18", [novo]]]);
});

test("ordena por data e horário, com horário indefinido no fim do dia", () => {
  const a = evento({ titulo: "a" }), b = evento({ titulo: "b", hora: "20:00" }), c = evento({ titulo: "c", hora: "16:00" });
  const original = [a, b, c];
  assert.deepEqual(Core.sortEvents(original).map((e) => e.titulo), ["c", "b", "a"]);
  assert.deepEqual(original.map((e) => e.titulo), ["a", "b", "c"]);
});

test("esconde o que já terminou", () => {
  const passado = evento({ data: "2026-12-10" }), andamento = evento({ data: "2026-12-01", data_fim: HOJE });
  assert.deepEqual(Core.upcoming([passado, andamento], HOJE), [andamento]);
});

test("formata horário e separa o preço de quem vende", () => {
  assert.equal(Core.hourLabel("20:00"), "20h");
  assert.equal(Core.hourLabel("21:30"), "21h30");
  assert.deepEqual(Core.splitPrice("A partir de R$ 32 (Eventim)"), { value: "A partir de R$ 32", seller: "Eventim" });
  assert.deepEqual(Core.splitPrice("R$ 20 (inteira) e R$ 10 (meia), bilheteria"), { value: "R$ 20 (inteira) e R$ 10 (meia), bilheteria", seller: "" });
  assert.deepEqual(Core.splitPrice(null), { value: "", seller: "" });
});

test("reconhece horário a confirmar e não o repete na descrição", () => {
  const ev = evento({ descricao: "Réveillon. Horário a confirmar." });
  assert.ok(Core.needsHour(ev));
  assert.equal(Core.description(ev), "Réveillon.");
  assert.ok(!Core.needsHour(evento({ hora: "20:00", descricao: "Local a confirmar." })));
  assert.ok(!Core.needsHour(evento({ descricao: "Local a confirmar." })));
});

test("aceita evento sem campos opcionais", () => {
  assert.ok(acha({ titulo: "X", data: "2026-12-18" }, { query: "x" }));
  assert.equal(Core.description({}), "");
  assert.equal(Core.isSoldOut({ preco: "Esgotado" }), true);
  assert.equal(Core.isSoldOut({}), false);
});
