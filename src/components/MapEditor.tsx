import { useRef, useState } from "react";
import type { RecordData } from "../domain/model";
import { draftMapArea, selectMapArea } from "../domain/website";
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

export function MapEditor({
  draft,
  change,
}: {
  draft: RecordData;
  change: (fields: Record<string, string>) => void;
}) {
  const [coords, setCoords] = useState("");
  const coordInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const area = draftMapArea(draft);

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
    change(selectMapArea(lat, lng));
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
          onChange={(e) => {
            setCoords("");
            setError("");
            change({ site_map_mode: e.target.value });
          }}
        >
          <option value="off">Χωρίς χάρτη</option>
          <option value="area">Ενδεικτική περιοχή με κύκλο</option>
          {draft.site_map_legacy && (
            <option value="legacy">Διατήρηση υπάρχοντος χάρτη</option>
          )}
        </select>
      </label>
      {draft.site_map_mode === "area" && (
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
            start={views[draft.municipalityId]}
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
                  change({ site_map_lat: "", site_map_lng: "" });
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
