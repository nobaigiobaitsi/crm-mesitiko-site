import { useEffect, useRef, useState } from "react";
import type { RecordData } from "../domain/model";
import { automaticMap, draftMapArea, selectMapArea } from "../domain/website";
import { locateAddress, streetIndex } from "../domain/locate";
import { radii } from "../../supabase/functions/_shared/map-area.js";
import { AreaMap } from "./AreaMap";

// Initial editor view only. A municipality is never a selected point.
const views: Record<string, number[]> = {
  athens: [37.98, 23.73, 12],
  marousi: [38.046, 23.805, 13],
  chalandri: [38.022, 23.802, 13],
  kifisia: [38.08, 23.813, 12],
  "vari-voula-vouliagmeni": [37.827, 23.789, 12],
  piraeus: [37.947, 23.652, 12],
  peristeri: [38.014, 23.69, 13],
  glyfada: [37.87, 23.76, 12],
  acharnes: [38.086, 23.737, 12],
  kalamata: [37.035, 22.114, 13],
  "north-corfu": [39.76, 19.79, 11],
  thessaloniki: [40.63, 22.95, 12],
};

const hints: Record<string, string> = {
  pending: "Αναζήτηση στον επιλεγμένο δήμο…",
  number:
    "Βρέθηκε η διεύθυνση. Ελέγξτε τον κύκλο και διορθώστε τον με ένα κλικ αν χρειάζεται.",
  near: "Εκτίμηση από κοντινούς αριθμούς της οδού. Ελέγξτε τον κύκλο πριν αποθηκεύσετε.",
  street:
    "Βρέθηκε μόνο η οδός. Ελέγξτε ότι το ακίνητο βρίσκεται μέσα στον κύκλο.",
  missing:
    "Δεν βρέθηκε η οδός στον δήμο. Ελέγξτε τη διεύθυνση ή επιλέξτε σημείο στον χάρτη.",
  uncertain:
    "Η οδός βρέθηκε, αλλά το σημείο δεν είναι σαφές. Συμπληρώστε τον αριθμό ή επιλέξτε σημείο στον χάρτη.",
  failed:
    "Η αναζήτηση δεν είναι διαθέσιμη. Δοκιμάστε ξανά ή επιλέξτε σημείο στον χάρτη.",
};

export function MapEditor({
  draft,
  change,
}: {
  draft: RecordData;
  change: (
    fields: Record<string, string>,
    lookup?: { address: string; municipalityId: string },
  ) => void;
}) {
  const [coords, setCoords] = useState("");
  const coordInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const area = draftMapArea(draft);
  const {
    address,
    municipalityId,
    site_map_lookup: status,
    site_map_radius: radius,
  } = draft;
  const automatic = draft.site_map_mode === "auto";
  const [focus, setFocus] = useState<number[]>();
  const canLookUp = Boolean(municipalityId && address?.trim());
  const showMap =
    draft.site_map_mode === "area" ||
    (automatic && (area || (status && status !== "pending")));

  useEffect(() => {
    if (!automatic || status !== "pending" || !canLookUp) return;
    const request = new AbortController();
    const key = { address, municipalityId };
    const timer = window.setTimeout(async () => {
      try {
        const index = await streetIndex(municipalityId, request.signal);
        if (request.signal.aborted) return;
        const match = locateAddress(index, address, Number(radius));
        if ("view" in match) {
          setFocus(match.view);
          change({ site_map_lookup: match.kind }, key);
        } else {
          setFocus(index.view);
          change(
            {
              ...selectMapArea(match.lat, match.lng),
              site_map_lookup: match.kind,
            },
            key,
          );
        }
      } catch {
        if (!request.signal.aborted) change({ site_map_lookup: "failed" }, key);
      }
    }, 500);
    const timeout = window.setTimeout(() => {
      request.abort();
      change({ site_map_lookup: "failed" }, key);
    }, 8500);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [address, municipalityId, status, automatic, canLookUp, radius, change]);

  function mode(value: string) {
    setCoords("");
    setError("");
    coordInput.current?.setCustomValidity("");
    change(
      value === "auto"
        ? automaticMap(draft)
        : {
            site_map_mode: value,
            site_map_lookup: "",
            ...(value === "area" ? {} : { site_map_lat: "", site_map_lng: "" }),
          },
    );
  }

  function choose(lat: number, lng: number) {
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 34 ||
      lat > 42.5 ||
      lng < 18 ||
      lng > 30
    ) {
      setError(
        "Επιλέξτε σημείο στην Ελλάδα. Για συντεταγμένες βάλτε πρώτα το πλάτος και μετά το μήκος.",
      );
      return;
    }
    change({
      ...selectMapArea(lat, lng),
      site_map_mode: "area",
      site_map_lookup: "",
    });
    coordInput.current?.setCustomValidity("");
    setCoords("");
    setError("");
  }
  function useCoordinates() {
    const parts = coords
      .trim()
      .match(/^(\d+(?:\.\d+)?)\s*[,; ]\s*(\d+(?:\.\d+)?)$/);
    if (!parts) {
      setError(
        "Δώστε δύο αριθμούς με τελεία, χωρισμένους με κόμμα, π.χ. 38.03729, 23.80210.",
      );
      return;
    }
    choose(Number(parts[1]), Number(parts[2]));
  }
  return (
    <>
      <label>
        Χάρτης στην αγγελία
        <select
          value={draft.site_map_mode}
          onChange={(e) => mode(e.target.value)}
        >
          <option value="auto">Αυτόματα από τη διεύθυνση</option>
          <option value="area">Χειροκίνητη επιλογή κύκλου</option>
          <option value="off">Χωρίς χάρτη</option>
          {draft.site_map_legacy && (
            <option value="legacy">Διατήρηση υπάρχοντος χάρτη</option>
          )}
        </select>
      </label>
      {automatic && (
        <div className="wide map-auto-hint">
          <span role="status">
            {hints[status] ||
              (area
                ? "Ο κύκλος έχει αποθηκευτεί. Μπορείτε να τον αλλάξετε στον χάρτη."
                : canLookUp
                  ? "Δεν έχει οριστεί κύκλος."
                  : "Συμπληρώστε δήμο, οδό και αριθμό για αυτόματη επιλογή κύκλου.")}
          </span>
          {canLookUp && !area && status !== "pending" && (
            <button
              type="button"
              className="text-btn"
              onClick={() => mode("auto")}
            >
              {status ? "Νέα αναζήτηση" : "Εντοπισμός"}
            </button>
          )}
          <small>
            Τοπικό ευρετήριο οδών · ©{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
            >
              OpenStreetMap
            </a>{" "}
            contributors
          </small>
        </div>
      )}
      {showMap && (
        <div className="wide map-editor">
          <div className="map-editor-options">
            <label>
              Ακτίνα κύκλου
              <select
                value={draft.site_map_radius}
                onChange={(e) => change({ site_map_radius: e.target.value })}
              >
                {radii.map((r) => (
                  <option key={r} value={r}>
                    {r.toLocaleString("el-GR")} μ.
                  </option>
                ))}
              </select>
            </label>
            <div className="map-coordinates">
              <label>
                Συντεταγμένες από Google Maps (προαιρετικά)
                <input
                  ref={coordInput}
                  type="text"
                  placeholder="π.χ. 38.03729, 23.80210"
                  autoComplete="off"
                  value={coords}
                  onChange={(e) => {
                    setCoords(e.target.value);
                    setError("");
                    e.target.setCustomValidity(
                      e.target.value.trim()
                        ? "Πατήστε «Εφαρμογή» ή αδειάστε το πεδίο."
                        : "",
                    );
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      useCoordinates();
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className="secondary"
                disabled={!coords.trim()}
                onClick={useCoordinates}
              >
                Εφαρμογή
              </button>
            </div>
          </div>
          <p>
            Πατήστε στον χάρτη ή επικολλήστε συντεταγμένες και πατήστε
            «Εφαρμογή». Το κέντρο μετατοπίζεται αυτόματα. Αποθηκεύεται μόνο ο
            κύκλος που βλέπετε.
          </p>
          {error && <p role="alert">{error}</p>}
          <AreaMap
            area={area}
            start={focus ?? views[draft.municipalityId]}
            onChoose={choose}
          />
          <div className="map-editor-status">
            <span role="status">
              {area
                ? "Προεπισκόπηση δημόσιου κύκλου"
                : "Δεν έχετε επιλέξει σημείο."}
            </span>
            {area && (
              <button
                className="text-btn"
                type="button"
                onClick={() => {
                  change({
                    site_map_mode: "area",
                    site_map_lookup: "",
                    site_map_lat: "",
                    site_map_lng: "",
                  });
                  coordInput.current?.setCustomValidity("");
                  setCoords("");
                  setError("");
                }}
              >
                Καθαρισμός επιλογής
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function MapPreview({ details }: { details: RecordData }) {
  const area = draftMapArea(details);
  if (!area) return null;
  return (
    <section className="linked-section">
      <h3>
        Ενδεικτική περιοχή στο site · {area.radius.toLocaleString("el-GR")} μ.
      </h3>
      <AreaMap area={area} />
    </section>
  );
}
