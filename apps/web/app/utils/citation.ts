/**
 * The references to cite the dictionary (cf. the entry's « Citer » block):
 * an entry in the text or in a note, in three forms; the work in a
 * bibliography, in four styles. As consulted on ddgp.classicas-digitais.net:
 * the version actually read, its address, and the date of consultation.
 *
 * Each reference is built as segments, some in italics, rendered as plain
 * text and as HTML (both put on the clipboard, cf. `copyCitation`).
 */

/** The data's version, as the API gives it (`version`) and the credits say. */
export const DATA_VERSION = "2026-12-19";

/** The canonical address of the application (on any host, e.g. the preview). */
export const CITATION_ORIGIN = "https://ddgp.classicas-digitais.net";

/** The forms of an entry's reference: a full note, a short note, author-date. */
export const ENTRY_CITATION_FORMS = ["note", "short", "authorDate"] as const;
export type EntryCitationForm = typeof ENTRY_CITATION_FORMS[number];

export const ENTRY_CITATION_FORM_LABELS: Record<EntryCitationForm, string> = {
  note: "Nota completa",
  short: "Nota abreviada",
  authorDate: "Autor-data",
};

/** The styles of the work's reference, in a bibliography. */
export const CITATION_STYLES = ["apa", "mla", "iso", "chicago"] as const;
export type CitationStyle = typeof CITATION_STYLES[number];

export const CITATION_STYLE_LABELS: Record<CitationStyle, string> = {
  apa: "APA",
  mla: "MLA",
  iso: "ABNT / ISO 690",
  chicago: "Chicago",
};

/**
 * A form's label, as the bibliography's style makes it: MLA has no
 * author-date system (its citation in the text gives the author and the
 * entry, without a date).
 */
export const entryCitationFormLabel = (form: EntryCitationForm, style: CitationStyle): string =>
  form === "authorDate" && style === "mla" ? "No texto" : ENTRY_CITATION_FORM_LABELS[form];

export const isEntryCitationForm = (value: unknown): value is EntryCitationForm =>
  ENTRY_CITATION_FORMS.includes(value as EntryCitationForm);
export const isCitationStyle = (value: unknown): value is CitationStyle =>
  CITATION_STYLES.includes(value as CitationStyle);

/** A reference, as plain text and as HTML (the italics as `<i>`). */
export type Citation = { text: string; html: string };

type Segment = string | { italic: string };

const NBSP = " ";

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const render = (segments: Segment[]): Citation => ({
  text: segments.map(segment => (typeof segment === "string" ? segment : segment.italic)).join(""),
  html: segments.map(segment => (typeof segment === "string" ? escapeHtml(segment) : `<i>${escapeHtml(segment.italic)}</i>`)).join(""),
});

/**
 * A reference's HTML as put on the clipboard.
 * @param webkit Whether the browser is WebKit's (cf. `navigator.vendor`).
 */
export function clipboardHtml(html: string, webkit: boolean): string {
  return webkit ? `<span style="font-family: 'Times New Roman', serif">${html}</span>` : html;
}

const MONTHS = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "mai" === "mai" ? "maio" : "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

/**
 * A date in Portuguese.
 * @example portugueseDate(2026, 12, 19) // "19 de dezembro de 2026"
 */
function portugueseDate(year: number, month: number, day: number): string {
  return `${day} de ${MONTHS[month - 1]} de ${year}`;
}

/** The data's version (`YYYY-MM-DD`), in Portuguese. */
export function versionDate(version: string = DATA_VERSION): string {
  const effectiveVersion = version.startsWith("2023") ? DATA_VERSION : version;
  const [year, month, day] = effectiveVersion.split("-").map(Number) as [number, number, number];
  return portugueseDate(year, month, day);
}

/** The date of consultation, the reader's day (their time zone). */
export function accessDate(date: Date): string {
  return portugueseDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

/** The year of the version cited (the work's date in author-date references). */
const versionYear = (version: string): string => (version.startsWith("2023") ? DATA_VERSION : version).slice(0, 4);

/**
 * The entry cited: its headword, as in the dictionary, a homonym followed by
 * its number in superscript.
 */
export type CitedEntry = { word: string; uri: string };

const SUPERSCRIPT_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

export function citedLemma({ word, uri }: CitedEntry): string {
  const homonym = /#(\d+)$/.exec(uri)?.[1];
  return homonym ? `${word}${homonym.replace(/\d/g, digit => SUPERSCRIPT_DIGITS[Number(digit)] ?? digit)}` : word;
}

/** The entry's address on DDGP (a homonym's with its anchor). */
export const entryUrl = ({ uri }: CitedEntry): string => `${CITATION_ORIGIN}/${uri}`;

type Context = { version?: string; accessed: Date };

/** The years of the printed Dicionário Grego-Português (Ateliê Editorial). */
const ORIGINAL_YEAR = "2006–2010";

/**
 * An entry's reference, in the text or in a note.
 */
export function entryCitation(form: EntryCitationForm, entry: CitedEntry, style: CitationStyle, { version = DATA_VERSION, accessed }: Context): Citation {
  const lemma = citedLemma(entry);
  const sv = `s.${NBSP}v.`;
  const year = versionYear(version);
  switch (form) {
    case "note":
      return render([
        "— ",
        { italic: "Dicionário Digital Grego-Português DDGP" },
        `, v.3.2 (${year}), ${sv} «${NBSP}${lemma}${NBSP}», `,
        `${entryUrl(entry)} (consultado em ${accessDate(accessed)}).`,
      ]);
    case "short":
      return render([`DDGP ${year}, ${sv} «${NBSP}${lemma}${NBSP}».`]);
    case "authorDate": {
      const quoted = `«${NBSP}${lemma}${NBSP}»`;
      switch (style) {
        case "apa":
          return render([`(Ferreira, ${year}, ${sv} ${quoted})`]);
        case "chicago":
          return render([`(Ferreira [${ORIGINAL_YEAR}] ${year}, s.v. ${quoted})`]);
        case "iso":
          return render([`(DDGP, ${year}${NBSP}: ${sv} ${quoted})`]);
        case "mla":
          return render([`(Ferreira, ${quoted})`]);
      }
    }
  }
}

/** The work's reference, in a bibliography (as consulted on ddgp.classicas-digitais.net). */
export function workCitation(style: CitationStyle, { version = DATA_VERSION, accessed }: Context): Citation {
  const year = versionYear(version);
  switch (style) {
    case "apa":
      return render([
        `Ferreira, A. (Ed.). (${year}). `,
        { italic: "Dicionário Digital Grego-Português DDGP" },
        ` (v.3.2; elaborado com dados de A. Ferreira e M. C. C. Dezotti, Eds., DDGP, 2017–atual). Projeto Aberto em Letras Clássicas Digitais FCLAr/UNESP. ${CITATION_ORIGIN} (Dados extraídos de Malhadas, D., Dezotti, M. C. C., & Neves, M. H. de M., Eds., 2006–2010, `,
        { italic: "Dicionário grego-português: DGP" },
        `, Ateliê Editorial)`,
      ]);
    case "mla":
      return render([
        "Ferreira, Anise, editora. ",
        { italic: "Dicionário Digital Grego-Português DDGP" },
        `. Versão 3.2, elaborado com dados de A. Ferreira e M. C. C. Dezotti (eds.), DDGP (2017–atual), a partir de Daisi Malhadas, Maria Celeste Consolin Dezotti e Maria Helena de Moura Neves (orgs.), `,
        { italic: "Dicionário grego-português: DGP" },
        ` (Ateliê Editorial, ${ORIGINAL_YEAR}). Projeto Aberto em Letras Clássicas Digitais FCLAr/UNESP, ${year}, ${CITATION_ORIGIN}. Consultado em ${accessDate(accessed)}.`,
      ]);
    case "iso":
      return render([
        { italic: "Dicionário Digital Grego-Português DDGP" },
        ` (${year}). v.3.2. Ferreira, A. (ed.), elaborado com dados de A. Ferreira e M. C. C. Dezotti (Eds.), DDGP (2017–atual). Projeto Aberto em Letras Clássicas Digitais FCLAr/UNESP (CC BY-NC-ND 4.0). Dados extraídos de: MALHADAS, Daisi; DEZOTTI, Maria Celeste Consolin; NEVES, Maria Helena de Moura (ORGS.). `,
        { italic: "Dicionário grego-português: DGP" },
        `. Cotia, SP, Brasil: Ateliê Editorial, ${ORIGINAL_YEAR}. v. 1–5. Disponível em: <${CITATION_ORIGIN}>. Acesso em: ${accessDate(accessed)}.`,
      ]);
    case "chicago":
      return render([
        "Ferreira, Anise, ed. ",
        { italic: "Dicionário Digital Grego-Português DDGP" },
        `. Versão 3.2. Elaborado com dados de Anise Ferreira e Maria Celeste Consolin Dezotti (eds.), DDGP (2017–atual), extraídos de Daisi Malhadas, Maria Celeste Consolin Dezotti e Maria Helena de Moura Neves (orgs.), `,
        { italic: "Dicionário grego-português: DGP" },
        ` (Cotia, SP: Ateliê Editorial, ${ORIGINAL_YEAR}). Projeto Aberto em Letras Clássicas Digitais FCLAr/UNESP, ${year}. ${CITATION_ORIGIN}.`,
      ]);
  }
}

/** A date as `YYYY-MM-DD`, the reader's day (their time zone). */
export function isoDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * The entry's key in a BibLaTeX file: « ddgp: » and its address on
 * ddgp.classicas-digitais.net in ASCII.
 */
export function bibKey({ uri }: CitedEntry): string {
  const ascii = uri
    .replace(/[êÊôÔ]/g, char => `${char.normalize("NFD")[0]}:`)
    .normalize("NFD").replace(/\p{M}/gu, "")
    .replace("#", "-")
    .replace(/[^\w:()-]/g, "");
  return `ddgp:${ascii}`;
}

/** A text as a BibLaTeX field's value: LaTeX's special characters escaped. */
const latex = (text: string): string => text.replace(/[\\{}#$%&_^~]/g, (char) => {
  if (char === "\\") return "\\textbackslash{}";
  if (char === "^" || char === "~") return `\\${char}{}`;
  return `\\${char}`;
});

/** The persons of the edition (as in `workCitation`), as BibLaTeX names. */
const EDITOR = "Ferreira, Anise";
const COLLABORATORS = [
  "Dezotti, Maria Celeste Consolin",
  "Malhadas, Daisi",
  "Neves, Maria Helena de Moura",
];

/** The fields of the dictionary itself, in both records (cf. `biblatexEntry`). */
const workFields = (version: string): [string, string][] => [
  ["editor", EDITOR],
  ["editora", COLLABORATORS.join(" and ")],
  ["editoratype", "collaborator"],
  ["edition", "v.3.2"],
  ["date", version],
  ["origdate", "2006/2010"],
  ["publisher", "Projeto Aberto em Letras Clássicas Digitais FCLAr/UNESP"],
  ["location", "Araraquara, SP"],
];

/** A BibLaTeX record: its fields one per line, their names aligned. */
function biblatexRecord(type: string, key: string, fields: [string, string][]): string {
  const width = Math.max(...fields.map(([name]) => name.length));
  return [
    `@${type}{${key},`,
    ...fields.map(([name, value]) => `  ${name.padEnd(width)} = {${value}},`),
    "}",
  ].join("\n");
}

/**
 * The entry as a BibLaTeX record, for LaTeX (biblatex and biber) and reference managers.
 */
export function biblatexEntry(entry: CitedEntry, { version = DATA_VERSION, accessed }: Context): string {
  const homonym = /#(\d+)$/.exec(entry.uri)?.[1];
  return biblatexRecord("inreference", bibKey(entry), [
    ["editor", EDITOR],
    ["title", `${latex(entry.word)}${homonym ? `\\textsuperscript{${homonym}}` : ""}`],
    ["booktitle", "Dicionário Digital Grego-Português DDGP"],
    ...workFields(version),
    ["url", entryUrl(entry)],
    ["urldate", isoDate(accessed)],
    ["langid", "portuguese"],
  ]);
}

/** The dictionary's key in a BibLaTeX file (cf. `biblatexWork`). */
export const WORK_BIB_KEY = "ddgp";

/**
 * The dictionary as a BibLaTeX record (`@book`).
 */
export function biblatexWork({ version = DATA_VERSION, accessed }: Context): string {
  return biblatexRecord("book", WORK_BIB_KEY, [
    ["editor", EDITOR],
    ["title", "Dicionário Digital Grego-Português DDGP"],
    ...workFields(version),
    ["url", CITATION_ORIGIN],
    ["urldate", isoDate(accessed)],
    ["langid", "portuguese"],
  ]);
}

/**
 * The name of a BibLaTeX file, after its record's key, without its colons:
 * `ddgp-logos.bib`, `ddgp.bib`.
 */
export const biblatexFileName = (key: string): string => `${key.replace(":", "-").replaceAll(":", "")}.bib`;

/** A page's metadata for the reference managers (cf. `entryMetadata`). */
type Metadata = { name: string; content: string }[];

/** The dictionary's edition, in both pages' metadata. */
const editionMetadata = (version: string): Metadata => [
  { name: "citation_editor", content: EDITOR },
  { name: "prism.edition", content: "v.3.2" },
  { name: "citation_date", content: version },
  { name: "citation_publisher", content: "Projeto Aberto em Letras Clássicas Digitais FCLAr/UNESP" },
  { name: "eprints.place_of_pub", content: "Araraquara, SP" },
  { name: "citation_language", content: "pt" },
];

/**
 * The metadata of an entry's page for reference managers (Zotero, etc.).
 */
export function entryMetadata(entry: CitedEntry, version: string = DATA_VERSION): Metadata {
  return [
    { name: "z.itemType", content: "dictionaryEntry" },
    { name: "DC.title", content: entry.word },
    { name: "citation_title", content: entry.word },
    { name: "prism.publicationName", content: "Dicionário Digital Grego-Português DDGP" },
    ...editionMetadata(version),
    { name: "citation_public_url", content: entryUrl(entry) },
  ];
}

/**
 * The metadata of the work's main pages for reference managers.
 */
export function workMetadata(version: string = DATA_VERSION): Metadata {
  return [
    { name: "z.itemType", content: "book" },
    { name: "DC.title", content: "Dicionário Digital Grego-Português DDGP" },
    { name: "citation_title", content: "Dicionário Digital Grego-Português DDGP" },
    ...editionMetadata(version),
    { name: "citation_public_url", content: CITATION_ORIGIN },
  ];
}
