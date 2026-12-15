export const socialStudioUrl =
  "https://leaf-social-studio.sangelopoulos-dev-leafproperties.workers.dev/";
const site = "https://leafproperties.gr";
export const listingLinksUrl = site + "/listing-links.json";

// Use the published snapshot even if someone is editing the next version in CRM.
export function socialStudioPostUrl(links: unknown, propertyId: string): string | null {
  if (!links || typeof links !== "object" || Array.isArray(links) ||
      !Object.hasOwn(links, propertyId)) return null;
  const path = (links as Record<string, unknown>)[propertyId];
  if (typeof path !== "string" ||
      !/^\/(?:akinita\/|en\/(?:properties\/)?)?[\p{L}\p{N}_-]{1,256}\/$/u.test(path))
    return null;
  const url = new URL(socialStudioUrl);
  url.searchParams.set("listing", new URL(path, site).href);
  return url.href;
}
