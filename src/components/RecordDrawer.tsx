import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Check,
  ChevronRight,
  Link2,
  NotebookPen,
  Trash2,
  X,
} from "lucide-react";
import { changeLocation, publicDraft, savePublicDraft } from "../domain/website";
import { fields, privatePropertySections, propertySections } from "../domain/fields";
import {
  canApproveListings,
  canEdit,
  canManage,
  createLabels,
  labels,
  matches,
  money,
  personName,
  recordTitle,
  type Entry,
  type Workspace,
} from "../domain/model";
import { contactWebsiteHref, validateEntry } from "../domain/records";
import type { PhotoRepository } from "../services/photos";
import { Badge, ErrorNotice } from "./Common";
import { SitePublication } from "./SitePublication";
import { CreatePostLink } from "./CreatePostLink";
import { MunicipalitySelect } from "./MunicipalitySelect";
import { recordMunicipalityName } from "../domain/municipality";
import { municipalityById } from "../../supabase/functions/_shared/municipalities.js";
import { PropertyGallery } from "./PropertyGallery";
import { MapEditor, MapPreview } from "./MapEditor";

export function RecordDrawer({
  entry,
  isNew,
  data,
  photoRepository,
  busy,
  onClose,
  onOpen,
  onSave,
  onPhotosChanged,
  onRemove,
}: {
  entry: Entry;
  isNew: boolean;
  data: Workspace;
  photoRepository: PhotoRepository;
  busy: boolean;
  onClose: () => void;
  onOpen: (entry: Entry) => void;
  onPhotosChanged: (entry: Entry) => Promise<void>;
  onSave: (entry: Entry, exists: boolean) => Promise<void>;
  onRemove: (entry: Entry) => Promise<void>;
}) {
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [linkCheck, setLinkCheck] = useState(0);
  const reviewer = canApproveListings(data.me);
  const needsReview = entry.kind === "property" && !reviewer;
  const readOnlyListing = entry.kind === "property" && !canEdit(data.me, entry);
  const saveLabel = needsReview ? "Προς έγκριση" : "Αποθήκευση";
  const canSaveDraft = needsReview && (isNew || entry.data.publication === "Πρόχειρο");
  const isPrivate = entry.kind === "private_property";
  const isProperty = entry.kind === "property" || isPrivate;
  const [copied, setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState(isNew),
    [draft, setDraft] = useState(
      entry.kind === "property" ? publicDraft(entry.data) : entry.data,
    ),
    [assigned, setAssigned] = useState(entry.assigned_to || ""),
    [error, setError] = useState(""),
    [confirm, setConfirm] = useState(false);
  const manager = canManage(data.me),
    writable = canEdit(data.me, entry);
  const mapPending = entry.kind === "property" && draft.site_map_lookup === "pending";
  const changeMap = useCallback((patch: Record<string,string>, lookup?: { address: string; municipalityId: string }) => {
    setDraft(current => {
      if (lookup && (current.site_map_lookup !== "pending" ||
          current.site_map_mode !== "auto" || current.address !== lookup.address ||
          current.municipalityId !== lookup.municipalityId)) return current;
      return { ...current, ...patch };
    });
  }, []);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (editing) return;
    setDraft(entry.kind === "property" ? publicDraft(entry.data) : entry.data);
    setAssigned(entry.assigned_to || "");
  }, [entry, editing]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      const submitter = (event.nativeEvent as SubmitEvent).submitter;
      const asDraft = canSaveDraft && submitter?.getAttribute("value") === "draft";
      const updated = {
        ...entry,
        data: {
          ...(entry.kind === "property" ? savePublicDraft(draft) : draft),
          title: draft.title.trim(),
          ...(needsReview ? { publication: asDraft ? "Πρόχειρο" : "Προς έγκριση" } : {}),
          ...(entry.kind === "contact" && draft.website !== undefined
            ? { website: draft.website.trim() }
            : {}),
          ...(isProperty ? { code: draft.code.trim() } : {}),
        },
        assigned_to: assigned,
      };
      validateEntry(updated, isPrivate ? data.privateProperties : data.entries);
      await onSave(updated, !isNew);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  async function changePublication(publication: "Προς έγκριση" | "Εγκεκριμένο") {
    if (entry.kind !== "property" || !writable) return;
    if (publication === "Εγκεκριμένο" && !reviewer) return;
    setError("");
    try {
      await onSave({ ...entry, data: { ...entry.data, publication } }, true);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  async function remove() {
    setError("");
    try {
      if (
        (entry.kind === "contact" && data.privateProperties.some((item) => item.data.contact === entry.id)) ||
        data.entries.some(
          (item) =>
            item.id !== entry.id &&
            (item.data.contact === entry.id || item.data.property === entry.id),
        )
      )
        throw new Error(
          "Η εγγραφή χρησιμοποιείται αλλού. Αφαιρέστε πρώτα τις συνδέσεις.",
        );
      if (
        isProperty &&
        (await photoRepository.list(entry.id)).length
      )
        throw new Error("Διαγράψτε πρώτα τις φωτογραφίες του ακινήτου.");
      await onRemove(entry);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  const properties = data.entries.filter((item) => item.kind === "property");
  const linked = data.entries.filter(
    (item) => item.data.contact === entry.id || item.data.property === entry.id,
  );
  const details = entry.kind === "property" && !editing ? publicDraft(entry.data) : entry.data;
  const websiteHref = entry.kind === "contact" ? contactWebsiteHref(entry.data.website) : null;
  const sections = isPrivate ? privatePropertySections : isProperty
    ? propertySections
    : [{ id: "management", title: "", fields: fields[entry.kind] }];
  return (
    <dialog
      ref={dialog}
      className={`drawer-modal${isProperty ? " property-workspace" : ""}`}
      aria-labelledby="drawer-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section className="drawer">
        <div className="drawer-top">
          {isProperty && (
            <button className="secondary" onClick={onClose} disabled={busy}>
              <ArrowLeft size={16} /> Επιστροφή
            </button>
          )}
          {isProperty && editing ? (
            <select
              className="property-section-jump"
              aria-label="Μετάβαση σε ενότητα"
              value=""
              onChange={(event) => {
                const section = document.getElementById(event.target.value);
                section?.focus({ preventScroll: true });
                section?.scrollIntoView({ block: "start" });
              }}
            >
              <option value="" disabled>
                Μετάβαση σε ενότητα…
              </option>
              {sections.map((section) => (
                <option key={section.id} value={`property-${section.id}`}>
                  {section.title}
                </option>
              ))}
            </select>
          ) : (
            <span className="eyebrow">
              {isNew
                ? "ΝΕΑ ΕΓΓΡΑΦΗ"
                : labels[entry.kind].toLocaleUpperCase("el-GR")}
            </span>
          )}
          {isProperty &&
            writable &&
            (editing ? (
              <button
                className="primary"
                key="save-property"
                type="submit"
                form="record-editor"
                disabled={busy || mapPending}
              >
                <Check size={16} /> {busy ? "Αποθήκευση…" : saveLabel}
              </button>
            ) : (
              <button
                className="primary"
                key="edit-property"
                type="button"
                onClick={() => setEditing(true)}
                disabled={busy || galleryBusy}
              >
                <NotebookPen size={16} /> Επεξεργασία
              </button>
            ))}
          <button
            className="icon-btn"
            aria-label="Κλείσιμο λεπτομερειών"
            onClick={onClose}
            disabled={busy}
          >
            <X size={21} />
          </button>
        </div>
        <h2 id="drawer-title">
          {isNew ? createLabels[entry.kind] : entry.data.title}
        </h2>
        <ErrorNotice message={error} />
        {editing ? (
          <form id="record-editor" onSubmit={submit}>
            {needsReview && (
              <p className="field-hint">
                Με «Προς έγκριση» αποθηκεύετε τις αλλαγές για έλεγχο.
                Η δημοσίευση στο site γίνεται ξεχωριστά από τον υπεύθυνο έγκρισης.
              </p>
            )}
            {sections.map((section) => (
              <fieldset
                key={section.id}
                id={isProperty ? `property-${section.id}` : undefined}
                tabIndex={isProperty ? -1 : undefined}
                disabled={busy}
                className="drawer-fields"
              >
                {section.title && <legend>{section.title}</legend>}
                <div className="form-grid">
                  {section.fields
                    .filter((field) => !needsReview || field.key !== "publication")
                    .map((field) => (
                    <label
                      key={field.key}
                      className={
                        (
                          isProperty
                            ? field.key === "photo" || (isPrivate && field.type === "textarea")
                            : field.key === "title" || field.type === "textarea"
                        )
                          ? "wide"
                          : undefined
                      }
                    >
                      {field.label}
                      {field.required && " *"}
                      {field.type === "municipality" ? (
                        <MunicipalitySelect
                          id="record-municipality"
                          label={field.label}
                          value={draft.municipalityId}
                          required
                          disabled={busy}
                          onChange={(id: string) => setDraft(current => changeLocation(current, {
                            municipalityId: id,
                            area: current.area === municipalityById(current.municipalityId)?.el
                              ? municipalityById(id)?.el || "" : current.area,
                          }))}
                        />
                      ) : field.options ? (
                        <select
                          value={draft[field.key] || field.options[0]}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              [field.key]: event.target.value,
                            })
                          }
                        >
                          {field.options.map((option) => (
                            <option key={option}>{option}</option>
                          ))}
                        </select>
                      ) : field.type === "contact" ||
                        field.type === "property" ? (
                        <select
                          required={field.required}
                          value={draft[field.key] || ""}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              [field.key]: event.target.value,
                            })
                          }
                        >
                          <option value="">Επιλέξτε…</option>
                          {draft[field.key] && !data.entries.some((item) => item.id === draft[field.key]) && (
                            <option value={draft[field.key]}>Υφιστάμενη σύνδεση</option>
                          )}
                          {data.entries
                            .filter((item) => item.kind === field.type)
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.data.title}
                              </option>
                            ))}
                        </select>
                      ) : field.type === "textarea" ? (
                        <textarea
                          rows={6}
                          maxLength={
                            field.key.startsWith("site_features_")
                              ? 31000
                              : 20000
                          }
                          value={draft[field.key] || ""}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              [field.key]: event.target.value,
                            })
                          }
                        />
                      ) : (
                        <input
                          type={field.type || "text"}
                          inputMode={field.key === "website" ? "url" : undefined}
                          min={field.type === "number" ? "0" : undefined}
                          step={field.type === "number" ? "0.01" : undefined}
                          maxLength={500}
                          required={field.required}
                          value={draft[field.key] || ""}
                          onChange={(event) => {
                            const patch = { [field.key]: event.target.value };
                            setDraft(current => field.key === "address" && entry.kind === "property"
                              ? changeLocation(current,patch)
                              : { ...current, ...patch });
                          }}
                        />
                      )}
                      {field.help && <small>{field.help}</small>}
                    </label>
                  ))}
                  {entry.kind === "property" && section.id === "location" && (
                    <MapEditor
                      key={draft.municipalityId}
                      draft={draft}
                      change={changeMap}
                    />
                  )}
                  {section.id === "management" && (
                    <>
                      <label className={isProperty ? undefined : "wide"}>
                        Υπεύθυνος
                        <select
                          required
                          disabled={!manager}
                          value={assigned}
                          onChange={(event) => setAssigned(event.target.value)}
                        >
                          <option value="">Επιλέξτε…</option>
                          {data.members
                            .filter((member) => member.active)
                            .map((member) => (
                              <option key={member.id} value={member.id}>
                                {member.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="wide">
                        Εσωτερικές σημειώσεις
                        <textarea
                          rows={4}
                          maxLength={5000}
                          value={draft.notes || ""}
                          onChange={(event) =>
                            setDraft({ ...draft, notes: event.target.value })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
              </fieldset>
            ))}
            <div className="drawer-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => (isNew ? onClose() : setEditing(false))}
              >
                Ακύρωση
              </button>
              {canSaveDraft && (
                <button className="secondary" disabled={busy || mapPending} type="submit" value="draft">
                  Αποθήκευση προχείρου
                </button>
              )}
              <button className="primary" disabled={busy || mapPending} type="submit">
                <Check size={16} />
                {busy ? "Αποθήκευση…" : saveLabel}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="detail-status" style={{ alignItems: "center" }}>
              <Badge value={entry.data.status || entry.data.type} />
              {entry.kind === "property" && (
                <Badge value={entry.data.publication} />
              )}
              {entry.kind === "property" && !isNew && (
                <CreatePostLink key={entry.id + ":" + linkCheck} propertyId={entry.id} />
              )}
            </div>
            {entry.kind === "property" && (
              <div className="property-summary">
                <Building2 size={42} />
                <div>
                  <strong>{money(entry.data.price)}</strong>
                  <span>
                    {entry.data.sqm} τ.μ. · {entry.data.area} ·{" "}
                    {entry.data.transaction}
                  </span>
                </div>
              </div>
            )}
            <dl className="details-list">
              {fields[entry.kind]
                .filter((field) => field.key !== "title" && (!readOnlyListing || details[field.key]))
                .map((field) => (
                  <div
                    key={field.key}
                    className={
                      field.type === "textarea" ? "detail-wide" : undefined
                    }
                  >
                    <dt>{field.label}</dt>
                    <dd>
                      {["contact", "property"].includes(field.type || "") &&
                      entry.data[field.key] ? (
                        <button
                          className="inline-link"
                          onClick={() => {
                            const record = data.entries.find(
                              (item) => item.id === entry.data[field.key],
                            );
                            if (record) onOpen(record);
                          }}
                        >
                          {recordTitle(data.entries, entry.data[field.key])}
                          <ArrowUpRight size={13} />
                        </button>
                      ) : field.type === "municipality" ? (
                        recordMunicipalityName(entry.data) || "Εκκρεμεί επιλογή δήμου"
                      ) : field.key === "website" && websiteHref ? (
                        <a href={websiteHref} target="_blank" rel="noopener noreferrer">
                          {entry.data.website}
                        </a>
                      ) : field.key === "email" && entry.data.email ? (
                        <a href={`mailto:${entry.data.email}`}>
                          {entry.data.email}
                        </a>
                      ) : field.key === "phone" && entry.data.phone ? (
                        <a href={`tel:${entry.data.phone}`}>
                          {entry.data.phone}
                        </a>
                      ) : field.key === "budget" ? (
                        entry.data.budget?.trim() ? money(entry.data.budget) : "Χωρίς όριο budget"
                      ) : field.key === "price" ? (
                        entry.data[field.key] ? money(entry.data[field.key]) : "—"
                      ) : (
                        details[field.key] || "—"
                      )}
                    </dd>
                  </div>
                ))}
              <div>
                <dt>Υπεύθυνος</dt>
                <dd>{personName(data.members, entry.assigned_to)}</dd>
              </div>
            </dl>
            {entry.kind === "property" && <MapPreview details={details} />}
            {!readOnlyListing && <div className="notes-block">
              <h3>
                <NotebookPen size={16} />
                Εσωτερικές σημειώσεις
              </h3>
              <p>{entry.data.notes || "Δεν υπάρχουν σημειώσεις."}</p>
            </div>}
            {isPrivate && entry.data.proposal && (
              <div className="drawer-actions">
                <button type="button" className="secondary" onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(entry.data.proposal);
                    setCopied(true);
                  } catch {
                    setError("Επιλέξτε το κείμενο της πρότασης και αντιγράψτε το χειροκίνητα.");
                  }
                }}>Αντιγραφή κειμένου πρότασης</button>
                {copied && <span role="status">Το κείμενο αντιγράφηκε.</span>}
              </div>
            )}
            {isProperty && (
              <PropertyGallery
                isPrivate={isPrivate}
                propertyId={entry.id}
                repository={photoRepository}
                canWrite={writable}
                canDelete={manager}
                onBusyChange={setGalleryBusy}
                onChanged={isPrivate ? undefined : () => onPhotosChanged(entry)}
              />
            )}
            {entry.kind === "property" && reviewer && (
              <>
                {entry.data.publication === "Προς έγκριση" && (
                  <section className="linked-section">
                    <h3>Έλεγχος αγγελίας</h3>
                    <p className="field-hint">Ελέγξτε τα στοιχεία και τις φωτογραφίες. Μετά την έγκριση μπορείτε να δημοσιεύσετε την αγγελία.</p>
                    <button className="primary" type="button" disabled={busy || galleryBusy}
                      onClick={() => void changePublication("Εγκεκριμένο")}>
                      <Check size={16} /> Έγκριση αγγελίας
                    </button>
                  </section>
                )}
                <SitePublication
                  entry={entry}
                  blocked={busy || galleryBusy}
                  onCheck={() => setLinkCheck((value) => value + 1)}
                />
              </>
            )}
            {canSaveDraft && writable && (
              <div className="drawer-actions">
                <button className="primary" type="button" disabled={busy || galleryBusy}
                  onClick={() => void changePublication("Προς έγκριση")}>
                  Προς έγκριση
                </button>
              </div>
            )}
            {entry.kind === "request" && (
              <div className="linked-section">
                <h3>
                  Συμβατά ακίνητα
                  <span className="count">
                    {matches(entry, properties).length}
                  </span>
                </h3>
                <p className="field-hint">
                  Ταύτιση περιοχής, συναλλαγής, budget, εμβαδού και
                  υπνοδωματίων.
                </p>
                {matches(entry, properties).map((item) => (
                  <button
                    className="linked-row"
                    key={item.id}
                    onClick={() => onOpen(item)}
                  >
                    <Building2 size={18} />
                    <span>
                      {item.data.title}
                      <small>
                        {money(item.data.price)} · {item.data.sqm} τ.μ.
                      </small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
                {!matches(entry, properties).length && (
                  <p className="muted">
                    Δεν βρέθηκε συμβατό διαθέσιμο ακίνητο.
                  </p>
                )}
              </div>
            )}
            {["property", "contact"].includes(entry.kind) && (
              <div className="linked-section">
                <h3>Συνδεδεμένες εγγραφές</h3>
                {linked.map((item) => (
                  <button
                    className="linked-row"
                    key={item.id}
                    onClick={() => onOpen(item)}
                  >
                    <Link2 size={16} />
                    <span>
                      {item.data.title}
                      <small>{labels[item.kind]}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!linked.length && (
                  <p className="muted">Δεν υπάρχουν συνδέσεις ακόμη.</p>
                )}
              </div>
            )}
            <div className="drawer-actions">
              {manager && (
                <button
                  className="icon-btn delete"
                  aria-label="Διαγραφή εγγραφής"
                  disabled={busy}
                  onClick={() => setConfirm(true)}
                >
                  <Trash2 size={18} />
                </button>
              )}
              {writable && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => setEditing(true)}
                  disabled={busy || galleryBusy}
                >
                  <NotebookPen size={16} />
                  Επεξεργασία
                </button>
              )}
            </div>
            {confirm && (
              <div className="confirm-box">
                <strong>Οριστική διαγραφή εγγραφής;</strong>
                <p>Αυτή η ενέργεια δεν αναιρείται.</p>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void remove()}
                >
                  Διαγραφή
                </button>
                <button
                  className="text-btn"
                  disabled={busy}
                  onClick={() => setConfirm(false)}
                >
                  Ακύρωση
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </dialog>
  );
}
