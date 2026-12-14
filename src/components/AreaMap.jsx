import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import "./area-map.css";

// Keep the map client-only. The site pre-renders property pages without a DOM.
/**
 * @param {{area: {lat: number, lng: number, radius: number} | null,
 * lang?: string, start?: number[], onChoose?: (lat:number, lng:number) => void}} props
 */
export function AreaMap({ area, lang = "el", start, onChoose }) {
  const host = useRef(null);
  const active = useRef(null);
  const choice = useRef(onChoose);
  const { lat, lng, radius } = area ?? {};
  const [startLat, startLng, startZoom] = start ?? [38.98, 23.7, 6];
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const edit = Boolean(onChoose);
  const el = lang === "el";

  useEffect(() => {
    choice.current = onChoose;
  }, [onChoose]);
  useEffect(() => {
    const container = host.current;
    let disposed = false,
      started = false,
      map,
      resize,
      observer;
    async function initialize() {
      if (started || disposed) return;
      started = true;
      observer?.disconnect();
      try {
        const module = await import("leaflet");
        if (disposed) return;
        const L = module.default ?? module;
        map = L.map(container, {
          scrollWheelZoom: false,
          zoomControl: false,
          zoomSnap: 0.25,
          minZoom: 5,
          maxZoom: 18,
          doubleClickZoom: !edit,
          dragging: edit || !matchMedia("(pointer: coarse)").matches,
        });
        map.attributionControl.setPrefix(false);
        L.control
          .zoom({
            position: "topright",
            zoomInTitle: el ? "Μεγέθυνση" : "Zoom in",
            zoomOutTitle: el ? "Σμίκρυνση" : "Zoom out",
          })
          .addTo(map);
        const circle =
          lat == null
            ? null
            : L.circle([lat, lng], {
                radius,
                color: "#216345",
                weight: 2,
                opacity: 0.86,
                fillColor: "#368555",
                fillOpacity: 0.19,
                interactive: false,
              }).addTo(map);
        function fit() {
          if (circle) {
            // Leaflet cannot measure a circle before the first view is set.
            map.fitBounds(L.latLng(lat, lng).toBounds(2 * radius), {
              padding: [40, 36],
              animate: false,
            });
          } else {
            map.setView([startLat, startLng], startZoom, { animate: false });
          }
        }
        fit();
        active.current = { map, fit };
        const tiles = L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 18,
            // Identify the site to the tile provider without sending a page path.
            referrerPolicy: "strict-origin",
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
          },
        );
        tiles.on("load", () => {
          if (!disposed)
            setFailed(!container.querySelector("img.leaflet-tile-loaded"));
        });
        tiles.addTo(map);
        if (edit) {
          map.on("click", ({ latlng }) =>
            choice.current?.(latlng.lat, latlng.wrap().lng),
          );
          map.on("keydown", ({ originalEvent }) => {
            if (
              originalEvent.key === "Enter" &&
              originalEvent.target === container
            ) {
              originalEvent.preventDefault();
              const center = map.getCenter().wrap();
              choice.current?.(center.lat, center.lng);
            }
          });
        }
        resize = new ResizeObserver(() => {
          if (disposed) return;
          map.invalidateSize();
          if (circle) fit();
        });
        resize.observe(container);
      } catch {
        if (!disposed) setFailed(true);
      }
    }
    if (edit || !window.IntersectionObserver) initialize();
    else {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) initialize();
        },
        { rootMargin: "200px" },
      );
      observer.observe(container);
    }
    return () => {
      disposed = true;
      observer?.disconnect();
      resize?.disconnect();
      map?.remove();
      active.current = null;
    };
  }, [lat, lng, radius, startLat, startLng, startZoom, el, edit, attempt]);

  return (
    <div className={edit ? "leaf-area-map is-editable" : "leaf-area-map"}>
      <div
        ref={host}
        className="leaf-area-surface"
        role="region"
        aria-label={
          edit
            ? "Επιλογή σημείου. Μετακίνηση με τα βέλη και επιλογή κέντρου με Enter."
            : el
              ? "Χάρτης ενδεικτικής περιοχής"
              : "Approximate location map"
        }
      />
      {area && !failed && (
        <button
          type="button"
          className="leaf-area-reset"
          onClick={() => active.current?.fit()}
        >
          {el ? "Προβολή κύκλου" : "Show area"}
        </button>
      )}
      {failed && (
        <div className="leaf-area-error" role="status">
          {el ? "Ο χάρτης δεν φορτώθηκε." : "Map unavailable."}
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            {el ? "Δοκιμή ξανά" : "Retry"}
          </button>
        </div>
      )}
    </div>
  );
}
