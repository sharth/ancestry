import { describe, expect, it } from "vitest";

import { parseGedcomDatabase } from "./gedcomDatabase";
import {
  generateGedcomHeader,
  newGedcomHeader,
  parseGedcomHeader,
  serializeGedcomHeader,
} from "./gedcomHeader";
import { newGedcomRecord, parseGedcomRecords } from "./gedcomRecord";

function expectToBeDefined<T>(value: T | undefined): asserts value is T {
  expect(value).toBeDefined();
}

describe("GedcomHeader", () => {
  const gedcomRecords = parseGedcomRecords(
    [
      "0 HEAD",
      "1 GEDC",
      "2 VERS 5.5.1",
      "1 SOUR getmyancestors",
      "2 VERS 1.2.0",
      "1 DATE 02 Dec 2026",
      "2 TIME 13:51:33",
      "0 TRLR",
    ].join("\n"),
  );
  const [headRecord] = gedcomRecords;

  it("parses the date and keeps the rest", () => {
    expectToBeDefined(headRecord);
    expect(parseGedcomHeader(headRecord)).toEqual(
      newGedcomHeader({
        date: "02 Dec 2026",
        time: "13:51:33",
        unknownRecords: headRecord.children.slice(0, 2),
      }),
    );
    expect(serializeGedcomHeader(parseGedcomHeader(headRecord))).toEqual(
      headRecord,
    );
  });

  it("is parsed as part of the database", () => {
    expect(parseGedcomDatabase(gedcomRecords).header.date).toBe("02 Dec 2026");
  });

  it("defaults to an empty header when the file has none", () => {
    expect(parseGedcomDatabase([]).header).toEqual(newGedcomHeader());
  });

  it("generates a GEDCOM 7 header dated now", () => {
    expect(
      serializeGedcomHeader(generateGedcomHeader(new Date(2030, 0, 2))),
    ).toEqual(
      newGedcomRecord({
        tag: "HEAD",
        children: [
          newGedcomRecord({
            tag: "GEDC",
            children: [newGedcomRecord({ tag: "VERS", value: "7.0.18" })],
          }),
          newGedcomRecord({
            tag: "SOUR",
            value: "https://github.com/sharth/ancestry",
          }),
          newGedcomRecord({ tag: "DATE", value: "2 JAN 2030" }),
        ],
      }),
    );
  });
});
