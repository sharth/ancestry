import type { GedcomFamily } from "../../gedcom/gedcomFamily";
import type { GedcomIndividual } from "../../gedcom/gedcomIndividual";

/** The individuals a family's HUSB/WIFE/CHIL point at. */
export interface FamilyMembers {
  spouseXrefs: string[];
  childXrefs: string[];
}

export function familyMembers(
  family: Pick<GedcomFamily, "husbandXref" | "wifeXref" | "childXrefs">,
): FamilyMembers {
  return {
    spouseXrefs: [family.husbandXref, family.wifeXref],
    childXrefs: family.childXrefs,
  };
}

/** The members of `members` that aren't also in `other`. */
export function familyMembersNotIn(
  members: FamilyMembers,
  other: FamilyMembers,
): FamilyMembers {
  return {
    spouseXrefs: members.spouseXrefs.filter(
      (xref) => !other.spouseXrefs.includes(xref),
    ),
    childXrefs: members.childXrefs.filter(
      (xref) => !other.childXrefs.includes(xref),
    ),
  };
}

/**
 * Adds the family to (or removes it from) the members' FAMS/FAMC, which
 * mirror the family's HUSB/WIFE/CHIL. Meant for an immer draft; `individual`
 * looks a member up, and members it can't find are skipped.
 */
export function linkFamilyMembers(
  individual: (
    xref: string,
  ) =>
    | Pick<GedcomIndividual, "parentOfFamilyXrefs" | "childOfFamilyXrefs">
    | undefined,
  familyXref: string,
  { spouseXrefs, childXrefs }: FamilyMembers,
  linked: boolean,
): void {
  const relink = (familyXrefs: string[]) =>
    linked
      ? familyXrefs.includes(familyXref)
        ? familyXrefs
        : [...familyXrefs, familyXref]
      : familyXrefs.filter((x) => x !== familyXref);
  for (const xref of spouseXrefs) {
    const spouse = individual(xref);
    if (spouse) spouse.parentOfFamilyXrefs = relink(spouse.parentOfFamilyXrefs);
  }
  for (const xref of childXrefs) {
    const child = individual(xref);
    if (child) child.childOfFamilyXrefs = relink(child.childOfFamilyXrefs);
  }
}
