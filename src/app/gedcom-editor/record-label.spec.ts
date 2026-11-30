import { describe, expect, it } from "vitest";

import { newGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomFamily } from "../../gedcom/gedcomFamily";
import { newGedcomIndividual } from "../../gedcom/gedcomIndividual";
import { newGedcomName } from "../../gedcom/gedcomName";
import { newGedcomSource } from "../../gedcom/gedcomSource";
import { recordLabel, recordName, recordOptions } from "./record-label";

const database = newGedcomDatabase({
  individuals: {
    "@I1@": newGedcomIndividual({
      xref: "@I1@",
      names: [newGedcomName({ givenName: "John", surname: "Smith" })],
    }),
    "@I2@": newGedcomIndividual({ xref: "@I2@" }),
  },
  families: {
    "@F1@": newGedcomFamily({
      xref: "@F1@",
      husbandXref: "@I1@",
      wifeXref: "@I2@",
    }),
    "@F2@": newGedcomFamily({ xref: "@F2@" }),
  },
  sources: {
    "@S1@": newGedcomSource({ xref: "@S1@", title: "1900 Census" }),
  },
});

describe("recordName", () => {
  it("names an individual by their first name", () => {
    expect(recordName(database, { type: "INDI", xref: "@I1@" })).toBe(
      "John Smith",
    );
  });

  it("names a family by its named spouses", () => {
    expect(recordName(database, { type: "FAM", xref: "@F1@" })).toBe(
      "John Smith",
    );
  });

  it("falls back from a source's abbreviation to its title", () => {
    expect(recordName(database, { type: "SOUR", xref: "@S1@" })).toBe(
      "1900 Census",
    );
  });

  it("is empty for a record that isn't in the database", () => {
    expect(recordName(database, { type: "REPO", xref: "@R9@" })).toBe("");
  });
});

describe("recordLabel", () => {
  it("is the record's name when it has one", () => {
    expect(recordLabel(database, { type: "INDI", xref: "@I1@" })).toBe(
      "John Smith",
    );
  });

  it("falls back to the type and xref", () => {
    expect(recordLabel(database, { type: "INDI", xref: "@I2@" })).toBe(
      "Individual @I2@",
    );
    expect(recordLabel(database, { type: "FAM", xref: "@F2@" })).toBe(
      "Family @F2@",
    );
  });
});

describe("recordOptions", () => {
  it("shows each record's name and xref, or its label if unnamed", () => {
    expect(recordOptions(database, "INDI")).toEqual([
      { xref: "@I1@", label: "John Smith (@I1@)" },
      { xref: "@I2@", label: "Individual @I2@" },
    ]);
  });
});
