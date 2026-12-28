import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { formatGedcomDateValue } from "../../gedcom/gedcomDateSort";
import type { GedcomFact } from "../../gedcom/gedcomFact";
import { gedcomIndividualFacts } from "../../gedcom/gedcomFactMetadata";
import type { GedcomIndividual } from "../../gedcom/gedcomIndividual";
import type { GedcomName } from "../../gedcom/gedcomName";
import type { GedcomSource } from "../../gedcom/gedcomSource";
import { simplify } from "./familysearch-link";

export type ComparisonStatus =
  | "same"
  | "different"
  | "onlyInMyTree"
  | "onlyOnFamilySearch";

export interface ComparisonSide {
  text: string;
  // For a source: its record URL, and in my tree, its xref.
  url?: string;
  sourceXref?: string;
}

/** One row of a person's comparison: a name, their sex, one fact or one
 * source, as it is in my tree and on FamilySearch. */
export interface Comparison {
  label: string;
  status: ComparisonStatus;
  local?: ComparisonSide;
  remote?: ComparisonSide;
}

const monthNames = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

const dateWords: Record<string, string> = {
  ABOUT: "ABT",
  BEFORE: "BEF",
  AFTER: "AFT",
  BETWEEN: "BET",
  CALCULATED: "CAL",
  ESTIMATED: "EST",
};

/** A date value reduced for comparing: upper case, months as three letters,
 * no leading zeros and no full stops, so FamilySearch's "08 January 1986"
 * and "8 JAN 1986" agree. */
export function normalizeDate(value: string): string {
  return value
    .toUpperCase()
    .replace(/\./g, "")
    .split(/\s+/)
    .filter((word) => word !== "")
    .map((word) => {
      if (/^\d+$/.test(word)) return String(Number(word));
      // A month written out or shortened, e.g. "JANUARY" or "SEPT".
      const month =
        word.length >= 3
          ? monthNames.find((name) => name.startsWith(word))
          : undefined;
      if (month !== undefined) return month.slice(0, 3);
      return dateWords[word] ?? word;
    })
    .join(" ");
}

/** A URL reduced for comparing: https, lower-case host without "www.", and
 * no trailing slash or fragment. Undefined for text that isn't a web URL. */
export function normalizeUrl(text: string): string | undefined {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return undefined;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const path = url.pathname.replace(/\/+$/, "");
  return `https://${host}${path}${url.search}`;
}

// Pairs up the items on each side: first those that are the same, then the
// rest in order as differences, and whatever is left over on one side only.
function pairUp<T>(
  label: string,
  locals: T[],
  remotes: T[],
  same: (a: T, b: T) => boolean,
  side: (item: T) => ComparisonSide,
): Comparison[] {
  const rows: Comparison[] = [];
  const unmatchedRemotes = [...remotes];
  const unmatchedLocals: T[] = [];
  for (const local of locals) {
    const index = unmatchedRemotes.findIndex((remote) => same(local, remote));
    const remote = unmatchedRemotes[index];
    if (remote === undefined) {
      unmatchedLocals.push(local);
    } else {
      unmatchedRemotes.splice(index, 1);
      rows.push({
        label,
        status: "same",
        local: side(local),
        remote: side(remote),
      });
    }
  }
  const count = Math.max(unmatchedLocals.length, unmatchedRemotes.length);
  for (let i = 0; i < count; i++) {
    const local = unmatchedLocals[i];
    const remote = unmatchedRemotes[i];
    rows.push({
      label,
      status:
        local === undefined
          ? "onlyOnFamilySearch"
          : remote === undefined
            ? "onlyInMyTree"
            : "different",
      local: local === undefined ? undefined : side(local),
      remote: remote === undefined ? undefined : side(remote),
    });
  }
  return rows;
}

function nameText(name: GedcomName): string {
  return [
    name.prefix,
    name.givenName,
    name.surnamePrefix,
    name.surname,
    name.suffix,
  ]
    .filter((part) => part !== "")
    .join(" ");
}

function compareNames(
  local: GedcomIndividual,
  remote: GedcomIndividual,
): Comparison[] {
  return pairUp(
    "Name",
    local.names,
    remote.names,
    (a, b) => simplify(nameText(a)) === simplify(nameText(b)),
    (name) => ({ text: nameText(name) }),
  );
}

const sexWords: Record<string, string> = {
  M: "Male",
  F: "Female",
  U: "Unknown",
};

function compareSex(
  local: GedcomIndividual,
  remote: GedcomIndividual,
): Comparison[] {
  const localSex = local.sex.sex.toUpperCase();
  const remoteSex = remote.sex.sex.toUpperCase();
  if (localSex === "" && remoteSex === "") return [];
  const side = (sex: string) =>
    sex === "" ? undefined : { text: sexWords[sex] ?? sex };
  return [
    {
      label: "Sex",
      status:
        localSex === remoteSex
          ? "same"
          : localSex === ""
            ? "onlyOnFamilySearch"
            : remoteSex === ""
              ? "onlyInMyTree"
              : "different",
      local: side(localSex),
      remote: side(remoteSex),
    },
  ];
}

// getmyancestors writes a custom event's type URL-encoded, e.g.
// "Discharge+from+Military".
function factType(fact: GedcomFact): string {
  try {
    return decodeURIComponent(fact.type.replace(/\+/g, " "));
  } catch {
    return fact.type;
  }
}

// What a fact is called, e.g. "Birth", or a custom event's type.
function factLabel(fact: GedcomFact): string {
  if ((fact.tag === "EVEN" || fact.tag === "FACT") && fact.type !== "") {
    return factType(fact);
  }
  return gedcomIndividualFacts[fact.tag]?.humanReadableDescription ?? fact.tag;
}

function factText(fact: GedcomFact): string {
  return [formatGedcomDateValue(fact.date.value), fact.place, fact.value]
    .filter((part) => part !== "")
    .join(", ");
}

function sameFact(a: GedcomFact, b: GedcomFact): boolean {
  return (
    normalizeDate(a.date.value) === normalizeDate(b.date.value) &&
    simplify(a.place) === simplify(b.place) &&
    simplify(a.value) === simplify(b.value)
  );
}

function compareFacts(
  local: GedcomIndividual,
  remote: GedcomIndividual,
): Comparison[] {
  // Facts of the same kind (tag, and type for a custom one), in the order
  // the kinds first turn up in my tree and then on FamilySearch.
  const kinds = new Map<
    string,
    { label: string; local: GedcomFact[]; remote: GedcomFact[] }
  >();
  const kindOf = (fact: GedcomFact) => {
    const key = `${fact.tag} ${simplify(factLabel(fact))}`;
    let kind = kinds.get(key);
    if (kind === undefined) {
      kind = { label: factLabel(fact), local: [], remote: [] };
      kinds.set(key, kind);
    }
    return kind;
  };
  for (const fact of local.facts) kindOf(fact).local.push(fact);
  for (const fact of remote.facts) kindOf(fact).remote.push(fact);
  return [...kinds.values()].flatMap((kind) =>
    pairUp(kind.label, kind.local, kind.remote, sameFact, (fact) => ({
      text: factText(fact),
    })),
  );
}

interface CitedSource {
  source: GedcomSource;
  url: string | undefined;
}

// The sources cited for a person, on their names and facts, and for a
// getmyancestors download on the person itself, without repeats.
function citedSources(
  database: GedcomDatabase,
  individual: GedcomIndividual,
  sourceUrl: (source: GedcomSource) => string | undefined,
): CitedSource[] {
  const xrefs = new Set(
    [
      ...individual.names.flatMap((name) => name.citations),
      ...individual.facts.flatMap((fact) => fact.citations),
    ].map((citation) => citation.sourceXref),
  );
  for (const record of individual.unknownRecords) {
    if (record.tag === "SOUR") xrefs.add(record.value);
  }
  return [...xrefs].flatMap((xref) => {
    const source = database.sources[xref];
    return source === undefined ? [] : [{ source, url: sourceUrl(source) }];
  });
}

// In my tree, a source's record URL is a call number on its repository link.
function localSourceUrl(source: GedcomSource): string | undefined {
  return source.repositoryLinks
    .flatMap((link) => link.callNumbers)
    .map(normalizeUrl)
    .find((url) => url !== undefined);
}

// getmyancestors puts a source's record URL in PUBL.
function remoteSourceUrl(source: GedcomSource): string | undefined {
  return source.unknownRecords
    .filter((record) => record.tag === "PUBL")
    .map((record) => normalizeUrl(record.value))
    .find((url) => url !== undefined);
}

function compareSources(
  local: GedcomDatabase,
  localIndividual: GedcomIndividual,
  remote: GedcomDatabase,
  remoteIndividual: GedcomIndividual,
): Comparison[] {
  const localSources = citedSources(local, localIndividual, localSourceUrl);
  const remoteSources = citedSources(remote, remoteIndividual, remoteSourceUrl);
  const side = (cited: CitedSource, inMyTree: boolean): ComparisonSide => ({
    text: cited.source.title || cited.source.abbr || cited.source.xref,
    url: cited.url,
    sourceXref: inMyTree ? cited.source.xref : undefined,
  });
  const rows: Comparison[] = [];
  const unmatched = [...remoteSources];
  for (const cited of localSources) {
    const index =
      cited.url === undefined
        ? -1
        : unmatched.findIndex((other) => other.url === cited.url);
    const match = unmatched[index];
    if (match === undefined) {
      rows.push({
        label: "Source",
        status: "onlyInMyTree",
        local: side(cited, true),
      });
    } else {
      unmatched.splice(index, 1);
      rows.push({
        label: "Source",
        status: "same",
        local: side(cited, true),
        remote: side(match, false),
      });
    }
  }
  for (const cited of unmatched) {
    rows.push({
      label: "Source",
      status: "onlyOnFamilySearch",
      remote: side(cited, false),
    });
  }
  return rows;
}

/** Compares a linked person's names, sex, facts and sources in my tree and
 * in a FamilySearch download. Sources match by their record URL. */
export function compareFamilySearchPerson(
  local: GedcomDatabase,
  localIndividual: GedcomIndividual,
  remote: GedcomDatabase,
  remoteIndividual: GedcomIndividual,
): Comparison[] {
  return [
    ...compareNames(localIndividual, remoteIndividual),
    ...compareSex(localIndividual, remoteIndividual),
    ...compareFacts(localIndividual, remoteIndividual),
    ...compareSources(local, localIndividual, remote, remoteIndividual),
  ];
}
