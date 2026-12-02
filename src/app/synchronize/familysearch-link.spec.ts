import { describe, expect, it } from "vitest";

import { parseDownloadedTree } from "../../database/synchronize.service";
import { parseGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { parseGedcomRecords } from "../../gedcom/gedcomRecord";
import {
  applyLinkSuggestions,
  linkFamilySearchPeople,
} from "./familysearch-link";

function person(xref: string, given: string, surname: string, sex: string) {
  return [
    `0 ${xref} INDI`,
    `1 NAME ${given} /${surname}/`,
    `2 GIVN ${given}`,
    `2 SURN ${surname}`,
    `1 SEX ${sex}`,
  ];
}

function exid(id: string) {
  return [
    `1 EXID ${id}`,
    "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
  ];
}

// John is linked. His father Robert, mother Mary, sister Sue, grandfather
// William and aunt Ann aren't yet. Kate is linked to someone who isn't in
// the download.
const local = parseGedcomDatabase(
  parseGedcomRecords(
    [
      "0 HEAD",
      ...person("@I1@", "John", "Doe", "M"),
      ...exid("AAAA-111"),
      "1 FAMC @F1@",
      ...person("@I2@", "Robert", "Doe", "M"),
      "1 FAMS @F1@",
      "1 FAMC @F2@",
      ...person("@I3@", "Mary", "Smith", "F"),
      "1 FAMS @F1@",
      ...person("@I4@", "Sue", "Doe", "F"),
      "1 FAMC @F1@",
      ...person("@I5@", "William", "Doe", "M"),
      "1 FAMS @F2@",
      ...person("@I6@", "Ann", "Doe", "F"),
      "1 FAMC @F2@",
      ...person("@I7@", "Kate", "Doe", "F"),
      ...exid("ZZZZ-999"),
      "0 @F1@ FAM",
      "1 HUSB @I2@",
      "1 WIFE @I3@",
      "1 CHIL @I1@",
      "1 CHIL @I4@",
      "0 @F2@ FAM",
      "1 HUSB @I5@",
      "1 CHIL @I2@",
      "1 CHIL @I6@",
      "0 TRLR",
    ].join("\n"),
  ),
);

// As getmyancestors writes it: renumbered xrefs, ids in `_FSFTID`, names
// with no GIVN or SURN. The father is "Bob" here, and the grandmother Jane
// isn't in the local tree.
const remote = parseDownloadedTree(
  [
    "0 HEAD",
    "1 DATE 02 Dec 2026",
    "0 @I1@ INDI",
    "1 NAME John /Doe/",
    "1 SEX M",
    "1 FAMC @F1@",
    "1 _FSFTID AAAA-111",
    "0 @I2@ INDI",
    "1 NAME Bob /Doe/",
    "1 SEX M",
    "1 FAMS @F1@",
    "1 FAMC @F2@",
    "1 _FSFTID BBBB-222",
    "0 @I3@ INDI",
    "1 NAME Mary /Smith/",
    "1 SEX F",
    "1 FAMS @F1@",
    "1 _FSFTID CCCC-333",
    "0 @I4@ INDI",
    "1 NAME William /Doe/",
    "1 SEX M",
    "1 FAMS @F2@",
    "1 _FSFTID DDDD-444",
    "0 @I5@ INDI",
    "1 NAME Jane /Roe/",
    "1 SEX F",
    "1 FAMS @F2@",
    "1 _FSFTID EEEE-555",
    "0 @I6@ INDI",
    "1 NAME Ann /Doe/",
    "1 SEX F",
    "1 FAMC @F2@",
    "1 _FSFTID GGGG-777",
    "0 @I7@ INDI",
    "1 NAME Stranger /Roe/",
    "1 _FSFTID HHHH-888",
    "0 @F1@ FAM",
    "1 HUSB @I2@",
    "1 WIFE @I3@",
    "1 CHIL @I1@",
    "0 @F2@ FAM",
    "1 HUSB @I4@",
    "1 WIFE @I5@",
    "1 CHIL @I2@",
    "1 CHIL @I6@",
    "0 TRLR",
  ].join("\n"),
).gedcomDatabase;

describe("linkFamilySearchPeople", () => {
  const links = linkFamilySearchPeople(local, remote);

  it("starts from people linked by EXID", () => {
    expect(links.linked).toEqual([{ localXref: "@I1@", personId: "AAAA-111" }]);
  });

  it("suggests links for relatives, walking outward from each new link", () => {
    expect(
      links.suggestions.map((suggestion) => [
        suggestion.localXref,
        suggestion.personId,
        suggestion.relation,
        suggestion.ofXref,
      ]),
    ).toEqual([
      // Bob and Robert are each other's only possible father.
      ["@I2@", "BBBB-222", "parent", "@I1@"],
      ["@I3@", "CCCC-333", "parent", "@I1@"],
      ["@I5@", "DDDD-444", "parent", "@I2@"],
      ["@I6@", "GGGG-777", "child", "@I5@"],
    ]);
  });

  it("lists who is missing on each side", () => {
    expect(links.onlyOnFamilySearch).toEqual([
      {
        remoteXref: "@I5@",
        personId: "EEEE-555",
        reached: { relation: "parent", ofXref: "@I2@" },
      },
      { remoteXref: "@I7@", personId: "HHHH-888", reached: undefined },
    ]);
    expect(links.onlyInMyTree).toEqual([
      { localXref: "@I4@", relation: "child", ofXref: "@I2@" },
    ]);
    expect(links.notInDownload).toEqual([
      { localXref: "@I7@", personId: "ZZZZ-999" },
    ]);
  });

  it("doesn't pair relatives whose sexes differ", () => {
    const onlyMother = linkFamilySearchPeople(
      local,
      parseDownloadedTree(
        [
          "0 @I1@ INDI",
          "1 NAME John /Doe/",
          "1 FAMC @F1@",
          "1 _FSFTID AAAA-111",
          "0 @I2@ INDI",
          "1 NAME Mary /Smith/",
          "1 SEX F",
          "1 FAMS @F1@",
          "1 _FSFTID CCCC-333",
          "0 @F1@ FAM",
          "1 WIFE @I2@",
          "1 CHIL @I1@",
        ].join("\n"),
      ).gedcomDatabase,
    );
    expect(
      onlyMother.suggestions.map((suggestion) => suggestion.localXref),
    ).toEqual(["@I3@"]);
  });
});

describe("applyLinkSuggestions", () => {
  it("adds each FamilySearch EXID once", () => {
    const suggestion = { localXref: "@I2@", personId: "BBBB-222" };
    const updated = applyLinkSuggestions(
      applyLinkSuggestions(local, [suggestion]),
      [suggestion],
    );
    expect(updated.individuals["@I2@"]?.externalIdentifiers).toEqual([
      {
        id: "BBBB-222",
        type: "https://gedcom.io/exid-type/FamilySearch-PersonId",
      },
    ]);
    expect(local.individuals["@I2@"]?.externalIdentifiers).toEqual([]);
  });
});
