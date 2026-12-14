// Rode com: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const Core = require("../agenda-core.js");

const olodum = { id: "1", titulo: "Ensaio do Olodum", data: "2027-01-20", local: "Pelourinho" };
const kinds = (item, list) => Core.findDuplicates(item, list).map((d) => d.kind);

test("mesmo nome, mesma data e mesmo local é igual, mesmo com acento e pontuação diferentes", () => {
  assert.deepEqual(kinds({ titulo: "ENSAIO DO OLODUM!", data: "2027-01-20", local: "pelourinho" }, [olodum]), ["igual"]);
  assert.deepEqual(kinds({ titulo: "Ensaio do Olodum", data: "2027-01-20" }, [olodum]), ["igual"]);
});

test("nome parecido no mesmo dia é parecido", () => {
  assert.deepEqual(kinds({ titulo: "Olodum ensaio no Pelô", data: "2027-01-20" }, [olodum]), ["parecido"]);
  assert.deepEqual(kinds({ titulo: "Olodum, ensaios de verão", data: "2027-01-20" }, [olodum]), ["parecido"]);
});

test("mesmo nome em outro local ou outro dia não é repetido", () => {
  assert.deepEqual(kinds({ titulo: "Ensaio do Olodum", data: "2027-01-20", local: "Rio Vermelho" }, [olodum]), ["parecido"]);
  assert.deepEqual(kinds({ titulo: "Ensaio do Olodum", data: "2027-01-27" }, [olodum]), []);
  assert.deepEqual(kinds({ titulo: "Festa Branca", data: "2027-01-20" }, [{ titulo: "Festa Junina", data: "2027-01-20" }]), []);
});

test("evento de vários dias conta em todos os dias", () => {
  const verao = { titulo: "Festival de Verão", data: "2027-01-10", data_fim: "2027-01-12" };
  assert.deepEqual(kinds({ titulo: "Festival de Verao", data: "2027-01-11" }, [verao]), ["igual"]);
});

test("um evento não repete ele mesmo", () => {
  assert.deepEqual(kinds(olodum, [olodum]), []);
});

test("CSV com ponto e vírgula, aspas e acentos", () => {
  const rows = Core.parseCsv('﻿titulo;data;descricao\r\n"Samba; Feijoada";20/01/2027;"Disse ""oi"""\r\n\r\n');
  assert.deepEqual(rows, [["titulo", "data", "descricao"], ["Samba; Feijoada", "20/01/2027", 'Disse "oi"']]);
  assert.deepEqual(Core.parseCsv("a,b\n1,2"), [["a", "b"], ["1", "2"]]);
});

test("datas e horários em vários formatos", () => {
  assert.equal(Core.toDate("2027-01-20"), "2027-01-20");
  assert.equal(Core.toDate("20/01/2027"), "2027-01-20");
  assert.equal(Core.toDate("5/2/27"), "2027-02-05");
  assert.equal(Core.toDate("31/02/2027"), null);
  assert.equal(Core.toDate(""), "");
  assert.equal(Core.toHour("20h"), "20:00");
  assert.equal(Core.toHour("20h30"), "20:30");
  assert.equal(Core.toHour("8:05"), "08:05");
  assert.equal(Core.toHour("25h"), null);
});

test("planilha vira eventos, com nomes de coluna em português e erros por linha", () => {
  const csv = "Nome do evento;Data;Horário;Grátis;Link\nLavagem;15/01/2027;10h;sim;instagram.com/x\n;20/01/2027;;;\nShow;99/99/2027;;;";
  const { rows } = Core.readSheet(csv);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].problems, []);
  assert.equal(rows[0].ev.data, "2027-01-15");
  assert.equal(rows[0].ev.hora, "10:00");
  assert.equal(rows[0].ev.gratuito, true);
  assert.equal(rows[0].ev.link, "https://instagram.com/x");
  assert.equal(rows[1].line, 3);
  assert.deepEqual(rows[1].problems, ["falta o nome"]);
  assert.match(rows[2].problems[0], /inválida/);
  assert.match(Core.readSheet("local;bairro\nx;y").error, /titulo e data/);
  assert.match(Core.readSheet("").error, /vazio/);
});

test("importação separa novos, parecidos, repetidos e erros, inclusive dentro do próprio arquivo", () => {
  const { rows } = Core.readSheet([
    "titulo,data,local",
    "Ensaio do Olodum,20/01/2027,Pelourinho",
    "Olodum ensaio especial,20/01/2027,",
    "Festa Nova,21/01/2027,Barra",
    "Festa nova,21/01/2027,Barra",
    "Sem data,,",
  ].join("\n"));
  const result = Core.classifyImport(rows, [olodum]).map((r) => r.status);
  assert.deepEqual(result, ["repetido", "parecido", "novo", "repetido", "erro"]);
});
