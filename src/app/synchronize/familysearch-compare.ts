import { monthNames } from "../../gedcom/gedcomDate";
import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import type { GedcomFact } from "../../gedcom/gedcomFact";
import { gedcomIndividualFacts } from "../../gedcom/gedcomFactMetadata";
import type { GedcomIndividual } from "../../gedcom/gedcomIndividual";
import type { GedcomName } from "../../gedcom/gedcomName";
import type { GedcomSourceCitation } from "../../gedcom/gedcomSourceCitation";
import { familySearchPersonIdType } from "../../util/external-identifier-link";

// Compares a FamilySearch download made by getmyancestors
// (https://github.com/Linekio/getmyancestors) with the local tree. The
// download keeps each person's FamilySearch id in `_FSFTID`, cites sources
// only on the person (`1 SOUR`) and puts a source's URL in `PUBL`; its xrefs
// are renumbered on every download, so nothing here relies on them.

export interface LinkedPerson {
  personId: string;
  local: GedcomIndividual;
  remote: GedcomIndividual;
}

export interface FamilySearchMatch {
  linked: LinkedPerson[];
  // In the download, but no local person has its FamilySearch id.
  onlyOnFamilySearch: { personId: string; remote: GedcomIndividual }[];
  // Linked to FamilySearch locally, but not in this download.
  notInDownload: { personId: string; local: GedcomIndividual }[];
}

/** The FamilySearch id getmyancestors wrote for a downloaded person. */
export function downloadedPersonId(
  individual: GedcomIndividual,
): string | undefined {
  return individual.unknownRecords.find((record) => record.tag === "_FSFTID")
    ?.value;
}

/** The FamilySearch ids in a local person's EXIDs. */
export function localPersonIds(individual: GedcomIndividual): string[] {
  return individual.externalIdentifiers
    .filter((exid) => exid.type === familySearchPersonIdType)
    .map((exid) => exid.id);
}

export function matchFamilySearchPeople(
  local: GedcomDatabase,
  remote: GedcomDatabase,
): FamilySearchMatch {
  const localById = new Map<string, GedcomIndividual>();
  for (const individual of Object.values(local.individuals)) {
    for (const personId of localPersonIds(individual)) {
      if (!localById.has(personId)) localById.set(personId, individual);
    }
  }

  const match: FamilySearchMatch = {
    linked: [],
    onlyOnFamilySearch: [],
    notInDownload: [],
  };
  const downloadedIds = new Set<string>();
  for (const remoteIndividual of Object.values(remote.individuals)) {
    const personId = downloadedPersonId(remoteIndividual);
    if (personId === undefined) continue;
    downloadedIds.add(personId);
    const localIndividual = localById.get(personId);
    if (localIndividual === undefined) {
      match.onlyOnFamilySearch.push({ personId, remote: remoteIndividual });
    } else {
      match.linked.push({
        personId,
        local: localIndividual,
        remote: remoteIndividual,
      });
    }
  }
  for (const [personId, localIndividual] of localById) {
    if (!downloadedIds.has(personId)) {
      match.notInDownload.push({ personId, local: localIndividual });
    }
  }
  return match;
}

export type ComparisonStatus = "same" | "different" | "mine" | "theirs";

export interface ComparisonRow {
  label: string;
  mine: string;
  theirs: string;
  mineUrl?: string;
  theirsUrl?: string;
  status: ComparisonStatus;
}

interface Item {
  // Items are only paired within a group, e.g. two births.
  group: string;
  // Paired items with equal keys are the same.
  key: string;
  label: string;
  text: string;
  url?: string;
}

/** Each difference between a local person and their FamilySearch download:
 * names, sex, facts and cited sources, in that order. */
export function comparePerson(
  local: GedcomDatabase,
  localIndividual: GedcomIndividual,
  remote: GedcomDatabase,
  remoteIndividual: GedcomIndividual,
): ComparisonRow[] {
  return [
    ...pairItems(
      localIndividual.names.map(nameItem),
      remoteIndividual.names.map(nameItem),
    ),
    ...pairItems(sexItems(localIndividual), sexItems(remoteIndividual)),
    ...pairItems(
      localIndividual.facts.map(factItem),
      remoteIndividual.facts.map(factItem),
    ),
    ...pairItems(
      localSourceItems(local, localIndividual),
      remoteSourceItems(remote, remoteIndividual),
    ),
  ];
}

export function countDifferences(rows: ComparisonRow[]): number {
  return rows.filter((row) => row.status !== "same").length;
}

function pairItems(mine: Item[], theirs: Item[]): ComparisonRow[] {
  const groups = [...new Set([...mine, ...theirs].map((item) => item.group))];
  return groups.flatMap((group) => {
    const myItems = mine.filter((item) => item.group === group);
    const theirItems = theirs.filter((item) => item.group === group);
    const rows: ComparisonRow[] = [];

    for (const myItem of [...myItems]) {
      const index = theirItems.findIndex((item) => item.key === myItem.key);
      const theirItem = theirItems[index];
      if (theirItem === undefined) continue;
      myItems.splice(myItems.indexOf(myItem), 1);
      theirItems.splice(index, 1);
      rows.push(row(myItem, theirItem, "same"));
    }
    for (let i = 0; i < Math.max(myItems.length, theirItems.length); i++) {
      const myItem = myItems[i];
      const theirItem = theirItems[i];
      rows.push(
        row(
          myItem,
          theirItem,
          myItem === undefined
            ? "theirs"
            : theirItem === undefined
              ? "mine"
              : "different",
        ),
      );
    }
    return rows;
  });
}

function row(
  mine: Item | undefined,
  theirs: Item | undefined,
  status: ComparisonStatus,
): ComparisonRow {
  return {
    label: mine?.label ?? theirs?.label ?? "",
    mine: mine?.text ?? "",
    theirs: theirs?.text ?? "",
    mineUrl: mine?.url,
    theirsUrl: theirs?.url,
    status,
  };
}

function nameItem(name: GedcomName): Item {
  const text = [
    name.prefix,
    name.givenName,
    name.surnamePrefix,
    name.surname,
    name.suffix,
  ]
    .filter((part) => part !== "")
    .join(" ");
  return { group: "NAME", key: normalizeText(text), label: "Name", text };
}

function sexItems(individual: GedcomIndividual): Item[] {
  const sex = individual.sex.sex;
  return sex === ""
    ? []
    : [{ group: "SEX", key: sex.toUpperCase(), label: "Sex", text: sex }];
}

// getmyancestors writes some standard events as EVEN with a TYPE, so they're
// compared as the standard tag.
const eventTypeTags: Record<string, string> = {
  baptism: "BAPM",
  burial: "BURI",
  census: "CENS",
  christening: "CHR",
  cremation: "CREM",
  emigration: "EMIG",
  graduation: "GRAD",
  immigration: "IMMI",
  naturalization: "NATU",
  occupation: "OCCU",
  probate: "PROB",
  residence: "RESI",
  retirement: "RETI",
  will: "WILL",
};

function factItem(fact: GedcomFact): Item {
  // getmyancestors URL-encodes custom event types, e.g.
  // "Discharge+from+Military".
  const type = fact.type.replace(/\+/g, " ");
  const tag =
    fact.tag === "EVEN"
      ? (eventTypeTags[type.toLowerCase()] ?? "EVEN")
      : fact.tag;
  const group = tag === "EVEN" ? `EVEN ${type.toLowerCase()}` : tag;
  const label =
    tag === "EVEN"
      ? type || "Event"
      : (gedcomIndividualFacts[tag]?.humanReadableDescription ?? tag);
  const text = [fact.value, fact.date.value, fact.place]
    .filter((part) => part !== "")
    .join(", ");
  return {
    group,
    key: [
      normalizeText(fact.value),
      normalizeDate(fact.date.value),
      normalizeText(fact.place),
    ].join("|"),
    label,
    text,
  };
}

function individualCitations(
  individual: GedcomIndividual,
): GedcomSourceCitation[] {
  return [
    ...individual.names.flatMap((name) => name.citations),
    ...individual.sex.citations,
    ...individual.facts.flatMap((fact) => fact.citations),
  ];
}

// A local source's URL is a call number on one of its repository links.
function localSourceItems(
  database: GedcomDatabase,
  individual: GedcomIndividual,
): Item[] {
  return uniqueByKey(
    individualCitations(individual).flatMap((citation) => {
      const source = database.sources[citation.sourceXref];
      if (source === undefined) return [];
      return source.repositoryLinks
        .flatMap((link) => link.callNumbers)
        .flatMap((callNumber) => sourceItem(callNumber, source.title));
    }),
  );
}

function remoteSourceItems(
  database: GedcomDatabase,
  individual: GedcomIndividual,
): Item[] {
  return uniqueByKey(
    individual.unknownRecords
      .filter((record) => record.tag === "SOUR")
      .flatMap((record) => {
        const source = database.sources[record.value];
        const url = source?.unknownRecords.find(
          (child) => child.tag === "PUBL",
        )?.value;
        return source === undefined || url === undefined
          ? []
          : sourceItem(url, source.title);
      }),
  );
}

function sourceItem(url: string, title: string): Item[] {
  const key = normalizeRecordUrl(url);
  return key === undefined
    ? []
    : [{ group: key, key, label: "Source", text: title || url, url }];
}

function uniqueByKey(items: Item[]): Item[] {
  return [...new Map(items.map((item) => [item.key, item])).values()];
}

/** A record URL reduced to what identifies it, so that e.g.
 * https://www.familysearch.org/ark:/61903/1:1:KTJT-2Q1 and
 * http://familysearch.org/ark:/61903/1:1:KTJT-2Q1/ match. Undefined for
 * anything that isn't a web URL. */
export function normalizeRecordUrl(text: string): string | undefined {
  const url = URL.parse(text.trim());
  if (url === null || (url.protocol !== "https:" && url.protocol !== "http:")) {
    return undefined;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  return `${host}${url.pathname.replace(/\/+$/, "")}${url.search}`;
}

function normalizeText(text: string): string {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}

const dateWords: Record<string, string> = {
  ABOUT: "ABT",
  CIRCA: "ABT",
  CA: "ABT",
  BEFORE: "BEF",
  AFTER: "AFT",
  BETWEEN: "BET",
};

/** A date reduced so that FamilySearch's free text and GEDCOM dates written
 * the same way compare equal, e.g. "08 January 1986" and "8 JAN 1986". */
export function normalizeDate(value: string): string {
  return value
    .toUpperCase()
    .replace(/\s*[-‐‑‒–—]\s*/g, " - ")
    .split(/[\s,.]+/)
    .filter((token) => token !== "")
    .map((token) => {
      const month = token.slice(0, 3);
      if (/^[A-Z]{3,}$/.test(token) && monthNames.includes(month)) {
        return month;
      }
      if (/^\d+$/.test(token)) return String(parseInt(token, 10));
      return dateWords[token] ?? token;
    })
    .join(" ");
}
