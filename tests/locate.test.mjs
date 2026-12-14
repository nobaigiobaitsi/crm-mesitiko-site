import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { locateAddress } from "../src/domain/locate.ts";
import {
  publicDraft,
  savePublicDraft,
  changeLocation,
  automaticMap,
  selectMapArea,
  draftMapArea,
} from "../src/domain/website.ts";
import { municipalities } from "../supabase/functions/_shared/municipalities.js";
import { publicPayload } from "../supabase/functions/_shared/publication.js";

const index = (id) =>
  JSON.parse(
    readFileSync(
      new URL("../public/leaf-streets/" + id + ".json", import.meta.url),
      "utf8",
    ),
  );
const marousi = index("marousi");
const match = (text, radius = 500) => locateAddress(marousi, text, radius);

test("A local file exists for each CRM municipality and all points are valid", () => {
  for (const { id } of municipalities) {
    const data = index(id);
    assert.equal(data.municipality, id);
    assert.match(data.source, /OpenStreetMap/);
    assert.equal(data.view.length, 3);
    const valid = (y, x) =>
      y >= 340000 && y <= 425000 && x >= 180000 && x <= 300000;
    for (const [bounds, numbers] of Object.values(data.streets)) {
      if (bounds) assert.ok(valid(...bounds) && valid(...bounds.slice(2)), id);
      assert.ok(
        numbers.every(([, y, x]) => valid(y, x)),
        id,
      );
    }
  }
});

test("Greek case, accents, ordinal dates, abbreviations, municipality and postal code", () => {
  const known = match("Βασιλίσσης Σοφίας 9");
  assert.equal(known.kind, "number");
  assert.deepEqual(match("  Οδός ΒΑΣΙΛΙΣΣΗΣ ΣΟΦΙΑΣ 9, Μαρούσι 151 24"), known);
  assert.deepEqual(match("Βασ. Σοφίας 9 Μαρούσι"), known);
  assert.equal(match("28ης Οκτωβρίου 10").kind, "number");
  assert.equal(match("Λ. Κηφισίας 151, 15124 Μαρούσι").kind, "number");
  assert.equal(match("Κηφισίας 151, Χαλάνδρι").kind, "missing");
  assert.equal(match("ανύπαρκτη οδός 3").kind, "missing");
});

test("Estimates are distinguished from exact house matches and ambiguous points are rejected", () => {
  assert.equal(match("Κηφισίας 10").kind, "near");
  assert.equal(match("Κηφισίας").kind, "uncertain");
  assert.equal(match("25ης Μαρτίου 15").kind, "street");
  assert.equal(match("25ης Μαρτίου 15", 200).kind, "uncertain");
  const fake = {
    ...marousi,
    streets: {
      "Οδός Δοκιμής": [
        null,
        [
          ["8", 380000, 238000],
          ["8", 380500, 238000],
        ],
      ],
    },
  };
  assert.equal(locateAddress(fake, "Δοκιμής 8", 500).kind, "uncertain");
  assert.equal(
    locateAddress(index("gavdos"), "Δοκιμής 1", 500).kind,
    "missing",
  );
});

test("Changing address or municipality schedules one lookup, manual selection and opt-out persist", () => {
  const start = publicDraft({ title: "Home" });
  assert.equal(start.site_map_mode, "auto");
  let draft = changeLocation(start, { address: "Κηφισίας 151" });
  assert.equal(draft.site_map_lookup, "");
  draft = changeLocation(draft, { municipalityId: "marousi" });
  assert.equal(draft.site_map_lookup, "pending");
  assert.throws(() => savePublicDraft(draft), /αναζήτηση/);
  Object.assign(
    draft,
    { site_map_mode: "area", site_map_lookup: "" },
    selectMapArea(38.03, 23.8),
  );
  const manual = publicDraft(savePublicDraft(draft));
  assert.deepEqual(
    draftMapArea(changeLocation(manual, { address: "Άλλη οδός 5" })),
    draftMapArea(draft),
  );
  assert.equal(
    draftMapArea(changeLocation(manual, { municipalityId: "athens" })),
    null,
  );
  const disabled = publicDraft(
    savePublicDraft({ ...manual, site_map_mode: "off" }),
  );
  assert.equal(
    changeLocation(disabled, { address: "Κηφισίας 20" }).site_map_mode,
    "off",
  );
  assert.equal(automaticMap(disabled).site_map_lookup, "pending");
});

test("Reopening retains the displaced point, private address and lookup metadata never reach the listing", () => {
  for (const import_source of ["", "leaf-site-v1"]) {
    const base = publicDraft({
      title: "Home",
      code: "LF-TEST",
      municipalityId: "marousi",
      status: "Διαθέσιμο",
      publication: "Εγκεκριμένο",
      type: "Διαμέρισμα",
      import_source,
    });
    const draft = changeLocation(base, { address: "Κηφισίας 151" });
    const result = match(draft.address);
    Object.assign(draft, selectMapArea(result.lat, result.lng), {
      site_map_lookup: result.kind,
      site_path_el: "/sample/",
      site_path_en: "/en/sample/",
      site_title_el: "Σπίτι",
      site_title_en: "House",
      site_description_el: "Οικία",
      site_description_en: "Home",
    });
    const saved = savePublicDraft(draft),
      restored = publicDraft(saved);
    assert.equal(restored.site_map_mode, "auto");
    assert.equal(restored.site_map_lookup, "");
    assert.equal(restored.address, draft.address);
    assert.deepEqual(draftMapArea(restored), draftMapArea(draft));
    const output = publicPayload(saved, [{ src: "crm://sample.jpg" }]);
    assert.deepEqual(output.mapArea, draftMapArea(draft));
    assert.doesNotMatch(JSON.stringify(output), /Κηφισίας|mapAuto|site_map_/);
    assert.ok(
      output.mapArea.lat !== result.lat || output.mapArea.lng !== result.lng,
    );
    const different = changeLocation(restored, { address: "Άλλη οδός 9" });
    assert.equal(draftMapArea(different), null);
    assert.throws(
      () => savePublicDraft({ ...different, site_map_lookup: "missing" }),
      /παλιό χάρτη/,
    );
  }
});
