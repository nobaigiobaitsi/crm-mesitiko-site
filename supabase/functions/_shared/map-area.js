export const radii = [200, 300, 500, 1000];

// Only the already displaced, public centre belongs in a saved listing.
export function publicMapArea(area) {
  const { lat, lng, radius } = area ?? {};
  if (
    !Number.isFinite(lat) ||
    Math.abs(lat) > 85 ||
    !Number.isFinite(lng) ||
    Math.abs(lng) > 180 ||
    !radii.includes(radius)
  )
    return null;
  return { lat: +lat.toFixed(4), lng: +lng.toFixed(4), radius };
}
