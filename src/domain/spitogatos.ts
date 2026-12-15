import { parseRequestAreas } from "./requestAreas.ts";

type SearchCriteria = {
  transaction?: string;
  area?: string;
  budget?: string;
  minsqm?: string;
  minbeds?: string;
};

function amount(input?: string) {
  const value = input?.trim();
  if (!value) return null;
  if (!/^\d{1,15}(?:\.\d{1,2})?$/.test(value)) return NaN;
  return Number(value);
}

export function spitogatosSearch({
  transaction,
  area,
  budget,
  minsqm,
  minbeds,
}: SearchCriteria) {
  const rent = transaction === "Ενοικίαση";
  if (!rent && transaction !== "Πώληση")
    return { error: "Ελέγξτε τη συναλλαγή της ζήτησης." };

  const price = amount(budget),
    size = amount(minsqm),
    beds = amount(minbeds);
  if ([price, size, beds].some(Number.isNaN))
    return { error: "Ελέγξτε τα αριθμητικά κριτήρια της ζήτησης." };
  if (price !== null && price < 1)
    return {
      error:
        "Για αναζήτηση επιλέξτε όριο τουλάχιστον 1 € ή αφήστε το budget κενό.",
    };
  if (beds !== null && beds > 10)
    return {
      error:
        "Το όριο υπνοδωματίων πρέπει να είναι έως 10 για αυτή την αναζήτηση.",
    };

  const base = "https://www.spitogatos.gr/";
  const areas = parseRequestAreas(area);
  if (!areas?.length) return { needsArea: true };
  const location =
    areas.length === 1
      ? areas[0].slug
      : "pollaples_perioxes-" + areas.map((area) => area.id).join(",");

  const parts = [
    rent ? "enoikiaseis-katoikies" : "pwliseis-katoikies",
    location,
  ];
  // The portal uses integer filters. Round towards the requested bounds.
  if (price !== null) parts.push("timi_eos-" + Math.floor(price));
  if (size) parts.push("emvado_apo-" + Math.ceil(size));
  if (beds) parts.push("dwmatia_apo-" + Math.ceil(beds));
  return { href: base + parts.join("/"), needsArea: false };
}
