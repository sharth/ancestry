import type { GedcomIndividual } from "../gedcom/gedcomIndividual";
import { familySearchPersonIdType } from "./external-identifier-link";

/** A person's FamilySearch ids, from their FamilySearch EXIDs and their
 * `_FSFTID`s (written by RootsMagic and getmyancestors), without repeats. */
export function familySearchPersonIds(individual: GedcomIndividual): string[] {
  return [
    ...new Set([
      ...individual.externalIdentifiers
        .filter((exid) => exid.type === familySearchPersonIdType)
        .map((exid) => exid.id),
      ...individual.unknownRecords
        .filter((record) => record.tag === "_FSFTID")
        .map((record) => record.value),
    ]),
  ];
}
