import { foldPlace } from "../../supabase/functions/_shared/municipalities.js";

// Public residential search paths. The multi-area search uses Spitogatos
// location IDs, not LEAF municipality IDs. Never put free-form text in a URL.
type Place = [name: string, slug: string, locationId?: number];
const places: Place[] = [
  ["Βούλα", "voula", 2205],
  ["Γλυφάδα", "glyfada", 2208],
  ["Βουλιαγμένη", "vouliagmeni", 2206],
  ["Βάρη", "vari-vari-varkiza", 102203],
  ["Βάρκιζα", "varkiza-vari-varkiza", 2204],
  ["Βάρη - Βάρκιζα", "vari-varkiza", 2203],
  ["Ελληνικό", "elliniko", 2210],
  ["Άλιμος", "alimos", 2201],
  ["Παλαιό Φάληρο", "palaio-faliro", 2217],
  ["Αργυρούπολη", "argyroupoli", 2202],
  ["Άγιος Δημήτριος", "agios-dimitrios-athina-notia-proastia"],
  ["Βύρωνας", "vironas"],
  ["Δάφνη", "dafni"],
  ["Ζωγράφου", "zografou"],
  ["Ηλιούπολη", "ilioupoli"],
  ["Καισαριανή", "kaisariani"],
  ["Καλλιθέα", "kallithea-athina-notia-proastia"],
  ["Νέα Σμύρνη", "nea-smyrni"],
  ["Υμηττός", "imittos"],
  ["Κέντρο Βούλας", "center-voula"],
  ["Πανόραμα Βούλας", "panorama-voula"],
  ["Πηγαδάκια", "pigadakia-voula"],
  ["Δικηγορικά", "dikigorika-voula"],
  ["Ευρυάλη", "evryali-voula"],
  ["Καλυμνιώτικα", "kalymniotika-voula"],
  ["Άνω Γλυφάδα", "ano-glyfada-glyfada"],
  ["Κάτω Γλυφάδα", "glyfada-center-glyfada"],
  ["Αιξωνή", "aixoni-glyfada"],
  ["Γκολφ Γλυφάδας", "golf-glyfada"],
  ["Αίγλη Γλυφάδας", "aigli-glyfada"],
  ["Τερψιθέα Γλυφάδας", "terpsithea-glyfada"],
  ["Καβούρι", "kavouri-vouliagmeni"],
  ["Λαιμός Βουλιαγμένης", "laimos-vouliagmeni"],
  ["Κέντρο Βουλιαγμένης", "center-vouliagmeni"],
  ["Κάτω Ελληνικό", "kato-elliniko-elliniko"],
  ["Άνω Ελληνικό", "ano-elliniko-elliniko"],
  ["Σούρμενα", "sourmena-elliniko"],
  ["Λαγονήσι", "lagonisi-kalivia-thorikou"],
  ["Καλύβια Θορικού", "kalivia-thorikou"],
  ["Σαρωνίδα", "saronida"],
  ["Ανάβυσσος", "anavissos"],
  ["Παλαιά Φώκαια", "palaia-fokaia"],
  ["Σούνιο", "sounio"],
  ["Λεγρενά", "legrena"],
  ["Λαύριο", "lavrio"],
  ["Κερατέα", "keratea"],
  ["Μαρκόπουλο", "markopoulo"],
  ["Κορωπί", "koropi"],
  ["Ραφήνα", "rafina"],
  ["Παλλήνη", "pallini-athina-anatolika-proastia"],
  ["Παιανία", "paiania"],
  ["Γέρακας", "gerakas"],
  ["Νέα Μάκρη", "nea-makri"],
  ["Μαραθώνας", "marathonas"],
  ["Αττική", "attiki-nomos"],
  ["Αθήνα - Νότια Προάστια", "athina-notia-proastia"],
  ["Αθήνα - Βόρεια Προάστια", "athina-voreia-proastia"],
  ["Αθήνα - Δυτικά Προάστια", "athina-dytika-proastia"],
  ["Αθήνα - Ανατολικά Προάστια", "athina-anatolika-proastia"],
  ["Αθήνα - Κέντρο", "athina-kentro"],
  ["Πειραιάς", "peiraias"],
  ["Νέο Φάληρο", "neo-faliro"],
  ["Προάστια Πειραιά", "proastia-peiraia"],
  ["Υπόλοιπο Αττικής", "ypoloipo-attikis"],
  ["Παγκράτι", "pagkrati"],
  ["Ιλίσια", "ilisia"],
  ["Κυψέλη", "kipseli"],
  ["Νέος Κόσμος", "neos-kosmos"],
  ["Πατήσια", "patisia"],
  ["Πετράλωνα", "petralona"],
  ["Ιστορικό Κέντρο", "historic-center"],
  ["Κολωνάκι - Λυκαβηττός", "kolonaki-lykavittos"],
  ["Κουκάκι - Μακρυγιάννη", "koukaki-makrygianni"],
  ["Αμπελόκηποι - Πεντάγωνο", "ampelokipoi-pentagon"],
  ["Μαρούσι", "marousi"],
  ["Κηφισιά", "kifissia"],
  ["Εκάλη", "ekali-athina-voreia-proastia"],
  ["Βριλήσσια", "vrilissia"],
  ["Χαλάνδρι", "chalandri"],
  ["Αγία Παρασκευή", "agia-paraskevi-athina-voreia-proastia"],
  ["Νέα Ερυθραία", "nea-erithraia"],
  ["Φιλοθέη", "filothei-athina-voreia-proastia"],
  ["Νέο Ψυχικό", "neo-psychiko"],
  ["Παλαιό Ψυχικό", "paleo-psichiko"],
  ["Χολαργός", "cholargos"],
  ["Παπάγου", "papagou"],
  ["Μελίσσια", "melissia"],
  ["Πεύκη", "pefki"],
  ["Πεντέλη", "penteli"],
  ["Περιστέρι", "peristeri"],
  ["Γαλάτσι", "galatsi"],
  ["Αιγάλεω", "aigaleo"],
  ["Χαϊδάρι", "chaidari"],
  ["Νέα Ιωνία", "nea-ionia"],
  ["Θεσσαλονίκη - Δήμος", "thessaloniki-kentro"],
  ["Καλαμαριά", "kalamaria"],
  ["Πάτρα", "patra"],
  ["Βόλος", "volos"],
  ["Ηράκλειο Κρήτης", "heraclion-cretes"],
  ["Πάρος", "paros"],
  ["Μύκονος", "mykonos"],
];

export const spitogatosAreas = places
  .map(([name]) => name)
  .sort((a, b) => a.localeCompare(b, "el"));
const byName = new Map<string, Place>();
for (const place of places) {
  const [name, slug] = place;
  byName.set(foldPlace(name), place);
  byName.set(foldPlace(slug), place);
  if (name.endsWith(" Προάστια"))
    byName.set(foldPlace(name.replace("Αθήνα - ", "")), place);
}
const aliases: Record<string, string[]> = {
  Βάρη: ["Vari", "Βάρης"],
  Βάρκιζα: ["Varkiza", "Βάρκιζας"],
  Γλυφάδα: ["Glifada", "Γλυφάδας"],
  Βούλα: ["Βούλας"],
  Βουλιαγμένη: ["Βουλιαγμένης"],
  "Παλαιό Φάληρο": ["Π. Φάληρο", "Παλιό Φάληρο", "Paleo Faliro"],
  "Άγιος Δημήτριος": ["Αγ. Δημήτριος", "Agios Dimitrios"],
  "Νέα Σμύρνη": ["Ν. Σμύρνη"],
  Καλλιθέα: ["Kallithea"],
  "Κέντρο Βούλας": ["Βούλα Κέντρο", "Κέντρο Βούλα"],
  "Πανόραμα Βούλας": ["Βούλα Πανόραμα", "Πανόραμα Βούλα"],
  "Άνω Γλυφάδα": ["Ano Glyfada", "Γλυφάδα Άνω"],
  "Κάτω Γλυφάδα": ["Kato Glyfada", "Γλυφάδα Κέντρο", "Κέντρο Γλυφάδας"],
  "Αθήνα - Κέντρο": ["Κέντρο Αθήνας", "Κέντρο Αθηνών", "Αθήνα", "Athens"],
  "Αθήνα - Νότια Προάστια": [
    "Νότια Προάστια Αθήνας",
    "Νότια Προάστια Αθηνών",
    "Ν. Προάστια",
    "South Athens",
  ],
  Πειραιάς: ["Piraeus"],
  Κηφισιά: ["Kifisia"],
  Λαγονήσι: ["Lagonisi"],
  "Θεσσαλονίκη - Δήμος": ["Θεσσαλονίκη", "Thessaloniki"],
};
for (const [name, variants] of Object.entries(aliases)) {
  const place = byName.get(foldPlace(name))!;
  for (const variant of variants) byName.set(foldPlace(variant), place);
}

function findPlace(value: string) {
  const key = foldPlace(value);
  return (
    byName.get(key) ?? byName.get(key.replace(/ (αττικησ?|αθηνασ|attica)$/, ""))
  );
}

function areaPath(area: string) {
  const single = findPlace(area.replace(/,\s*(Αθήνα|Αθηνα|Athens)\s*$/iu, ""));
  if (single) return single[1];
  // Only combine exact matches. Never silently drop an unknown location.
  const names = area.split(/[,;/|&+–—-]|\s+(?:και|ή|and|or)\s+/iu);
  const unique = new Set<Place>();
  for (const name of names) {
    const place = findPlace(name);
    if (!place) return null;
    unique.add(place);
  }
  const locations = [...unique];
  if (locations.length === 1) return locations[0][1];
  const ids = locations.map((place) => place[2]);
  return ids.includes(undefined) ? null : "pollaples_perioxes-" + ids.join(",");
}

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

export function spitogatosSearch(
  { transaction, area, budget, minsqm, minbeds }: SearchCriteria,
  selectedArea = "",
) {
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
  const detected = areaPath(area ?? "");
  const location = detected || areaPath(selectedArea);
  if (!location)
    return { href: base + (rent ? "rent" : "sale"), needsArea: true };

  const parts = [
    rent ? "enoikiaseis-katoikies" : "pwliseis-katoikies",
    location,
  ];
  // The portal uses integer filters. Round towards the requested bounds.
  if (price !== null) parts.push("timi_eos-" + Math.floor(price));
  if (size) parts.push("emvado_apo-" + Math.ceil(size));
  if (beds) parts.push("dwmatia_apo-" + Math.ceil(beds));
  return { href: base + parts.join("/"), needsArea: !detected };
}
