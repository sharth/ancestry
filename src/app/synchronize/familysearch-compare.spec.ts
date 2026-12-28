import { describe, expect, it } from "vitest";

import { parseGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { parseGedcomRecords } from "../../gedcom/gedcomRecord";
import {
  compareFamilySearchPerson,
  normalizeDate,
  normalizeUrl,
} from "./familysearch-compare";

function database(...lines: string[]) {
  return parseGedcomDatabase(
    parseGedcomRecords(["0 HEAD", ...lines, "0 TRLR"].join("\n")),
  );
}

// Each row as "label: status (local | remote)".
function summary(local: string[], remote: string[]): string[] {
  const localDatabase = database(...local);
  const remoteDatabase = database(...remote);
  const localIndividual = localDatabase.individuals["@I1@"];
  const remoteIndividual = remoteDatabase.individuals["@I1@"];
  if (localIndividual === undefined || remoteIndividual === undefined) {
    throw new Error("no @I1@");
  }
  return compareFamilySearchPerson(
    localDatabase,
    localIndividual,
    remoteDatabase,
    remoteIndividual,
  ).map(
    (row) =>
      `${row.label}: ${row.status} (${row.local?.text ?? ""} | ${row.remote?.text ?? ""})`,
  );
}

describe("normalizeDate", () => {
  it("treats FamilySearch's spelled-out dates like GEDCOM ones", () => {
    expect(normalizeDate("08 January 1986")).toBe("8 JAN 1986");
    expect(normalizeDate("8 JAN 1986")).toBe("8 JAN 1986");
    expect(normalizeDate("Sept. 1900")).toBe("SEP 1900");
    expect(normalizeDate("about 1850")).toBe("ABT 1850");
  });

  it("keeps qualifiers, so ABT 1850 differs from 1850", () => {
    expect(normalizeDate("ABT 1850")).not.toBe(normalizeDate("1850"));
  });
});

describe("normalizeUrl", () => {
  it("ignores www, http and a trailing slash", () => {
    expect(
      normalizeUrl("http://www.FamilySearch.org/ark:/61903/1:1:ABCD/"),
    ).toBe(normalizeUrl("https://familysearch.org/ark:/61903/1:1:ABCD"));
  });

  it("isn't a URL for plain text", () => {
    expect(normalizeUrl("Film 12345")).toBeUndefined();
  });
});

describe("compareFamilySearchPerson", () => {
  it("compares names and sex", () => {
    expect(
      summary(
        ["0 @I1@ INDI", "1 NAME John /Doe/", "1 SEX M"],
        ["0 @I1@ INDI", "1 NAME John /Doe/", "1 NAME Johnny /Doe/", "1 SEX F"],
      ),
    ).toEqual([
      "Name: same (John Doe | John Doe)",
      "Name: onlyOnFamilySearch ( | Johnny Doe)",
      "Sex: different (Male | Female)",
    ]);
  });

  it("pairs facts of the same kind, normalising dates and places", () => {
    expect(
      summary(
        [
          "0 @I1@ INDI",
          "1 BIRT",
          "2 DATE 8 JAN 1986",
          "2 PLAC Boston, Massachusetts",
          "1 DEAT",
          "2 DATE 2001",
          "1 RESI",
          "2 PLAC Salem",
        ],
        [
          "0 @I1@ INDI",
          "1 BIRT",
          "2 DATE 08 January 1986",
          "2 PLAC Boston Massachusetts",
          "1 DEAT",
          "2 DATE 2002",
          "1 EVEN",
          "2 TYPE Discharge+from+Military",
          "2 DATE 1946",
        ],
      ),
    ).toEqual([
      "Birth: same (8 Jan 1986, Boston, Massachusetts | 08 January 1986, Boston Massachusetts)",
      "Death: different (2001 | 2002)",
      "Residence: onlyInMyTree (Salem | )",
      "Discharge from Military: onlyOnFamilySearch ( | 1946)",
    ]);
  });

  it("matches sources by the record URL", () => {
    expect(
      summary(
        [
          "0 @I1@ INDI",
          "1 BIRT",
          "2 SOUR @S1@",
          "1 DEAT",
          "2 SOUR @S2@",
          "0 @S1@ SOUR",
          "1 TITL Birth record",
          "1 REPO @R1@",
          "2 CALN https://www.familysearch.org/ark:/61903/1:1:AAAA",
          "0 @S2@ SOUR",
          "1 TITL Family Bible",
          "0 @R1@ REPO",
          "1 NAME FamilySearch",
        ],
        [
          "0 @I1@ INDI",
          "1 SOUR @S7@",
          "1 SOUR @S8@",
          "0 @S7@ SOUR",
          "1 TITL Massachusetts Births",
          "1 PUBL https://familysearch.org/ark:/61903/1:1:AAAA",
          "0 @S8@ SOUR",
          "1 TITL United States Census, 1900",
          "1 PUBL https://familysearch.org/ark:/61903/1:1:BBBB",
        ],
      ).filter((row) => row.startsWith("Source")),
    ).toEqual([
      "Source: same (Birth record | Massachusetts Births)",
      "Source: onlyInMyTree (Family Bible | )",
      "Source: onlyOnFamilySearch ( | United States Census, 1900)",
    ]);
  });
});
