import { foldPlace } from "../../supabase/functions/_shared/municipalities.js";

// Residential search locations. These are Spitogatos IDs, separate from the
// CRM's municipality IDs. The parent lets a town include its neighbourhoods.
type Place = [name: string, slug: string, id: number, parentId?: number];
const places: Place[] = [
  ["Βούλα", "voula", 2205, 102],
  ["Γλυφάδα", "glyfada", 2208, 102],
  ["Βουλιαγμένη", "vouliagmeni", 2206, 102],
  ["Βάρη", "vari-vari-varkiza", 102203, 2203],
  ["Βάρκιζα", "varkiza-vari-varkiza", 2204, 2203],
  ["Βάρη - Βάρκιζα", "vari-varkiza", 2203, 102],
  ["Ελληνικό", "elliniko", 2210, 102],
  ["Άλιμος", "alimos", 2201, 102],
  ["Παλαιό Φάληρο", "palaio-faliro", 2217, 102],
  ["Αργυρούπολη", "argyroupoli", 2202, 102],
  ["Άγιος Δημήτριος", "agios-dimitrios-athina-notia-proastia", 2200, 102],
  ["Βύρωνας", "vironas", 2207, 102],
  ["Δάφνη", "dafni", 2209, 102],
  ["Ζωγράφου", "zografou", 2211, 102],
  ["Ηλιούπολη", "ilioupoli", 2212, 102],
  ["Καισαριανή", "kaisariani", 2214, 102],
  ["Καλλιθέα", "kallithea-athina-notia-proastia", 2215, 102],
  ["Νέα Σμύρνη", "nea-smyrni", 2216, 102],
  ["Υμηττός", "imittos", 2218, 102],
  ["Κέντρο Βούλας", "center-voula", 106427, 2205],
  ["Πανόραμα Βούλας", "panorama-voula", 107216, 2205],
  ["Πηγαδάκια", "pigadakia-voula", 202306, 2205],
  ["Δικηγορικά", "dikigorika-voula", 202305, 2205],
  ["Ευρυάλη", "evryali-voula", 106415, 2205],
  ["Καλυμνιώτικα", "kalymniotika-voula", 202307, 2205],
  ["Άνω Γλυφάδα", "ano-glyfada-glyfada", 106436, 2208],
  ["Κάτω Γλυφάδα", "glyfada-center-glyfada", 102208, 2208],
  ["Αιξωνή", "aixoni-glyfada", 106283, 2208],
  ["Γκολφ Γλυφάδας", "golf-glyfada", 106293, 2208],
  ["Αίγλη Γλυφάδας", "aigli-glyfada", 106312, 2208],
  ["Τερψιθέα Γλυφάδας", "terpsithea-glyfada", 117611, 2208],
  ["Καβούρι", "kavouri-vouliagmeni", 2213, 2206],
  ["Λαιμός Βουλιαγμένης", "laimos-vouliagmeni", 107212, 2206],
  ["Κέντρο Βουλιαγμένης", "center-vouliagmeni", 102206, 2206],
  ["Κάτω Ελληνικό", "kato-elliniko-elliniko", 106268, 2210],
  ["Άνω Ελληνικό", "ano-elliniko-elliniko", 106377, 2210],
  ["Σούρμενα", "sourmena-elliniko", 202323, 2210],
  ["Λαγονήσι", "lagonisi-kalivia-thorikou", 2722, 2716],
  ["Καλύβια Θορικού", "kalivia-thorikou", 2716, 107],
  ["Σαρωνίδα", "saronida", 2739, 107],
  ["Ανάβυσσος", "anavissos", 2703, 107],
  ["Παλαιά Φώκαια", "palaia-fokaia", 2735, 107],
  ["Σούνιο", "sounio", 2742, 107],
  ["Λεγρενά", "legrena", 118174, 107],
  ["Λαύριο", "lavrio", 2723, 107],
  ["Κερατέα", "keratea", 2719, 107],
  ["Μαρκόπουλο", "markopoulo", 2406, 104],
  ["Κορωπί", "koropi", 2404, 104],
  ["Ραφήνα", "rafina", 2411, 104],
  ["Παλλήνη", "pallini-athina-anatolika-proastia", 2409, 104],
  ["Παιανία", "paiania", 2408, 104],
  ["Γέρακας", "gerakas", 2402, 104],
  ["Νέα Μάκρη", "nea-makri", 2407, 104],
  ["Μαραθώνας", "marathonas", 2405, 104],
  ["Αττική", "attiki-nomos", 105103],
  ["Αθήνα - Νότια Προάστια", "athina-notia-proastia", 102, 105103],
  ["Αθήνα - Βόρεια Προάστια", "athina-voreia-proastia", 101, 105103],
  ["Αθήνα - Δυτικά Προάστια", "athina-dytika-proastia", 103, 105103],
  ["Αθήνα - Ανατολικά Προάστια", "athina-anatolika-proastia", 104, 105103],
  ["Αθήνα - Κέντρο", "athina-kentro", 100, 105103],
  ["Πειραιάς", "peiraias", 105, 105103],
  ["Νέο Φάληρο", "neo-faliro", 2506, 105],
  ["Προάστια Πειραιά", "proastia-peiraia", 106, 105103],
  ["Υπόλοιπο Αττικής", "ypoloipo-attikis", 107, 105103],
  ["Παγκράτι", "pagkrati", 6013, 100],
  ["Ιλίσια", "ilisia", 2015, 100],
  ["Κυψέλη", "kipseli", 2022, 100],
  ["Νέος Κόσμος", "neos-kosmos", 2033, 100],
  ["Πατήσια", "patisia", 2036, 100],
  ["Πετράλωνα", "petralona", 2038, 100],
  ["Ιστορικό Κέντρο", "historic-center", 6008, 100],
  ["Κολωνάκι - Λυκαβηττός", "kolonaki-lykavittos", 6009, 100],
  ["Κουκάκι - Μακρυγιάννη", "koukaki-makrygianni", 6011, 100],
  ["Αμπελόκηποι - Πεντάγωνο", "ampelokipoi-pentagon", 6002, 100],
  ["Μαρούσι", "marousi", 2111, 101],
  ["Κηφισιά", "kifissia", 2108, 101],
  ["Εκάλη", "ekali-athina-voreia-proastia", 2106, 101],
  ["Βριλήσσια", "vrilissia", 2103, 101],
  ["Χαλάνδρι", "chalandri", 2122, 101],
  ["Αγία Παρασκευή", "agia-paraskevi-athina-voreia-proastia", 2101, 101],
  ["Νέα Ερυθραία", "nea-erithraia", 2113, 101],
  ["Φιλοθέη", "filothei-athina-voreia-proastia", 2121, 101],
  ["Νέο Ψυχικό", "neo-psychiko", 2115, 101],
  ["Παλαιό Ψυχικό", "paleo-psichiko", 2124, 101],
  ["Χολαργός", "cholargos", 2123, 101],
  ["Παπάγου", "papagou", 2116, 101],
  ["Μελίσσια", "melissia", 2112, 101],
  ["Πεύκη", "pefki", 2118, 101],
  ["Πεντέλη", "penteli", 2117, 101],
  ["Περιστέρι", "peristeri", 2314, 103],
  ["Γαλάτσι", "galatsi", 2305, 103],
  ["Αιγάλεω", "aigaleo", 2302, 103],
  ["Χαϊδάρι", "chaidari", 2316, 103],
  ["Νέα Ιωνία", "nea-ionia", 2311, 103],
  ["Θεσσαλονίκη - Δήμος", "thessaloniki-kentro", 108],
  ["Καλαμαριά", "kalamaria", 2907],
  ["Πάτρα", "patra", 3301],
  ["Βόλος", "volos", 3790],
  ["Ηράκλειο Κρήτης", "heraclion-cretes", 3489],
  ["Πάρος", "paros", 3685],
  ["Μύκονος", "mykonos", 3681],
];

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

export type RequestArea = {
  name: string;
  slug: string;
  id: number;
  parentId?: number;
  searchText: string;
};

const byName = new Map<string, RequestArea>();
export const requestAreas = places
  .map(([name, slug, id, parentId]) => {
    const names = [name, slug, ...(aliases[name] ?? [])];
    if (name.endsWith(" Προάστια")) names.push(name.replace("Αθήνα - ", ""));
    const place = {
      name,
      slug,
      id,
      parentId,
      searchText: foldPlace(names.join(" ")),
    };
    for (const variant of names) byName.set(foldPlace(variant), place);
    return place;
  })
  .sort((a, b) => a.name.localeCompare(b.name, "el"));

const byId = new Map(requestAreas.map((area) => [area.id, area]));

export function filterRequestAreas(query: string) {
  const key = foldPlace(query);
  if (!key) return requestAreas;
  const words = key.split(" ");
  const exact = byName.get(key);
  const rank = (area: RequestArea) =>
    area === exact ? 0 : area.searchText.startsWith(key) ? 1 : 2;
  return requestAreas
    .filter((area) => words.every((word) => area.searchText.includes(word)))
    .sort((a, b) => rank(a) - rank(b));
}

export function findRequestArea(value: string) {
  const key = foldPlace(value);
  return (
    byName.get(key) ?? byName.get(key.replace(/ (αττικησ?|αθηνασ|attica)$/, ""))
  );
}

// Keep the existing string field readable. Unlike legacy separators, the
// middle dot never occurs inside compound labels such as "Βάρη - Βάρκιζα".
export function formatRequestAreas(areas: readonly RequestArea[]) {
  return areas.map((area) => area.name).join(" · ");
}

export function parseRequestAreas(value = ""): RequestArea[] | null {
  if (!value.trim()) return [];
  const selected = new Set<RequestArea>();
  if (value.includes("·")) {
    for (const name of value.split("·")) {
      const area = byName.get(foldPlace(name));
      if (!area) return null;
      selected.add(area);
    }
    return [...selected];
  }

  // Resolve old free text as a whole before splitting less specific names.
  // Never apply just part of an unrecognised request to the search.
  const single = findRequestArea(
    value.replace(/,\s*(Αθήνα|Αθηνα|Athens)\s*$/iu, ""),
  );
  if (single) return [single];
  for (const part of value.split(/[,;/|&+]|\s+(?:και|ή|and|or)\s+/iu)) {
    const exact = findRequestArea(part);
    if (exact) {
      selected.add(exact);
      continue;
    }
    for (const name of part.split(/[–—-]/)) {
      const area = findRequestArea(name);
      if (!area) return null;
      selected.add(area);
    }
  }
  return [...selected];
}

export function includesRequestArea(selected: Set<number>, area: RequestArea) {
  let current: RequestArea | undefined = area;
  while (current) {
    if (selected.has(current.id)) return true;
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return false;
}
