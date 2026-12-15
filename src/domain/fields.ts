import type { Kind } from "./model";
export type Field = {
  key: string;
  label: string;
  type?: string;
  options?: string[];
  required?: boolean;
  help?: string;
};
type FormSection = {
  id: string;
  title: string;
  fields: Field[];
};

const propertyStatuses = [
  "Διαθέσιμο",
  "Υπό διαπραγμάτευση",
  "Πουλήθηκε",
  "Ενοικιάστηκε",
  "Ανενεργό",
];
const propertyTypes = [
  "Διαμέρισμα",
  "Μονοκατοικία",
  "Μεζονέτα",
  "Οικόπεδο",
  "Επαγγελματικός χώρος",
];

export const propertySections: FormSection[] = [
  {
    id: "titles",
    title: "Τίτλοι & κωδικός",
    fields: [
      { key: "title", label: "Τίτλος ακινήτου στο CRM", required: true },
      { key: "code", label: "Κωδικός", required: true },
      { key: "site_title_el", label: "Δημόσιος τίτλος · Ελληνικά" },
      { key: "site_title_en", label: "Δημόσιος τίτλος · English" },
    ],
  },
  {
    id: "transaction",
    title: "Συναλλαγή & κατάσταση",
    fields: [
      {
        key: "transaction",
        label: "Συναλλαγή",
        options: ["Πώληση", "Ενοικίαση"],
      },
      { key: "price", label: "Τιμή (€)", type: "number", required: true },
      {
        key: "status",
        label: "Εμπορική κατάσταση",
        options: propertyStatuses,
      },
      {
        key: "publication",
        label: "Εσωτερική έγκριση",
        options: ["Πρόχειρο", "Προς έγκριση", "Εγκεκριμένο"],
      },
    ],
  },
  {
    id: "facts",
    title: "Χαρακτηριστικά ακινήτου",
    fields: [
      {
        key: "type",
        label: "Τύπος ακινήτου",
        options: propertyTypes,
      },
      { key: "sqm", label: "Εμβαδόν (τ.μ.)", type: "number", required: true },
      { key: "beds", label: "Υπνοδωμάτια", type: "number" },
      { key: "site_bathrooms", label: "Μπάνια", type: "number" },
      { key: "site_floor_el", label: "Όροφος · Ελληνικά" },
      { key: "site_floor_en", label: "Όροφος · English" },
      { key: "site_heating_el", label: "Θέρμανση · Ελληνικά" },
      { key: "site_heating_en", label: "Θέρμανση · English" },
      { key: "site_year", label: "Έτος κατασκευής", type: "number" },
      { key: "site_energy_class", label: "Ενεργειακή κλάση" },
    ],
  },
  {
    id: "location",
    title: "Τοποθεσία",
    fields: [
      {
        key: "municipalityId", label: "Περιοχή αναζήτησης (δήμος)", type: "municipality", required: true,
        help: "Χρησιμοποιείται στα φίλτρα και στα χαρακτηριστικά της αγγελίας.",
      },
      { key: "area", label: "Τοπική ονομασία στο CRM (προαιρετικά)" },
      { key: "address", label: "Ακριβής διεύθυνση (εσωτερική)" },
      { key: "site_location_el", label: "Δημόσια τοποθεσία · Ελληνικά" },
      { key: "site_location_en", label: "Δημόσια τοποθεσία · English" },
    ],
  },
  {
    id: "content",
    title: "Περιγραφή & παροχές",
    fields: [
      {
        key: "site_description_el",
        label: "Δημόσια περιγραφή · Ελληνικά",
        help: "Οι αλλαγές γραμμής και οι κενές γραμμές διατηρούνται στο site. Απλό κείμενο, χωρίς HTML.",
        type: "textarea",
      },
      {
        key: "site_description_en",
        label: "Δημόσια περιγραφή · English",
        help: "Οι αλλαγές γραμμής και οι κενές γραμμές διατηρούνται στο site. Απλό κείμενο, χωρίς HTML.",
        type: "textarea",
      },
      {
        key: "site_features_el",
        label: "Χαρακτηριστικά & Παροχές · Ελληνικά",
        type: "textarea",
        help: "Μία παροχή ανά γραμμή, έως 60 παροχές και 500 χαρακτήρες ανά παροχή. Δεν χρειάζονται κουκκίδες.",
      },
      {
        key: "site_features_en",
        label: "Χαρακτηριστικά & Παροχές · English",
        type: "textarea",
        help: "Μία παροχή ανά γραμμή. Συμπληρώστε ξεχωριστά την αγγλική μετάφραση. Κενή λίστα = απόκρυψη ενότητας.",
      },
    ],
  },
  {
    id: "links",
    title: "Σύνδεσμοι & εξώφυλλο",
    fields: [
      {
        key: "site_path_el",
        label: "Διαδρομή σελίδας · Ελληνικά (π.χ. /akinito-001/)",
      },
      {
        key: "site_path_en",
        label: "Διαδρομή σελίδας · English (π.χ. /en/property-001/)",
      },
      { key: "photo", label: "Φωτογραφία εξωφύλλου (HTTPS URL)", type: "url" },
    ],
  },
  {
    id: "management",
    title: "Εσωτερική διαχείριση",
    fields: [{ key: "contact", label: "Ιδιοκτήτης ακινήτου", type: "contact" }],
  },
];

export const privatePropertySections: FormSection[] = [
  {
    id: "identity", title: "Στοιχεία ιδιωτικού ακινήτου",
    fields: [
      { key: "title", label: "Εσωτερικός τίτλος", required: true },
      { key: "code", label: "Εσωτερικός κωδικός", required: true },
      { key: "type", label: "Τύπος ακινήτου", options: propertyTypes },
      { key: "transaction", label: "Συναλλαγή", options: ["Πώληση", "Ενοικίαση"] },
      { key: "status", label: "Κατάσταση", options: propertyStatuses },
      { key: "contact", label: "Επαφή προέλευσης", type: "contact",
        help: "Ιδιοκτήτης, μεσιτικό γραφείο ή κατασκευαστική." },
    ],
  },
  {
    id: "facts", title: "Τοποθεσία και χαρακτηριστικά",
    fields: [
      { key: "area", label: "Περιοχή", required: true },
      { key: "address", label: "Ακριβής διεύθυνση (εσωτερική)" },
      { key: "price", label: "Τιμή (€)", type: "number" },
      { key: "sqm", label: "Εμβαδόν (τ.μ.)", type: "number" },
      { key: "beds", label: "Υπνοδωμάτια", type: "number" },
      { key: "floor", label: "Όροφος" },
    ],
  },
  {
    id: "management", title: "Προσωπική πρόταση και διαχείριση",
    fields: [
      { key: "proposal", label: "Κείμενο για προσωπική πρόταση", type: "textarea",
        help: "Γράψε εδώ το κείμενο που θέλεις να μπορείς να αντιγράψεις για έναν πελάτη." },
    ],
  },
];

export const fields: Record<Kind, Field[]> = {
  private_property: privatePropertySections.flatMap((section) => section.fields),
  property: propertySections.flatMap((section) => section.fields),
  contact: [
    { key: "title", label: "Ονοματεπώνυμο ή επωνυμία", required: true },
    {
      key: "type",
      label: "Ιδιότητα",
      options: ["Ιδιοκτήτης", "Αγοραστής", "Ενοικιαστής", "Συνεργάτης", "Κατασκευαστική"],
    },
    { key: "phone", label: "Τηλέφωνο", type: "tel" },
    { key: "email", label: "Email", type: "email" },
    { key: "website", label: "Ιστοσελίδα", help: "Προαιρετικά, π.χ. example.gr" },
  ],
  request: [
    { key: "title", label: "Τίτλος ζήτησης", required: true },
    { key: "contact", label: "Πελάτης", type: "contact", required: true },
    {
      key: "transaction",
      label: "Συναλλαγή",
      options: ["Πώληση", "Ενοικίαση"],
    },
    { key: "area", label: "Περιοχές ζήτησης", type: "requestAreas", required: true },
    {
      key: "budget",
      label: "Μέγιστο budget (€) (προαιρετικό)",
      type: "number",
      help: "Αφήστε το κενό αν ο πελάτης δεν έχει ανώτατο όριο budget.",
    },
    { key: "minsqm", label: "Ελάχιστα τ.μ.", type: "number" },
    { key: "minbeds", label: "Ελάχιστα υπνοδωμάτια", type: "number" },
    {
      key: "status",
      label: "Κατάσταση",
      options: ["Ενεργή", "Ολοκληρωμένη", "Σε αναμονή"],
    },
  ],
  appointment: [
    { key: "title", label: "Τίτλος ραντεβού", required: true },
    { key: "property", label: "Ακίνητο", type: "property", required: true },
    { key: "contact", label: "Πελάτης", type: "contact", required: true },
    { key: "date", label: "Ημερομηνία", type: "date", required: true },
    { key: "time", label: "Ώρα", type: "time", required: true },
    {
      key: "status",
      label: "Κατάσταση",
      options: ["Προγραμματισμένο", "Ολοκληρώθηκε", "Ακυρώθηκε"],
    },
    { key: "result", label: "Αποτέλεσμα επίσκεψης" },
  ],
  task: [
    { key: "title", label: "Τι χρειάζεται να γίνει;", required: true },
    { key: "date", label: "Προθεσμία", type: "date", required: true },
    {
      key: "priority",
      label: "Προτεραιότητα",
      options: ["Κανονική", "Υψηλή", "Χαμηλή"],
    },
    {
      key: "status",
      label: "Κατάσταση",
      options: ["Ανοιχτή", "Σε εξέλιξη", "Ολοκληρώθηκε"],
    },
    { key: "property", label: "Σχετικό ακίνητο", type: "property" },
    { key: "contact", label: "Σχετική επαφή", type: "contact" },
  ],
};
