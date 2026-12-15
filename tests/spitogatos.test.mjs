import test from "node:test";
import assert from "node:assert/strict";
import { spitogatosSearch } from "../src/domain/spitogatos.ts";
import {
  filterRequestAreas,
  formatRequestAreas,
  parseRequestAreas,
  requestAreas,
} from "../src/domain/requestAreas.ts";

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
    ["Γλυφάδα, Κηφισιά", "pollaples_perioxes-2208,2108"],
    ["Βάρη - Βάρκιζα, Κηφισιά", "pollaples_perioxes-2203,2108"],
    ["Βάρη · Βάρκιζα", "pollaples_perioxes-102203,2204"],
    ["Βούλα · Αττική", "pollaples_perioxes-2205,105103"],
    [
      "Κουκάκι - Μακρυγιάννη · Αιξωνή · Αιξωνή",
      "pollaples_perioxes-6011,106283",
    ],
  ]) {
    assert.equal(
      spitogatosSearch({ transaction: "Πώληση", area }).href,
      sale + path,
      area,
    );
  }
});

test("a missing or partly unrecognised area cannot start a misleading search", () => {
  for (const area of [
    undefined,
    "",
    "Αλλού",
    "Βούλα / Αλλού",
    "Γλυφάδα · Άγνωστη",
    "Βούλα?contact=123",
    "https://other.example/",
  ]) {
    const data = Object.freeze({ ...request, area, transaction: "Ενοικίαση" });
    assert.deepEqual(spitogatosSearch(data), { needsArea: true });
  }
});

test("the list puts exact names before neighbourhoods and accepts accents and aliases", () => {
  for (const area of requestAreas) {
    assert.equal(filterRequestAreas(area.name)[0], area);
  }
  assert.equal(filterRequestAreas("γλυφαδα")[0].name, "Γλυφάδα");
  assert.equal(filterRequestAreas("γλυφ")[0].name, "Γλυφάδα");
  assert.equal(filterRequestAreas("Glifada")[0].name, "Γλυφάδα");
  assert.equal(filterRequestAreas("πανόραμα βούλα")[0].name, "Πανόραμα Βούλας");
  assert.deepEqual(filterRequestAreas("Άγνωστη περιοχή"), []);
});

test("every list choice works alone and all choices round-trip together in selection order", () => {
  const locations = [...requestAreas].reverse();
  const ids = locations.map((area) => area.id);
  assert.ok(ids.length >= 101);
  assert.ok(ids.every((id) => Number.isSafeInteger(id) && id > 0));
  assert.equal(new Set(ids).size, ids.length);
  const paths = locations.map(({ name, slug, parentId }) => {
    if (parentId) assert.ok(ids.includes(parentId));
    const url = spitogatosSearch({ transaction: "Πώληση", area: name }).href;
    assert.equal(url, sale + slug);
    return url;
  });
  assert.equal(new Set(paths).size, locations.length);
  const saved = formatRequestAreas(locations);
  assert.deepEqual(parseRequestAreas(saved), locations);
  assert.equal(
    spitogatosSearch({ transaction: "Ενοικίαση", area: saved }).href,
    rent + "pollaples_perioxes-" + ids.join(","),
  );
});

test("filters follow additions and removals in the current request draft", () => {
  const draft = {
    ...request,
    area: "Μαρούσι · Κέντρο Βούλας · Γλυφάδα",
    budget: "",
  };
  assert.equal(
    spitogatosSearch(draft).href,
    sale + "pollaples_perioxes-2111,106427,2208/emvado_apo-90/dwmatia_apo-2",
  );
  draft.area = "Γλυφάδα";
  draft.transaction = "Ενοικίαση";
  draft.budget = "1500";
  assert.equal(
    spitogatosSearch(draft).href,
    rent + "glyfada/timi_eos-1500/emvado_apo-90/dwmatia_apo-2",
  );
});
