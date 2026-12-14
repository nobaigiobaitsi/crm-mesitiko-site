import test from "node:test";
import assert from "node:assert/strict";
import {
  publicDraft,
  savePublicDraft,
  selectMapArea,
  draftMapArea,
} from "../src/domain/website.ts";
import { publicPayload } from "../supabase/functions/_shared/publication.js";

const photos = [{ src: "crm://photo.jpg" }];
function listing() {
  const locales = Object.fromEntries(
    ["el", "en"].map((lang) => [
      lang,
      {
        title: "Test",
        description: "Test",
        address: "Area",
        cardAddress: "Area",
        path: lang === "en" ? "/en/test/" : "/test/",
        mapNote: "PRIVATE OLD PIN",
      },
    ]),
  );
  return {
    title: "Home",
    code: "LF-MAP",
    area: "Marousi",
    municipalityId: "marousi",
    type: "Διαμέρισμα",
    status: "Διαθέσιμο",
    publication: "Εγκεκριμένο",
    address: "PRIVATE STREET",
    website_json: JSON.stringify({
      id: "LF-MAP",
      slug: "lf-map",
      locales,
      mapUrl: "https://www.google.com/maps?q=PRIVATE",
    }),
  };
}

test("Local selection displaces once, stays within all radii and never publishes the click or old pin", () => {
  const lat = 38.0372863,
    lng = 23.8020957;
  for (const import_source of ["", "leaf-site-v1"]) {
    const draft = publicDraft({ ...listing(), import_source });
    Object.assign(draft, selectMapArea(lat, lng), { site_map_mode: "area" });
    const original = draftMapArea(draft);
    const metres = Math.hypot(
      (original.lat - lat) * 111195,
      (original.lng - lng) * 111195 * Math.cos((lat * Math.PI) / 180),
    );
    assert.ok(metres > 50 && metres < 130);
    for (const radius of [200, 300, 500, 1000]) {
      draft.site_map_radius = String(radius);
      const saved = savePublicDraft(draft);
      assert.equal(saved.address, "PRIVATE STREET");
      assert.ok(
        !JSON.stringify(saved).includes(String(lat)) &&
          !JSON.stringify(saved).includes(String(lng)),
      );
      const reopened = publicDraft(saved);
      reopened.price = "500000";
      const updated = savePublicDraft(reopened);
      const payload = publicPayload(updated, photos);
      assert.deepEqual(payload.mapArea, { ...original, radius });
      assert.deepEqual(publicPayload(saved, photos).mapArea, payload.mapArea);
      assert.doesNotMatch(JSON.stringify(payload), /PRIVATE/);
      assert.equal(payload.mapUrl, "");
      reopened.site_map_mode = "off";
      const removed = publicPayload(savePublicDraft(reopened), photos);
      assert.ok(!removed.mapArea && !removed.mapUrl);
    }
  }
});

test("An existing map is preserved until intentionally replaced or turned off", () => {
  const draft = publicDraft(listing());
  assert.equal(
    publicPayload(savePublicDraft(draft), photos).mapUrl,
    "https://www.google.com/maps?q=PRIVATE",
  );
  draft.site_map_mode = "off";
  assert.doesNotMatch(
    JSON.stringify(publicPayload(savePublicDraft(draft), photos)),
    /PRIVATE/,
  );
  draft.site_map_mode = "area";
  assert.throws(() => savePublicDraft(draft), /σημείο/);
});

test("The publication boundary rejects invalid areas and strips unexpected private keys", () => {
  const data = listing(),
    site = JSON.parse(data.website_json);
  function publish(mapArea) {
    return publicPayload(
      { ...data, website_json: JSON.stringify({ ...site, mapArea }) },
      photos,
    );
  }
  const valid = { lat: 38.0373, lng: 23.8021, radius: 300 };
  assert.deepEqual(
    publish({ ...valid, address: "PRIVATE", pin: [1, 2] }).mapArea,
    valid,
  );
  assert.equal(publish(null).mapUrl, "");
  for (const invalid of [
    { lat: null },
    { lng: "23.1" },
    { lat: 91 },
    { lng: -181 },
    { radius: 25 },
    { radius: "300" },
  ])
    assert.throws(() => publish({ ...valid, ...invalid }), /χάρτη/);
});
