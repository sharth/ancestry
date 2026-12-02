import { describe, expect, it } from "vitest";

import { parseDownloadedTree } from "../../database/synchronize.service";
import { parseGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { parseGedcomRecords } from "../../gedcom/gedcomRecord";
import {
  comparePerson,
  countDifferences,
  matchFamilySearchPeople,
  normalizeDate,
  normalizeRecordUrl,
} from "./familysearch-compare";

function parse(lines: string[]) {
  return parseGedcomDatabase(parseGedcomRecords(lines.join("\n")));
}

const local = parse([
  "0 HEAD",
  "0 @I1@ INDI",
  "1 NAME John /Doe/",
  "2 GIVN John",
  "2 SURN Doe",
  "1 SEX M",
  "1 EXID KWCB-QS1",
  "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
  "1 BIRT",
  "2 DATE 8 JAN 1900",
  "2 PLAC Boston, Suffolk, Massachusetts, United States",
  "2 SOUR @S1@",
  "1 DEAT",
  "2 DATE 1970",
  "2 SOUR @S2@",
  "0 @I2@ INDI",
  "1 NAME Jane /Doe/",
  "1 EXID GQ8K-HVN",
  "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
  "0 @I3@ INDI",
  "1 NAME Unlinked /Doe/",
  "0 @S1@ SOUR",
  "1 TITL Birth record",
  "1 REPO @R1@",
  "2 CALN https://www.familysearch.org/ark:/61903/1:1:KTJT-2Q1",
  "0 @S2@ SOUR",
  "1 TITL Obituary",
  "1 REPO @R1@",
  "2 CALN https://www.newspapers.com/article/123/",
  "0 @R1@ REPO",
  "1 NAME FamilySearch",
  "0 TRLR",
]);

// As getmyancestors writes it: renumbered xrefs, `_FSFTID`, FamilySearch's
// own date text, sources cited on the person with their URL in PUBL.
const remote = parseDownloadedTree(
  [
    "0 HEAD",
    "1 DATE 02 Dec 2026",
    "0 @I1@ INDI",
    "1 NAME John /Doe/",
    "1 SEX M",
    "1 BIRT",
    "2 DATE 08 January 1900",
    "2 PLAC Boston, Suffolk, Massachusetts, United States",
    "1 DEAT",
    "2 DATE 12 March 1971",
    "1 EVEN",
    "2 TYPE Baptism",
    "2 DATE 1900",
    "1 _FSFTID KWCB-QS1",
    "1 SOUR @S1@",
    "1 SOUR @S2@",
    "0 @I2@ INDI",
    "1 NAME Mary /Roe/",
    "1 _FSFTID L1AB-CDE",
    "0 @S1@ SOUR ",
    '1 TITL John Doe, "Massachusetts Births"',
    "1 PUBL https://familysearch.org/ark:/61903/1:1:KTJT-2Q1",
    "1 REFN SVXJ-G6C",
    "0 @S2@ SOUR ",
    '1 TITL John Doe, "United States Census, 1910"',
    "1 PUBL https://familysearch.org/ark:/61903/1:1:M2XX-ABC",
    "1 REFN 3PXN-BVH",
    "0 TRLR",
  ].join("\n"),
).gedcomDatabase;

describe("matchFamilySearchPeople", () => {
  it("links people by EXID and _FSFTID, and lists the rest by side", () => {
    const match = matchFamilySearchPeople(local, remote);

    expect(
      match.linked.map((person) => [person.personId, person.local.xref]),
    ).toEqual([["KWCB-QS1", "@I1@"]]);
    expect(match.onlyOnFamilySearch.map((person) => person.personId)).toEqual([
      "L1AB-CDE",
    ]);
    expect(
      match.notInDownload.map((person) => [person.personId, person.local.xref]),
    ).toEqual([["GQ8K-HVN", "@I2@"]]);
  });
});

describe("comparePerson", () => {
  it("lists what matches and what differs, side by side", () => {
    const localIndividual = local.individuals["@I1@"];
    const remoteIndividual = remote.individuals["@I1@"];
    if (!localIndividual || !remoteIndividual) throw new Error();

    const rows = comparePerson(
      local,
      localIndividual,
      remote,
      remoteIndividual,
    );

    expect(
      rows.map((row) => [row.label, row.mine, row.theirs, row.status]),
    ).toEqual([
      ["Name", "John Doe", "John Doe", "same"],
      ["Sex", "M", "M", "same"],
      [
        "Birth",
        "8 JAN 1900, Boston, Suffolk, Massachusetts, United States",
        "08 January 1900, Boston, Suffolk, Massachusetts, United States",
        "same",
      ],
      ["Death", "1970", "12 March 1971", "different"],
      ["Baptism", "", "1900", "theirs"],
      ["Source", "Birth record", 'John Doe, "Massachusetts Births"', "same"],
      ["Source", "Obituary", "", "mine"],
      ["Source", "", 'John Doe, "United States Census, 1910"', "theirs"],
    ]);
    expect(countDifferences(rows)).toBe(4);
  });
});

describe("normalizeDate", () => {
  it("compares FamilySearch's date text with GEDCOM dates", () => {
    expect(normalizeDate("08 January 1986")).toBe(normalizeDate("8 JAN 1986"));
    expect(normalizeDate("Sept 3, 1892")).toBe(normalizeDate("SEP 3 1892"));
    expect(normalizeDate("about 1850")).toBe(normalizeDate("ABT 1850"));
    expect(normalizeDate("1 Jun 1988-19 Jul 2001")).toBe(
      "1 JUN 1988 - 19 JUL 2001",
    );
    expect(normalizeDate("1850")).not.toBe(normalizeDate("1851"));
  });
});

describe("normalizeRecordUrl", () => {
  it("ignores the scheme, www. and a trailing slash", () => {
    expect(
      normalizeRecordUrl(
        "https://www.familysearch.org/ark:/61903/1:1:KTJT-2Q1",
      ),
    ).toBe(
      normalizeRecordUrl("http://familysearch.org/ark:/61903/1:1:KTJT-2Q1/"),
    );
  });

  it("returns undefined for anything but a web URL", () => {
    expect(normalizeRecordUrl("Film 1234567")).toBeUndefined();
    expect(normalizeRecordUrl("ftp://example.com/x")).toBeUndefined();
  });
});
