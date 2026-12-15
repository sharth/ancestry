import { describe, expect, it } from "vitest";

import {
  newGedcomName,
  parseGedcomName,
  serializeGedcomName,
  type GedcomName,
} from "./gedcomName";
import { parseGedcomRecords, type GedcomRecord } from "./gedcomRecord";

function expectToBeDefined<T>(value: T | undefined): asserts value is T {
  expect(value).toBeDefined();
}

describe("GedcomName", () => {
  it("Simple Name", () => {
    const gedcomText = [
      "0 NAME John /Doe/",
      "1 NPFX Mr.",
      "1 GIVN John",
      "1 SURN Doe",
      "1 NSFX Jr.",
    ];
    const [gedcomRecord]: GedcomRecord[] = parseGedcomRecords(
      gedcomText.join("\n"),
    );

    expectToBeDefined(gedcomRecord);
    expect(parseGedcomName(gedcomRecord)).toEqual({
      prefix: "Mr.",
      givenName: "John",
      nickName: "",
      surnamePrefix: "",
      surname: "Doe",
      suffix: "Jr.",
      nameType: "",
      citations: [],
      notes: [],
    });
    expect(serializeGedcomName(parseGedcomName(gedcomRecord))).toEqual(
      gedcomRecord,
    );
  });
  it("reads the parts from the value when there are none", () => {
    const [gedcomRecord] = parseGedcomRecords(
      ["0 NAME John Paul /Doe/ Jr.", "1 TYPE birth"].join("\n"),
    );

    expectToBeDefined(gedcomRecord);
    expect(parseGedcomName(gedcomRecord)).toEqual(
      newGedcomName({
        givenName: "John Paul",
        surname: "Doe",
        suffix: "Jr.",
        nameType: "birth",
      }),
    );
  });
  it("reads a name without a surname as the given name", () => {
    const [gedcomRecord] = parseGedcomRecords("0 NAME Cher");

    expectToBeDefined(gedcomRecord);
    expect(parseGedcomName(gedcomRecord)).toEqual(
      newGedcomName({ givenName: "Cher" }),
    );
  });
  it("prefers the parts over the value", () => {
    const [gedcomRecord] = parseGedcomRecords(
      ["0 NAME John /Doe/", "1 GIVN John"].join("\n"),
    );

    expectToBeDefined(gedcomRecord);
    expect(parseGedcomName(gedcomRecord)).toEqual(
      newGedcomName({ givenName: "John" }),
    );
  });
  it("serializes to null if empty", () => {
    const gedcomName: GedcomName = {
      prefix: "",
      givenName: "",
      nickName: "",
      surnamePrefix: "",
      surname: "",
      suffix: "",
      nameType: "",
      citations: [],
      notes: [],
    };
    expect(serializeGedcomName(gedcomName)).toBeNull();
  });
});
