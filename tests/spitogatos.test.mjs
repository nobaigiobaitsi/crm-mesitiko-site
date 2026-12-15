import test from "node:test";
import assert from "node:assert/strict";
import { spitogatosAreas, spitogatosSearch } from "../src/domain/spitogatos.ts";

const request = {
  transaction: "Πώληση",
  area: "Βούλα",
  budget: "500000",
  minsqm: "90",
  minbeds: "2",
};
const base = "https://www.spitogatos.gr/";
const sale = base + "pwliseis-katoikies/";
const rent = base + "enoikiaseis-katoikies/";

test("reproduces the verified sale and rental URLs with only the five search criteria", () => {
  const data = {
    ...request,
    title: "Ιδιωτική ζήτηση",
    contact: "client-id",
    phone: "123456789",
    email: "private@example.org",
    notes: "Ιδιωτικές σημειώσεις",
    assigned_to: "agent",
  };
  assert.deepEqual(spitogatosSearch(data), {
    href: sale + "voula/timi_eos-500000/emvado_apo-90/dwmatia_apo-2",
    needsArea: false,
  });
  assert.equal(
    spitogatosSearch({
      ...data,
      transaction: "Ενοικίαση",
      area: "  ΓΛΥΦΑΔΑ ",
      budget: "1500",
      minsqm: "80",
    }).href,
    rent + "glyfada/timi_eos-1500/emvado_apo-80/dwmatia_apo-2",
  );
});

test("empty filters are omitted and bedroom, size and budget bounds are preserved", () => {
  for (const budget of [undefined, "", " "]) {
    assert.equal(
      spitogatosSearch({ ...request, budget }).href,
      sale + "voula/emvado_apo-90/dwmatia_apo-2",
    );
  }
  assert.equal(
    spitogatosSearch({ ...request, budget: "", minsqm: "0", minbeds: "" }).href,
    sale + "voula",
  );
  assert.equal(
    spitogatosSearch({
      ...request,
      budget: "200000.95",
      minsqm: "75.5",
      minbeds: "8",
    }).href,
    sale + "voula/timi_eos-200000/emvado_apo-76/dwmatia_apo-8",
  );
  for (const invalid of [
    { budget: "0" },
    { budget: "NaN" },
    { minbeds: "11" },
    { minsqm: "-10" },
    { transaction: "" },
  ]) {
    const result = spitogatosSearch({ ...request, ...invalid });
    assert.ok(result.error);
    assert.equal(result.href, undefined);
  }
});

test("distinguishes neighbourhoods, accepts common spellings and handles multiple locations", () => {
  for (const [area, path] of [
    ["Βάρη – Βάρκιζα", "vari-varkiza"],
    ["Βάρκιζα", "varkiza-vari-varkiza"],
    ["Βάρη", "vari-vari-varkiza"],
    ["Voula", "voula"],
    ["Γλυφαδα Αττικής", "glyfada"],
    ["Βούλα, ΑΤΤΙΚΗ", "voula"],
    ["Παγκράτι, Αθήνα", "pagkrati"],
    ["Πανόραμα Βούλας", "panorama-voula"],
    ["ΝΟΤΙΑ ΠΡΟΑΣΤΙΑ", "athina-notia-proastia"],
    ["Π. Φάληρο", "palaio-faliro"],
    ["Βούλα, Γλυφάδα", "pollaples_perioxes-2205,2208"],
    ["Βούλα / ΒΟΥΛΑ & Βουλιαγμένη", "pollaples_perioxes-2205,2206"],
    ["Γλυφάδα και Ελληνικό", "pollaples_perioxes-2208,2210"],
  ]) {
    assert.equal(
      spitogatosSearch({ transaction: "Πώληση", area }).href,
      sale + path,
      area,
    );
  }
});

test("unmapped text is never sent and manual area selection retains the saved filters", () => {
  for (const area of [
    undefined,
    "",
    "Αλλού",
    "Βούλα / Αλλού",
    "Γλυφάδα, Κηφισιά",
    "Βούλα?contact=123",
    "https://other.example/",
  ]) {
    const data = Object.freeze({ ...request, area, transaction: "Ενοικίαση" });
    assert.deepEqual(spitogatosSearch(data), {
      href: base + "rent",
      needsArea: true,
    });
    assert.equal(
      spitogatosSearch(data, "Βουλιαγμένη").href,
      rent + "vouliagmeni/timi_eos-500000/emvado_apo-90/dwmatia_apo-2",
    );
  }
  const paths = spitogatosAreas.map(
    (area) => spitogatosSearch({ transaction: "Πώληση", area }).href,
  );
  assert.ok(paths.every((href) => href.startsWith(sale)));
  assert.equal(new Set(paths).size, spitogatosAreas.length);
});

test("saved areas take precedence over a temporary choice and filters follow the current draft", () => {
  const draft = { ...request, area: "", budget: "" };
  assert.equal(
    spitogatosSearch(draft, "Μαρούσι").href,
    sale + "marousi/emvado_apo-90/dwmatia_apo-2",
  );
  draft.area = "Γλυφάδα";
  draft.transaction = "Ενοικίαση";
  draft.budget = "1500";
  assert.equal(
    spitogatosSearch(draft, "Μαρούσι").href,
    rent + "glyfada/timi_eos-1500/emvado_apo-90/dwmatia_apo-2",
  );
});
