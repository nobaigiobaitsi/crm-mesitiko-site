import { useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Clock,
  Link2,
  MapPin,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { fields } from "../domain/fields";
import {
  dateText,
  matches,
  money,
  normalizeText,
  recordTitle,
  type Entry,
  type Kind,
  type Workspace,
} from "../domain/model";
import { Badge, Empty, Person } from "./Common";
import { MunicipalitySelect } from "./MunicipalitySelect";
import { recordMunicipalityId, recordMunicipalityName } from "../domain/municipality";
import { PropertyTable } from "./PropertyTable";
import { SpitogatosSearch } from "./SpitogatosSearch";
import { TaskList } from "./TaskList";

export function RecordCollection({
  kind,
  data,
  onOpen,
  onToggleTask,
  busy,
}: {
  kind: Kind;
  data: Workspace;
  onOpen: (entry: Entry) => void;
  onToggleTask: (entry: Entry) => void;
  busy: boolean;
}) {
  const [query, setQuery] = useState(""),
    [municipality, setMunicipality] = useState(""),
    [status, setStatus] = useState(""),
    [pendingOnly, setPendingOnly] = useState(false),
    [assignee, setAssignee] = useState("");
  const filters =
    fields[kind].find(
      (field) => field.key === (kind === "contact" ? "type" : "status"),
    )?.options || [];
  const properties = data.entries.filter((entry) => entry.kind === "property");
  const pendingCount = properties.filter(
    (entry) => entry.data.publication === "Προς έγκριση",
  ).length;
  const isPrivate = kind === "private_property";
  const propertyList = kind === "property" || isPrivate;
  const entries = (isPrivate ? data.privateProperties : data.entries)
    .filter((entry) => entry.kind === kind)
    .filter(
      (entry) =>
        !status || entry.data.status === status || entry.data.type === status,
    )
    .filter((entry) => kind !== "property" || !municipality || recordMunicipalityId(entry.data) === municipality)
    .filter((entry) => !pendingOnly || entry.data.publication === "Προς έγκριση")
    .filter((entry) => !assignee || entry.assigned_to === assignee)
    .filter((entry) =>
      normalizeText(
        [
          entry.data.title,
          entry.data.area,
          kind === "property" ? recordMunicipalityName(entry.data) : "",
          entry.data.code,
          entry.data.email,
          entry.data.phone,
          recordTitle(data.entries, entry.data.contact),
        ].join(" "),
      ).includes(normalizeText(query)),
    );
  return (
    <>
      <div className="collection-toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Αναζήτηση εγγραφών"
            placeholder={
              propertyList
                ? "Τίτλος, κωδικός ή περιοχή…"
                : "Αναζήτηση…"
            }
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              aria-label="Καθαρισμός αναζήτησης"
              onClick={() => setQuery("")}
            >
              <X size={15} />
            </button>
          )}
        </div>
        {kind === "property" && (
          <MunicipalitySelect
            id="collection-municipality"
            label="Φίλτρο δήμου"
            value={municipality}
            onChange={setMunicipality}
          />
        )}
        <label className="filter">
          <SlidersHorizontal size={16} />
          <select
            aria-label={kind === "contact" ? "Φίλτρο ιδιότητας" : "Φίλτρο κατάστασης"}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">{kind === "contact" ? "Όλες οι ιδιότητες" : "Όλες οι καταστάσεις"}</option>
            {filters.map((filter) => (
              <option key={filter}>{filter}</option>
            ))}
          </select>
        </label>
        <label className="filter">
          <Users size={14} />
          <select
            aria-label="Φίλτρο υπευθύνου"
            value={assignee}
            onChange={(event) => setAssignee(event.target.value)}
          >
            <option value="">Όλοι οι υπεύθυνοι</option>
            {data.members
              .filter((member) => member.active)
              .map((member) => (
                <option key={member.id} value={member.id}>
                  {member.id === data.me.id ? "Οι αναθέσεις μου" : member.name}
                </option>
              ))}
          </select>
        </label>
        {kind === "property" && (
          <button
            type="button"
            className={pendingOnly ? "primary" : "secondary"}
            aria-pressed={pendingOnly}
            onClick={() => setPendingOnly(!pendingOnly)}
          >
            Προς έγκριση ({pendingCount})
          </button>
        )}
        <span className="result-count">{entries.length} εγγραφές</span>
      </div>
      {propertyList ? (
        <section className="panel">
          <PropertyTable
            compact={isPrivate}
            entries={entries}
            members={data.members}
            onOpen={onOpen}
          />
        </section>
      ) : kind === "task" ? (
        <section className="panel">
          <TaskList
            tasks={entries}
            entries={data.entries}
            members={data.members}
            me={data.me}
            onOpen={onOpen}
            onToggle={onToggleTask}
            busy={busy}
          />
        </section>
      ) : (
        <div className="cards-grid">
          {entries.map((entry) => (
            <article className="record-card" key={entry.id}>
              <div className="record-top">
                <span className="record-icon">
                  {kind === "contact" ? (
                    <Users size={21} />
                  ) : kind === "request" ? (
                    <Search size={21} />
                  ) : (
                    <CalendarDays size={21} />
                  )}
                </span>
                <Badge value={entry.data.status || entry.data.type} />
                <ChevronRight size={17} />
              </div>
              <h3>
                <button type="button" className="record-open" onClick={() => onOpen(entry)}>
                  {entry.data.title}
                </button>
              </h3>
              {kind === "contact" ? (
                <>
                  <p>{entry.data.email || "Χωρίς email"}</p>
                  <p>{entry.data.phone || "Χωρίς τηλέφωνο"}</p>
                  <div className="card-detail">
                    {
                      data.entries.filter(
                        (item) => item.data.contact === entry.id,
                      ).length
                    }{" "}
                    συνδεδεμένες εγγραφές
                  </div>
                </>
              ) : kind === "request" ? (
                <>
                  <p className="request-location">
                    <MapPin size={14} />
                    <span>{entry.data.area || "Όλες οι περιοχές"}</span>
                    <span>· {entry.data.transaction}</span>
                  </p>
                  <div className="budget">
                    {entry.data.budget?.trim() ? (
                      <>έως<strong>{money(entry.data.budget)}</strong></>
                    ) : (
                      <strong>Χωρίς όριο budget</strong>
                    )}
                    <small>
                      από {entry.data.minsqm || "0"} τ.μ.
                      {Number(entry.data.minbeds) > 0 && ` · από ${entry.data.minbeds} Υ/Δ`}
                    </small>
                  </div>
                  <div className="card-detail">
                    <Link2 size={14} />
                    {matches(entry, properties).length} συμβατά ακίνητα
                    <span>·</span>
                    {recordTitle(data.entries, entry.data.contact)}
                  </div>
                  <SpitogatosSearch data={entry.data} />
                </>
              ) : (
                <>
                  <p>
                    <Clock size={14} />
                    {dateText(entry.data.date)}
                    <span>·</span>
                    {entry.data.time}
                  </p>
                  <p>{recordTitle(data.entries, entry.data.property)}</p>
                  <div className="card-detail">
                    {recordTitle(data.entries, entry.data.contact)}
                  </div>
                </>
              )}
              <div className="card-person">
                <Person members={data.members} id={entry.assigned_to} />
              </div>
            </article>
          ))}
          {!entries.length && (
            <div className="panel full-width">
              <Empty label="Δεν βρέθηκαν εγγραφές. Δοκιμάστε άλλα φίλτρα ή προσθέστε μια νέα." />
            </div>
          )}
        </div>
      )}
    </>
  );
}
