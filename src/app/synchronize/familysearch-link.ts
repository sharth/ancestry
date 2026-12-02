import { produce } from "immer";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomExternalIdentifier } from "../../gedcom/gedcomExternalIdentifier";
import type { GedcomIndividual } from "../../gedcom/gedcomIndividual";
import { familySearchPersonIdType } from "../../util/external-identifier-link";

// Links the local tree to a FamilySearch download made by getmyancestors
// (https://github.com/Linekio/getmyancestors). The download keeps each
// person's FamilySearch id in `_FSFTID`; its xrefs are renumbered on every
// download, so nothing here keeps them beyond one comparison.
//
// People already linked by EXID are the starting points. From each linked
// pair, their parents, spouses and children are paired up on both sides,
// and each new pair is walked in turn, so links spread to grandparents,
// aunts and so on, as far as the download goes.

export type Relation = "parent" | "spouse" | "child";

/** How a person was reached: e.g. the parent of `ofXref`. */
export interface Reached {
  relation: Relation;
  // The local xref of the linked or suggested person this one is a
  // relative of.
  ofXref: string;
}

export interface LinkSuggestion extends Reached {
  localXref: string;
  remoteXref: string;
  personId: string;
}

export interface FamilySearchLinks {
  // Local xref to FamilySearch id, for people whose EXID is in the download.
  linked: { localXref: string; personId: string }[];
  // Relatives matched up on both sides, with no EXID yet.
  suggestions: LinkSuggestion[];
  // Downloaded people with no local match. `reached` is unset for someone
  // who isn't a relative of anyone linked.
  onlyOnFamilySearch: {
    remoteXref: string;
    personId: string;
    reached?: Reached;
  }[];
  // Relatives of linked people with no match in the download. They may not
  // be on FamilySearch, or the download may not have included them.
  onlyInMyTree: ({ localXref: string } & Reached)[];
  // Local people with a FamilySearch EXID that isn't in the download.
  notInDownload: { localXref: string; personId: string }[];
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

function relativesOf(
  database: GedcomDatabase,
  xref: string,
  relation: Relation,
): GedcomIndividual[] {
  const individual = database.individuals[xref];
  if (individual === undefined) return [];
  const xrefs =
    relation === "parent"
      ? individual.childOfFamilyXrefs.flatMap((familyXref) => {
          const family = database.families[familyXref];
          return family ? [family.husbandXref, family.wifeXref] : [];
        })
      : individual.parentOfFamilyXrefs.flatMap((familyXref) => {
          const family = database.families[familyXref];
          if (family === undefined) return [];
          return relation === "child"
            ? family.childXrefs
            : [family.husbandXref, family.wifeXref].filter(
                (spouseXref) => spouseXref !== xref,
              );
        });
  return [...new Set(xrefs)].flatMap(
    (relativeXref) => database.individuals[relativeXref] ?? [],
  );
}

function simplify(text: string): string {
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
    const personId = downloadedPersonId(individual);
    if (personId !== undefined) remoteById.set(personId, individual.xref);
  }

  // Pairs found so far, both ways.
  const localToRemote = new Map<string, string>();
  const remoteToLocal = new Map<string, string>();
  // Local people linked to a FamilySearch id outside the download, who
  // mustn't be paired with anyone in it.
  const linkedElsewhere = new Set<string>();

  const links: FamilySearchLinks = {
    linked: [],
    suggestions: [],
    onlyOnFamilySearch: [],
    onlyInMyTree: [],
    notInDownload: [],
  };

  for (const individual of Object.values(local.individuals)) {
    for (const personId of localPersonIds(individual)) {
      const remoteXref = remoteById.get(personId);
      if (remoteXref === undefined) {
        links.notInDownload.push({ localXref: individual.xref, personId });
        linkedElsewhere.add(individual.xref);
      } else if (
        !localToRemote.has(individual.xref) &&
        !remoteToLocal.has(remoteXref)
      ) {
        localToRemote.set(individual.xref, remoteXref);
        remoteToLocal.set(remoteXref, individual.xref);
        links.linked.push({ localXref: individual.xref, personId });
      }
    }
  }
  for (const xref of localToRemote.keys()) linkedElsewhere.delete(xref);

  const remoteReached = new Map<string, Reached>();
  const localReached = new Map<string, Reached>();

  const queue = [...localToRemote];
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    const [localXref, remoteXref] = next;
    for (const relation of relations) {
      const reached = { relation, ofXref: localXref };
      const localRelatives = relativesOf(local, localXref, relation).filter(
        ({ xref }) => !localToRemote.has(xref) && !linkedElsewhere.has(xref),
      );
      const remoteRelatives = relativesOf(remote, remoteXref, relation).filter(
        ({ xref }) => !remoteToLocal.has(xref),
      );
      for (const { xref } of localRelatives) {
        if (!localReached.has(xref)) localReached.set(xref, reached);
      }
      for (const { xref } of remoteRelatives) {
        if (!remoteReached.has(xref)) remoteReached.set(xref, reached);
      }

      for (const [localRelative, remoteRelative] of pairRelatives(
        localRelatives,
        remoteRelatives,
      )) {
        const personId = downloadedPersonId(remoteRelative);
        if (personId === undefined) continue;
        localToRemote.set(localRelative.xref, remoteRelative.xref);
        remoteToLocal.set(remoteRelative.xref, localRelative.xref);
        links.suggestions.push({
          localXref: localRelative.xref,
          remoteXref: remoteRelative.xref,
          personId,
          ...reached,
        });
        queue.push([localRelative.xref, remoteRelative.xref]);
      }
    }
  }

  for (const individual of Object.values(remote.individuals)) {
    const personId = downloadedPersonId(individual);
    if (personId === undefined || remoteToLocal.has(individual.xref)) continue;
    links.onlyOnFamilySearch.push({
      remoteXref: individual.xref,
      personId,
      reached: remoteReached.get(individual.xref),
    });
  }
  for (const [localXref, reached] of localReached) {
    if (!localToRemote.has(localXref)) {
      links.onlyInMyTree.push({ localXref, ...reached });
    }
  }
  return links;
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
  suggestions: Pick<LinkSuggestion, "localXref" | "personId">[],
): GedcomDatabase {
  return produce(database, (draft) => {
    for (const { localXref, personId } of suggestions) {
      const individual = draft.individuals[localXref];
      if (individual === undefined) continue;
      if (localPersonIds(individual).includes(personId)) continue;
      individual.externalIdentifiers.push(
        newGedcomExternalIdentifier({
          id: personId,
          type: familySearchPersonIdType,
        }),
      );
    }
  });
}
