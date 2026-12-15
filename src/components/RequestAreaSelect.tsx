import { useId, useMemo, useState } from "react";
import Select from "react-select";
import { Check } from "lucide-react";
import {
  filterRequestAreas,
  formatRequestAreas,
  parseRequestAreas,
  type RequestArea,
} from "../domain/requestAreas";

export function RequestAreaSelect({
  label,
  value,
  original,
  disabled,
  onChange,
}: {
  label: string;
  value?: string;
  original?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  // react-select retains focus by object identity. Reset to the new best
  // result when the query changes so Enter selects the exact area.
  const options = useMemo(
    () => filterRequestAreas(query).map((area) => ({ ...area })),
    [query],
  );
  const selected = parseRequestAreas(value) ?? [];
  return (
    <div className="wide request-areas">
      <label htmlFor={id}>{label} *</label>
      {parseRequestAreas(original) === null && (
        <small className="field-hint">
          Η προηγούμενη καταχώριση «{original}» δεν αναγνωρίστηκε πλήρως.
          Επιλέξτε από τη λίστα όλες τις περιοχές που θέλετε να αποθηκεύσετε.
        </small>
      )}
      <Select<RequestArea, true>
        inputId={id}
        classNamePrefix="request-area"
        isMulti
        isSearchable
        isDisabled={disabled}
        required
        aria-required="true"
        options={options}
        inputValue={query}
        onInputChange={setQuery}
        filterOption={null}
        value={selected}
        onChange={(areas) => onChange(formatRequestAreas(areas))}
        getOptionValue={(area) => String(area.id)}
        getOptionLabel={(area) => area.name}
        formatOptionLabel={(area, { context, selectValue }) =>
          context === "menu" ? (
            <span className="request-area-row">
              {area.name}
              {selectValue.some((item) => item.id === area.id) && (
                <Check size={16} aria-hidden="true" />
              )}
            </span>
          ) : (
            area.name
          )
        }
        placeholder="Επιλέξτε μία ή περισσότερες περιοχές…"
        noOptionsMessage={() => "Δεν βρέθηκε περιοχή. Δοκιμάστε άλλη ονομασία."}
        closeMenuOnSelect={false}
        blurInputOnSelect={false}
        hideSelectedOptions={false}
        tabSelectsValue={false}
        menuPlacement="auto"
        maxMenuHeight={235}
        theme={(theme) => ({
          ...theme,
          colors: {
            ...theme.colors,
            primary: "#315642",
            primary25: "#edf3ef",
            primary50: "#d5e3da",
          },
        })}
      />
      <small className="field-hint">
        Η αναζήτηση στον Spitogatos περιλαμβάνει όλες τις επιλεγμένες περιοχές.
      </small>
    </div>
  );
}
