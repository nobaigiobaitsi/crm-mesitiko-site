import { ArrowUpRight, Search } from "lucide-react";
import type { RecordData } from "../domain/model";
import { spitogatosSearch } from "../domain/spitogatos";

export function SpitogatosSearch({
  data,
  editing = false,
}: {
  data: RecordData;
  editing?: boolean;
}) {
  const { transaction, area, budget, minsqm, minbeds } = data;
  const search = spitogatosSearch({
    transaction,
    area,
    budget,
    minsqm,
    minbeds,
  });
  const label = (
    <>
      <Search size={16} aria-hidden="true" />
      Αναζήτηση στον Spitogatos
      <ArrowUpRight size={16} aria-hidden="true" />
    </>
  );

  return (
    <div className="spitogatos-search">
      {search.href ? (
        <a
          className="primary"
          href={search.href}
          target="_blank"
          rel="noopener noreferrer"
          title="Αναζήτηση κατοικιών σε νέα καρτέλα"
        >
          {label}
        </a>
      ) : (
        <button type="button" className="primary" disabled>
          {label}
        </button>
      )}
      {search.needsArea && (
        <small>
          {editing
            ? "Επιλέξτε τουλάχιστον μία περιοχή από τη λίστα."
            : "Επιλέξτε περιοχές στην επεξεργασία της ζήτησης για να ενεργοποιηθεί η αναζήτηση."}
        </small>
      )}
      {search.error && <small>{search.error}</small>}
    </div>
  );
}
