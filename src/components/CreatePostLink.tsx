import { useEffect, useState } from "react";
import { ArrowUpRight, Images } from "lucide-react";
import { listingLinksUrl, socialStudioPostUrl } from "../domain/socialStudio";

export function CreatePostLink({ propertyId }: { propertyId: string }) {
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => {
    let request: AbortController | undefined;
    async function refresh() {
      request?.abort();
      request = new AbortController();
      const { signal } = request;
      try {
        const response = await fetch(listingLinksUrl, {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          cache: "no-cache",
          signal,
        });
        const links = response.ok ? await response.json() : null;
        if (!signal.aborted) setHref(socialStudioPostUrl(links, propertyId));
      } catch {
        if (!signal.aborted) setHref(null);
      }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    return () => {
      request?.abort();
      window.removeEventListener("focus", refresh);
      window.clearInterval(interval);
    };
  }, [propertyId]);

  if (!href) return null;
  return (
    <a
      className="secondary"
      style={{ marginLeft: "auto" }}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Άνοιγμα αγγελίας στο Social Studio σε νέα καρτέλα"
    >
      <Images size={16} aria-hidden="true" />
      Δημιουργία Post
      <ArrowUpRight size={15} aria-hidden="true" />
    </a>
  );
}
