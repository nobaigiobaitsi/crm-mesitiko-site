import {
  foldPlace,
  legacyMunicipalityId,
  municipalityById,
} from "../../supabase/functions/_shared/municipalities.js";

type Bounds = [number, number, number, number];
type Door = [string, number, number];
export type StreetData = {
  municipality: string;
  view: number[];
  streets: Record<string, [Bounds | null, Door[]]>;
};
type Point = [number, number];
type Match =
  | { kind: "number" | "near" | "street"; lat: number; lng: number }
  | { kind: "missing" | "uncertain"; view: number[] };

// Coordinates in the local index are in ten-thousandths of a degree.
function envelope(points: Point[]) {
  let south = Infinity,
    west = Infinity,
    north = -Infinity,
    east = -Infinity;
  for (const [y, x] of points) {
    south = Math.min(south, y);
    west = Math.min(west, x);
    north = Math.max(north, y);
    east = Math.max(east, x);
  }
  const lat = (south + north) / 20000,
    lng = (west + east) / 20000;
  const span = Math.hypot(
    (north - south) * 11.12,
    (east - west) * 11.12 * Math.cos((lat * Math.PI) / 180),
  );
  return { lat, lng, span };
}

function streetKey(value: string) {
  return foldPlace(value)
    .replace(/^(?:οδοσ|οδ|λεωφοροσ|λεωφ|λεω|λ) /u, "")
    .replace(/^(\d+)(?:ησ|η|ου) /u, "$1 ");
}

// Greek street signs often abbreviate a first name ("Α. Παπαδιαμάντη").
// Resolve a short form only if there is a single matching street name.
function candidateKeys(data: StreetData, query: string) {
  const keys = new Map<string, string[]>();
  const [first, ...rest] = query.split(" ");
  for (const label of Object.keys(data.streets)) {
    const key = streetKey(label.split(",")[0]);
    const words = key.split(" ");
    const abbreviated =
      rest.length &&
      first.length <= 4 &&
      words[0].startsWith(first) &&
      words.slice(1).join(" ") === rest.join(" ");
    const surname =
      !rest.length &&
      first.length >= 5 &&
      words.length === 2 &&
      words[1] === first &&
      words[0].length > 1;
    if (key === query || abbreviated || surname) {
      if (!keys.has(key)) keys.set(key, []);
      keys.get(key)!.push(label);
    }
  }
  const exact = keys.get(query);
  if (exact) {
    if (keys.size === 2 && !exact.some((name) => data.streets[name][0]))
      return [...keys.values()].flat();
    return exact;
  }
  return keys.size === 1 ? [...keys.values()][0] : [];
}

function parts(input: string, id: string) {
  const [first, ...rest] = input.replace(/\b\d{3}\s?\d{2}\b/g, " ").split(",");
  const locality = legacyMunicipalityId(...rest);
  if (locality && locality !== id) return null;
  let text = foldPlace(first);
  const place = municipalityById(id);
  for (const suffix of [foldPlace(place?.el), foldPlace(place?.en)]) {
    if (suffix && text.endsWith(" " + suffix))
      text = text.slice(0, -suffix.length).trim();
  }
  const match = /^(.+?)\s+(\d{1,4})\s*([α-ωa-z]?)$/u.exec(text);
  const name = streetKey(match ? match[1] : text);
  const number = match ? match[2] + match[3] : "";
  return name.length >= 2 ? { name, number } : null;
}

export function locateAddress(
  data: StreetData,
  address: string,
  radius: number,
): Match {
  const query = parts(address, data.municipality);
  const missing: Match = { kind: "missing", view: data.view };
  if (!query) return missing;
  const points: Point[] = [],
    exact: Point[] = [];
  const nearby: { n: number; point: Point }[] = [];
  let hasRoad = false;
  for (const name of candidateKeys(data, query.name)) {
    const [bounds, doors] = data.streets[name];
    if (bounds) {
      hasRoad = true;
      points.push([bounds[0], bounds[1]], [bounds[2], bounds[3]]);
    }
    for (const [label, y, x] of doors) {
      const point: Point = [y, x];
      points.push(point);
      if (!query.number) continue;
      const key = foldPlace(label).replace(/ /g, "");
      if (key === query.number) exact.push(point);
      const n = parseInt(key, 10);
      if (Math.abs(n - parseInt(query.number, 10)) <= 6)
        nearby.push({ n, point });
    }
  }
  if (!points.length) return missing;
  const road = envelope(points);
  const uncertain: Match = {
    kind: "uncertain",
    view: [road.lat, road.lng, road.span > 3000 ? 12 : 14],
  };
  if (exact.length) {
    const { lat, lng, span } = envelope(exact);
    return span <= 120 ? { kind: "number", lat, lng } : uncertain;
  }
  // Only interpolate between two close, bracketing numbers on the same side.
  if (nearby.length) {
    const num = parseInt(query.number, 10);
    const sameSide = nearby
      .filter((p) => (p.n - num) % 2 === 0)
      .sort((a, b) => a.n - b.n);
    const lo = sameSide.filter((p) => p.n < num).at(-1),
      hi = sameSide.find((p) => p.n > num);
    if (
      lo &&
      hi &&
      envelope(
        sameSide
          .filter((p) => p.n === lo.n || p.n === hi.n)
          .map((p) => p.point),
      ).span <= 180
    ) {
      const t = (num - lo.n) / (hi.n - lo.n);
      const at = (d: number) =>
        (lo.point[d] * (1 - t) + hi.point[d] * t) / 10000;
      return { kind: "near", lat: at(0), lng: at(1) };
    }
  }
  // Leave room inside the circle for the automatic privacy offset.
  if (hasRoad && road.span / 2 + 135 <= radius)
    return { kind: "street", lat: road.lat, lng: road.lng };
  return uncertain;
}

let cached: StreetData | undefined;
export async function streetIndex(
  id: string,
  signal: AbortSignal,
): Promise<StreetData> {
  if (!municipalityById(id)) throw new Error("Unknown municipality");
  if (cached?.municipality === id) return cached;
  // Only the municipality ID appears in the request. The address never leaves
  // the editor for geocoding, even if a lookup fails.
  const response = await fetch(
    import.meta.env.BASE_URL + "leaf-streets/" + id + ".json",
    { signal },
  );
  if (!response.ok) throw new Error("Street index unavailable");
  const data = (await response.json()) as StreetData;
  if (data.municipality !== id || !Array.isArray(data.view) || !data.streets)
    throw new Error("Invalid street index");
  cached = data;
  return data;
}
