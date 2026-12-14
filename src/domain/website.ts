import {
  recordMunicipalityId,
  recordMunicipalityName,
} from "./municipality.ts";
import type { RecordData } from "./model";
import { importedPublicFields } from "../../supabase/functions/_shared/legacy-listing.js";
import { publicMapArea } from "../../supabase/functions/_shared/map-area.js";

// Displace on selection only. Never save the click, and never move the
// public centre on subsequent edits, changes of radius or republications.
export function selectMapArea(lat: number, lng: number) {
  const [a, b] = crypto.getRandomValues(new Uint32Array(2));
  const bearing = (a / 2 ** 32) * 2 * Math.PI;
  const degrees = (60 + (b / 2 ** 32) * 60) / 111195;
  return {
    site_map_lat: (lat + degrees * Math.cos(bearing)).toFixed(4),
    site_map_lng: (
      lng +
      (degrees * Math.sin(bearing)) / Math.cos((lat * Math.PI) / 180)
    ).toFixed(4),
  };
}

export function draftMapArea(draft: RecordData) {
  if (
    !["area", "auto"].includes(draft.site_map_mode) ||
    !draft.site_map_lat?.trim() ||
    !draft.site_map_lng?.trim()
  )
    return null;
  return publicMapArea({
    lat: Number(draft.site_map_lat),
    lng: Number(draft.site_map_lng),
    radius: Number(draft.site_map_radius),
  });
}

// A draft only queues a lookup when an input changes or the user requests it.
// Merely opening a saved record must never generate a new displaced centre.
export function automaticMap(draft: RecordData) {
  return {
    site_map_mode: "auto",
    site_map_lat: "",
    site_map_lng: "",
    site_map_lookup:
      draft.address?.trim() && draft.municipalityId ? "pending" : "",
  };
}

export function changeLocation(
  draft: RecordData,
  fields: Record<string, string>,
): RecordData {
  const next = { ...draft, ...fields };
  const moved = next.municipalityId !== draft.municipalityId;
  if (!moved && next.address?.trim() === draft.address?.trim()) return next;
  if (next.site_map_mode === "auto") return { ...next, ...automaticMap(next) };
  if (moved && draft.municipalityId)
    return { ...next, site_map_lat: "", site_map_lng: "" };
  return next;
}

export function publicDraft(data: RecordData): RecordData {
  let website: any = {};
  try {
    website = JSON.parse(data.website_json || "{}");
  } catch {
    /* editing can repair invalid JSON */
  }
  if (data.import_source === "leaf-site-v1")
    Object.assign(website, importedPublicFields(website));
  const facts = website.additionalFacts || [];
  const area = publicMapArea(website.mapArea);
  const legacyMap =
    data.import_source !== "leaf-site-v1" &&
    website.mapArea === undefined &&
    Boolean(website.mapUrl);
  const automatic =
    website.mapAuto === true ||
    (!area &&
      !legacyMap &&
      website.mapArea === undefined &&
      !data.address?.trim());
  const fact = (key: string, lang: string) =>
    facts.find((item: any) => item.key === key)?.value?.[lang] || "";
  return {
    ...data,
    municipalityId: recordMunicipalityId(data),
    site_map_mode: automatic
      ? "auto"
      : area
        ? "area"
        : legacyMap
          ? "legacy"
          : "off",
    site_map_lookup: "",
    site_map_legacy: legacyMap ? "yes" : "",
    site_map_lat: String(area?.lat ?? ""),
    site_map_lng: String(area?.lng ?? ""),
    site_map_radius: String(area?.radius ?? (automatic ? 500 : 300)),
    site_title_el: website.locales?.el?.title || "",
    site_title_en: website.locales?.en?.title || "",
    site_description_el: website.locales?.el?.description || "",
    site_description_en: website.locales?.en?.description || "",
    site_features_el: (website.locales?.el?.features || []).join("\n"),
    site_features_en: (website.locales?.en?.features || []).join("\n"),
    site_location_el: website.locales?.el?.address || "",
    site_location_en: website.locales?.en?.address || "",
    site_path_el: website.locales?.el?.path || "",
    site_path_en: website.locales?.en?.path || "",
    site_bathrooms: String(website.bathrooms ?? ""),
    site_floor_el: fact("floor", "el"),
    site_floor_en: fact("floor", "en"),
    site_heating_el: fact("heating", "el"),
    site_heating_en: fact("heating", "en"),
    site_energy_class: fact("energyClass", "el"),
    site_year: String(website.year || ""),
  };
}
export function savePublicDraft(data: RecordData): RecordData {
  let website: any = {};
  try {
    website = JSON.parse(data.website_json || "{}");
  } catch {
    /* reconstruct */
  }
  const automatic = data.site_map_mode === "auto";
  if (automatic && data.site_map_lookup === "pending")
    throw new Error("Περιμένετε να ολοκληρωθεί η αναζήτηση της διεύθυνσης.");
  if (
    automatic &&
    !draftMapArea(data) &&
    (website.mapArea ||
      (website.mapUrl && data.import_source !== "leaf-site-v1"))
  ) {
    throw new Error(
      "Ελέγξτε την τοποθεσία πριν αφαιρέσετε τον παλιό χάρτη. Επιλέξτε σημείο ή «Χωρίς χάρτη».",
    );
  }
  if (data.import_source === "leaf-site-v1") {
    // Only the stable identity is needed from the old record. The form below
    // rebuilds the public content, including intentionally empty values.
    website = { id: website.id, slug: website.slug, publicFieldsVersion: 2 };
  }
  if (
    automatic ||
    data.site_map_mode === "area" ||
    data.site_map_mode === "off"
  ) {
    const area = draftMapArea(data);
    if (data.site_map_mode === "area" && !area)
      throw new Error(
        "Επιλέξτε σημείο στον χάρτη της ενότητας «Τοποθεσία» ή επιλέξτε «Χωρίς χάρτη».",
      );
    delete website.mapUrl;
    website.mapAuto = automatic;
    website.mapArea = area;
    for (const lang of ["el", "en"]) delete website.locales?.[lang]?.mapNote;
  }
  website.locales ||= {};
  for (const lang of ["el", "en"]) {
    website.locales[lang] = {
      ...website.locales[lang],
      title: data[`site_title_${lang}`],
      cardTitle: data[`site_title_${lang}`],
      description: data[`site_description_${lang}`],
      features: (data[`site_features_${lang}`] || "")
        .split(/\r\n|\r|\n/)
        .map((line: string) => line.trim().replace(/^[✔✓•]\s*/, ""))
        .filter(Boolean),
      address: data[`site_location_${lang}`],
      cardAddress: data[`site_location_${lang}`],
      path: data[`site_path_${lang}`],
    };
  }
  for (const lang of ["el", "en"]) {
    const features = website.locales[lang].features;
    if (
      features.length > 60 ||
      features.some((feature: string) => feature.length > 500)
    ) {
      throw new Error(
        "Χαρακτηριστικά & Παροχές: έως 60 παροχές ανά γλώσσα, με έως 500 χαρακτήρες η καθεμία.",
      );
    }
  }
  website.bathrooms = data.site_bathrooms ? Number(data.site_bathrooms) : null;
  website.year = data.site_year ? Number(data.site_year) : null;
  const edited = ["floor", "heating", "energyClass"];
  website.additionalFacts = (website.additionalFacts || []).filter(
    (item: any) => !edited.includes(item.key),
  );
  for (const [key, prefix, label] of [
    ["floor", "site_floor", "Όροφος"],
    ["heating", "site_heating", "Θέρμανση"],
    ["energyClass", "site_energy_class", "Ενεργειακή κλάση"],
  ]) {
    const el = data[`${prefix}_el`] || data[prefix] || "",
      en = data[`${prefix}_en`] || el;
    if (el || en)
      website.additionalFacts.push({
        key,
        value: { el, en },
        label: { el: label, en: key },
        format: "text",
      });
  }
  const result: RecordData = {
    ...data,
    // Existing database installations require a non-empty area string.
    area: data.area?.trim() || recordMunicipalityName(data),
    website_json: JSON.stringify(website),
  };
  for (const key of Object.keys(result))
    if (key.startsWith("site_")) delete result[key];
  return result;
}
