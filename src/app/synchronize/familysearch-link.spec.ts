import { produce } from "immer";
import { describe, expect, it } from "vitest";

import { parseDownloadedTree } from "../../database/synchronize.service";
import {
  parseGedcomDatabase,
  type GedcomDatabase,
} from "../../gedcom/gedcomDatabase";
import { newGedcomExternalIdentifier } from "../../gedcom/gedcomExternalIdentifier";
import { newGedcomRecord, parseGedcomRecords } from "../../gedcom/gedcomRecord";
import { familySearchPersonIdType } from "../../util/external-identifier-link";
import {
  applyLinkSuggestions,
  linkFamilySearchPeople,
  replaceFamilySearchId,
  type FamilySearchLinks,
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

function withExid(database: GedcomDatabase, xref: string, ...ids: string[]) {
  return produce(database, (draft) => {
    draft.individuals[xref]?.externalIdentifiers.push(
      ...ids.map((id) =>
        newGedcomExternalIdentifier({ id, type: familySearchPersonIdType }),
      ),
    );
  });
}

function summary(links: FamilySearchLinks) {
  return links.linked.map((person) => [
    person.localXref,
    person.relatives.map((match) => [
      match.relation,
      match.status,
      "localXref" in match ? (match.localXref ?? "") : "",
      "personId" in match ? match.personId : "",
    ]),
  ]);
}

describe("linkFamilySearchPeople", () => {
  it("compares each linked person's family on both sides", () => {
    const links = linkFamilySearchPeople(local, remote);
    expect(summary(links)).toEqual([
      [
        "@I1@",
        [
          // Bob and Robert are each other's only possible father.
          ["parent", "suggested", "@I2@", "BBBB-222"],
          ["parent", "suggested", "@I3@", "CCCC-333"],
        ],
      ],
    ]);
    expect(links.notInDownload).toEqual([
      { localXref: "@I7@", personId: "ZZZZ-999" },
    ]);
  });

  it("shows linked relatives, and who is on only one side", () => {
    const links = linkFamilySearchPeople(
      withExid(local, "@I2@", "BBBB-222"),
      remote,
    );
    expect(summary(links)).toEqual([
      [
        "@I1@",
        [
          ["parent", "linked", "@I2@", "BBBB-222"],
          ["parent", "suggested", "@I3@", "CCCC-333"],
        ],
      ],
      [
        "@I2@",
        [
          ["parent", "suggested", "@I5@", "DDDD-444"],
          ["parent", "onlyOnFamilySearch", "", "EEEE-555"],
          ["spouse", "suggested", "@I3@", "CCCC-333"],
          ["child", "linked", "@I1@", "AAAA-111"],
          ["child", "onlyInMyTree", "@I4@", ""],
        ],
      ],
    ]);
  });

  it("suggests replacing a relative's id that FamilySearch doesn't have there", () => {
    const links = linkFamilySearchPeople(
      withExid(local, "@I3@", "QQQQ-000"),
      remote,
    );
    const relatives = links.linked[0]?.relatives ?? [];
    const byStatus = (status: string) =>
      relatives.find((match) => match.status === status);
    expect(byStatus("linkedElsewhere")).toEqual({
      relation: "parent",
      status: "linkedElsewhere",
      localXref: "@I3@",
      personIds: ["QQQQ-000"],
      replacement: { remoteXref: "@I3@", personId: "CCCC-333" },
    });
    expect(byStatus("onlyOnFamilySearch")).toBeUndefined();
  });

  it("leaves out people with more than one FamilySearch id", () => {
    const links = linkFamilySearchPeople(
      withExid(local, "@I2@", "XXXX-000", "BBBB-222"),
      remote,
    );
    expect(links.linked.map((person) => person.localXref)).toEqual(["@I1@"]);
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
    expect(summary(onlyMother)).toEqual([
      [
        "@I1@",
        [
          ["parent", "onlyInMyTree", "@I2@", ""],
          ["parent", "suggested", "@I3@", "CCCC-333"],
        ],
      ],
    ]);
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

describe("replaceFamilySearchId", () => {
  it("swaps every FamilySearch id for the new one", () => {
    const withOldIds = produce(withExid(local, "@I3@", "QQQQ-000"), (draft) => {
      draft.individuals["@I3@"]?.unknownRecords.push(
        newGedcomRecord({ tag: "_FSFTID", value: "QQQQ-000" }),
      );
    });
    const updated = replaceFamilySearchId(withOldIds, "@I3@", "CCCC-333");
    expect(updated.individuals["@I3@"]?.externalIdentifiers).toEqual([
      {
        id: "CCCC-333",
        type: "https://gedcom.io/exid-type/FamilySearch-PersonId",
      },
    ]);
    expect(updated.individuals["@I3@"]?.unknownRecords).toEqual([]);
  });
});
