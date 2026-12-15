import { ArrowUpRight, Search } from "lucide-react";
import { useId, useState } from "react";
import type { RecordData } from "../domain/model";
import { spitogatosAreas, spitogatosSearch } from "../domain/spitogatos";

export function SpitogatosSearch({
  data,
  editing = false,
}: {
  data: RecordData;
  editing?: boolean;
}) {
  const [selectedArea, setSelectedArea] = useState("");
  const hint = useId();
  const { transaction, area, budget, minsqm, minbeds } = data;
  const search = spitogatosSearch(
    { transaction, area, budget, minsqm, minbeds },
    selectedArea,
  );
  const unfiltered = search.needsArea && !selectedArea;
  const label = (
    <>
      <Search size={16} aria-hidden="true" />
      Αναζήτηση στον Spitogatos
      <ArrowUpRight size={16} aria-hidden="true" />
    </>
  );

  return (
    <div className="spitogatos-search">
      {search.needsArea && !editing && (
        <select
          aria-label="Περιοχή μόνο για την αναζήτηση στον Spitogatos"
          value={selectedArea}
          onChange={(event) => setSelectedArea(event.target.value)}
        >
          <option value="">Περιοχή μόνο για αναζήτηση</option>
          {spitogatosAreas.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      )}
      {search.href ? (
        <a
          className="primary"
          href={search.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-describedby={unfiltered ? hint : undefined}
          title="Αναζήτηση κατοικιών σε νέα καρτέλα"
        >
          {label}
        </a>
      ) : (
        <button type="button" className="primary" disabled>
          {label}
        </button>
      )}
      {unfiltered && (
        <small id={hint}>
          {editing
            ? "Επιλέξτε μια προτεινόμενη περιοχή για να εφαρμοστούν τα φίλτρα. Διαφορετικά ανοίγει η φόρμα του Spitogatos."
            : "Επιλέξτε περιοχή για να εφαρμοστούν τα φίλτρα. Διαφορετικά ανοίγει η φόρμα του Spitogatos."}
        </small>
      )}
      {search.error && <small>{search.error}</small>}
    </div>
  );
}
