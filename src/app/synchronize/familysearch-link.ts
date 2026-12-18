import { produce } from "immer";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomExternalIdentifier } from "../../gedcom/gedcomExternalIdentifier";
import type { GedcomIndividual } from "../../gedcom/gedcomIndividual";
import { familySearchPersonIdType } from "../../util/external-identifier-link";
import { familySearchPersonIds } from "../../util/familysearch-person-ids";

// Links the local tree to a FamilySearch download made by getmyancestors
// (https://github.com/Linekio/getmyancestors). The download keeps each
// person's FamilySearch id in `_FSFTID`; its xrefs are renumbered on every
// download, so nothing here keeps them beyond one comparison.
//
// For each person already linked by their one FamilySearch id, their
// parents, spouses and children are compared with the same person's family
// on FamilySearch: which relatives are linked too, which look like the same
// person but have no EXID yet, and which are on only one side.

export type Relation = "parent" | "spouse" | "child";

/** How one relative of a linked person compares across the two trees. */
export type RelativeMatch = { relation: Relation } &
  // Linked on both sides by the same FamilySearch id.
  (
    | {
        status: "linked";
        localXref: string;
        remoteXref: string;
        personId: string;
      }
    // Looks like the same person, but has no FamilySearch id in my tree.
    | {
        status: "suggested";
        localXref: string;
        remoteXref: string;
        personId: string;
      }
    // Has a FamilySearch id in my tree, but FamilySearch doesn't have that
    // person as this relative. `replacement` is the FamilySearch relative
    // they look like, whose id would link them instead.
    | {
        status: "linkedElsewhere";
        localXref: string;
        personIds: string[];
        replacement?: { remoteXref: string; personId: string };
      }
    // On FamilySearch only. `localXref` is set when someone in my tree has
    // their id, but isn't this relative there.
    | {
        status: "onlyOnFamilySearch";
        remoteXref: string;
        personId: string;
        localXref?: string;
      }
    // In my tree only, with no match on FamilySearch.
    | { status: "onlyInMyTree"; localXref: string }
  );

export interface LinkedPerson {
  localXref: string;
  remoteXref: string;
  personId: string;
  relatives: RelativeMatch[];
}

export interface FamilySearchLinks {
  // People whose one FamilySearch id is in the download, with their family.
  linked: LinkedPerson[];
  // Local people whose one FamilySearch id isn't in the download.
  notInDownload: { localXref: string; personId: string }[];
}

// The xrefs of the person's relatives of one kind, found through their
// families: parents are the husband and wife of each family they are a child
// in; spouses and children come from each family they are a parent in.
function relativeXrefsOf(
  database: GedcomDatabase,
  individual: GedcomIndividual,
  relation: Relation,
): string[] {
  switch (relation) {
    case "parent":
      return individual.childOfFamilyXrefs.flatMap((familyXref) => {
        const family = database.families[familyXref];
        return family ? [family.husbandXref, family.wifeXref] : [];
      });
    case "spouse":
      return individual.parentOfFamilyXrefs.flatMap((familyXref) => {
        const family = database.families[familyXref];
        return family
          ? [family.husbandXref, family.wifeXref].filter(
              (spouseXref) => spouseXref !== individual.xref,
            )
          : [];
      });
    case "child":
      return individual.parentOfFamilyXrefs.flatMap(
        (familyXref) => database.families[familyXref]?.childXrefs ?? [],
      );
  }
}

// The person's relatives of one kind, as individuals.
function relativesOf(
  database: GedcomDatabase,
  xref: string,
  relation: Relation,
): GedcomIndividual[] {
  const individual = database.individuals[xref];
  if (individual === undefined) return [];
  const xrefs = relativeXrefsOf(database, individual, relation);
  // Someone can turn up twice (the same parents in two FAMC families), and
  // an xref can be empty (a family with no wife) or point at no one, so
  // drop repeats and keep only the xrefs that name an individual.
  return [...new Set(xrefs)].flatMap(
    (relativeXref) => database.individuals[relativeXref] ?? [],
  );
}

// Text reduced for comparing names: accents removed ("é" to "e"), lower
// case, and punctuation and runs of spaces turned into single spaces.
export function simplify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// How closely two people's first names agree: 3 for the same given names
// and surname, 2 for the same first given name and surname, 1 for the same
// first given name, 0 otherwise.
function nameScore(a: GedcomIndividual, b: GedcomIndividual): number {
  const aName = a.names[0];
  const bName = b.names[0];
  if (aName === undefined || bName === undefined) return 0;
  const aGiven = simplify(aName.givenName);
  const bGiven = simplify(bName.givenName);
  const sameSurname = simplify(aName.surname) === simplify(bName.surname);
  const sameFirst =
    aGiven !== "" && aGiven.split(" ")[0] === bGiven.split(" ")[0];
  if (sameFirst && sameSurname && aGiven === bGiven) return 3;
  if (sameFirst && sameSurname) return 2;
  return sameFirst ? 1 : 0;
}

function sexesAgree(a: GedcomIndividual, b: GedcomIndividual): boolean {
  const aSex = a.sex.sex.toUpperCase();
  const bSex = b.sex.sex.toUpperCase();
  return aSex === "" || bSex === "" || aSex === bSex;
}

const relations: Relation[] = ["parent", "spouse", "child"];

export function linkFamilySearchPeople(
  local: GedcomDatabase,
  remote: GedcomDatabase,
): FamilySearchLinks {
  const remoteById = new Map<string, string>();
  for (const individual of Object.values(remote.individuals)) {
    for (const personId of familySearchPersonIds(individual)) {
      remoteById.set(personId, individual.xref);
    }
  }
  const localById = new Map<string, string>();
  for (const individual of Object.values(local.individuals)) {
    for (const personId of familySearchPersonIds(individual)) {
      localById.set(personId, individual.xref);
    }
  }

  const links: FamilySearchLinks = { linked: [], notInDownload: [] };
  for (const individual of Object.values(local.individuals)) {
    // Someone with more than one id is left for the user to sort out first.
    const personIds = familySearchPersonIds(individual);
    const [personId] = personIds;
    if (personId === undefined || personIds.length > 1) continue;
    const remoteXref = remoteById.get(personId);
    if (remoteXref === undefined) {
      links.notInDownload.push({ localXref: individual.xref, personId });
      continue;
    }
    links.linked.push({
      localXref: individual.xref,
      remoteXref,
      personId,
      relatives: relations.flatMap((relation) =>
        matchRelatives(
          relation,
          relativesOf(local, individual.xref, relation),
          relativesOf(remote, remoteXref, relation),
          localById,
        ),
      ),
    });
  }
  return links;
}

// Compares one linked person's relatives of one kind, e.g. their parents,
// in my tree and on FamilySearch.
function matchRelatives(
  relation: Relation,
  localRelatives: GedcomIndividual[],
  remoteRelatives: GedcomIndividual[],
  localById: Map<string, string>,
): RelativeMatch[] {
  const matches: RelativeMatch[] = [];
  const remoteLeft = new Set(remoteRelatives);
  const localWithoutIds: GedcomIndividual[] = [];
  const linkedElsewhere: GedcomIndividual[] = [];

  // Relatives with a FamilySearch id in my tree are matched by that id.
  for (const localRelative of localRelatives) {
    const personIds = familySearchPersonIds(localRelative);
    if (personIds.length === 0) {
      localWithoutIds.push(localRelative);
      continue;
    }
    const remoteRelative = [...remoteLeft].find((candidate) =>
      familySearchPersonIds(candidate).some((id) => personIds.includes(id)),
    );
    if (remoteRelative === undefined) {
      linkedElsewhere.push(localRelative);
      continue;
    }
    remoteLeft.delete(remoteRelative);
    matches.push({
      relation,
      status: "linked",
      localXref: localRelative.xref,
      remoteXref: remoteRelative.xref,
      personId: familySearchPersonIds(remoteRelative)[0] ?? "",
    });
  }

  // The rest are paired by name and sex: a relative with no id gets a
  // suggested one, and a relative whose id FamilySearch doesn't have here
  // gets the id that would replace it. A FamilySearch relative whose id
  // someone else in my tree already has can't be paired with another person.
  const pairable = [...remoteLeft].filter(
    (remoteRelative) =>
      !familySearchPersonIds(remoteRelative).some((id) => localById.has(id)),
  );
  const paired = new Map(
    pairRelatives([...localWithoutIds, ...linkedElsewhere], pairable).flatMap(
      ([localRelative, remoteRelative]) => {
        const personId = familySearchPersonIds(remoteRelative)[0];
        if (personId === undefined) return [];
        remoteLeft.delete(remoteRelative);
        return [
          [localRelative, { remoteXref: remoteRelative.xref, personId }],
        ] as const;
      },
    ),
  );

  for (const localRelative of linkedElsewhere) {
    matches.push({
      relation,
      status: "linkedElsewhere",
      localXref: localRelative.xref,
      personIds: familySearchPersonIds(localRelative),
      replacement: paired.get(localRelative),
    });
  }
  for (const localRelative of localWithoutIds) {
    const remote = paired.get(localRelative);
    matches.push(
      remote === undefined
        ? { relation, status: "onlyInMyTree", localXref: localRelative.xref }
        : {
            relation,
            status: "suggested",
            localXref: localRelative.xref,
            ...remote,
          },
    );
  }
  for (const remoteRelative of remoteLeft) {
    const personId = familySearchPersonIds(remoteRelative)[0];
    if (personId === undefined) continue;
    matches.push({
      relation,
      status: "onlyOnFamilySearch",
      remoteXref: remoteRelative.xref,
      personId,
      localXref: localById.get(personId),
    });
  }
  return matches;
}

// Pairs up one linked couple's relatives of one kind, e.g. the parents on
// each side. A pair needs agreeing sexes, and either the same first given
// name and surname, or to be each other's only possible match (a father
// whose name is spelled differently on each side is still the father).
function pairRelatives(
  localRelatives: GedcomIndividual[],
  remoteRelatives: GedcomIndividual[],
): [GedcomIndividual, GedcomIndividual][] {
  const pairs: [GedcomIndividual, GedcomIndividual][] = [];
  const unpairedLocal = new Set(localRelatives);
  for (const remoteRelative of remoteRelatives) {
    const options = [...unpairedLocal].filter((localRelative) =>
      sexesAgree(localRelative, remoteRelative),
    );
    const scored = options
      .map((localRelative) => ({
        localRelative,
        score: nameScore(localRelative, remoteRelative),
      }))
      .sort((a, b) => b.score - a.score);
    const best = scored[0];
    if (best === undefined) continue;
    const uniqueBest = scored[1]?.score !== best.score;
    const onlyOption =
      options.length === 1 &&
      remoteRelatives.filter((other) => sexesAgree(best.localRelative, other))
        .length === 1;
    if ((best.score >= 2 && uniqueBest) || onlyOption) {
      pairs.push([best.localRelative, remoteRelative]);
      unpairedLocal.delete(best.localRelative);
    }
  }
  return pairs;
}

/** Adds the suggested FamilySearch EXIDs. Pure: returns a new database. */
export function applyLinkSuggestions(
  database: GedcomDatabase,
  suggestions: { localXref: string; personId: string }[],
): GedcomDatabase {
  return produce(database, (draft) => {
    for (const { localXref, personId } of suggestions) {
      const individual = draft.individuals[localXref];
      if (individual === undefined) continue;
      if (familySearchPersonIds(individual).includes(personId)) continue;
      individual.externalIdentifiers.push(
        newGedcomExternalIdentifier({
          id: personId,
          type: familySearchPersonIdType,
        }),
      );
    }
  });
}

/** Replaces a person's FamilySearch ids (EXIDs and `_FSFTID`s) with one
 * FamilySearch EXID. Pure: returns a new database. */
export function replaceFamilySearchId(
  database: GedcomDatabase,
  localXref: string,
  personId: string,
): GedcomDatabase {
  return produce(database, (draft) => {
    const individual = draft.individuals[localXref];
    if (individual === undefined) return;
    individual.externalIdentifiers = individual.externalIdentifiers.filter(
      (exid) => exid.type !== familySearchPersonIdType,
    );
    individual.unknownRecords = individual.unknownRecords.filter(
      (record) => record.tag !== "_FSFTID",
    );
    individual.externalIdentifiers.push(
      newGedcomExternalIdentifier({
        id: personId,
        type: familySearchPersonIdType,
      }),
    );
  });
}
