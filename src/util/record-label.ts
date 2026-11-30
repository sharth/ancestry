import type { TabInformation } from "../app/gedcom-editor/gedcom-editor-interface";
import type { GedcomDatabase } from "../gedcom/gedcomDatabase";
import { fullname } from "../gedcom/gedcomIndividual";
import { sortBy } from "./sort-by";

/**
 * The record's own name: an individual's first name, a family's spouses,
 * a source's abbreviation or title, and so on. Empty if it has none, or
 * isn't in the database.
 */
export function recordName(
  database: GedcomDatabase,
  { type, xref }: TabInformation,
): string {
  switch (type) {
    case "INDI": {
      const individual = database.individuals[xref];
      return individual ? fullname(individual) : "";
    }
    case "FAM": {
      const family = database.families[xref];
      if (!family) return "";
      return [family.husbandXref, family.wifeXref]
        .map((spouseXref) =>
          recordName(database, { type: "INDI", xref: spouseXref }),
        )
        .filter((name) => name !== "")
        .join(" & ");
    }
    case "SOUR": {
      const source = database.sources[xref];
      return source?.abbr || source?.title || "";
    }
    case "REPO":
      return database.repositories[xref]?.name ?? "";
    case "OBJE": {
      const multimedia = database.multimedias[xref];
      return multimedia?.title || multimedia?.filePath || "";
    }
    case "SUBM":
      return database.submitters[xref]?.name ?? "";
  }
}

const typeNames = {
  INDI: "Individual",
  FAM: "Family",
  SOUR: "Source",
  REPO: "Repository",
  OBJE: "Multimedia",
  SUBM: "Submitter",
} as const satisfies Record<TabInformation["type"], string>;

/** The record's name, or its type and xref (e.g. "Family @F1@") if it has none. */
export function recordLabel(
  database: GedcomDatabase,
  tab: TabInformation,
): string {
  return recordName(database, tab) || `${typeNames[tab.type]} ${tab.xref}`;
}

const databaseKeys = {
  INDI: "individuals",
  FAM: "families",
  SOUR: "sources",
  REPO: "repositories",
  OBJE: "multimedias",
  SUBM: "submitters",
} as const satisfies Record<TabInformation["type"], keyof GedcomDatabase>;

/**
 * A picker option for each record of the type: its name and xref, or just
 * its label if it has no name.
 */
export function recordOptions(
  database: GedcomDatabase,
  type: TabInformation["type"],
): { xref: string; label: string }[] {
  return Object.keys(database[databaseKeys[type]]).map((xref) => {
    const name = recordName(database, { type, xref });
    return {
      xref,
      label: name ? `${name} (${xref})` : recordLabel(database, { type, xref }),
    };
  });
}

/** Each record of the type with its label, sorted by that label. */
export function labelledRecords(
  database: GedcomDatabase,
  type: TabInformation["type"],
): { xref: string; label: string }[] {
  return sortBy(
    Object.keys(database[databaseKeys[type]]).map((xref) => ({
      xref,
      label: recordLabel(database, { type, xref }),
    })),
    (record) => record.label,
  );
}
