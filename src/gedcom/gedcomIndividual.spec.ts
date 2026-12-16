import { produce } from "immer";
import { assert, describe, expect, it } from "vitest";

import { newGedcomChangeDate } from "./gedcomChangeDate";
import { newGedcomDate } from "./gedcomDate";
import { newGedcomFact } from "./gedcomFact";
import {
  labelGedcomIndividual,
  newGedcomIndividual,
  parseGedcomIndividual,
  serializeGedcomIndividual,
} from "./gedcomIndividual";
import { newGedcomName } from "./gedcomName";
import {
  parseGedcomRecords,
  serializeGedcomRecordToText,
} from "./gedcomRecord";
import { newGedcomSex } from "./gedcomSex";
import { newGedcomSourceCitation } from "./gedcomSourceCitation";

// Facts are given an id when they are parsed.
const anyId = expect.any(Number) as number;

describe("gedcomIndividual", () => {
  it("no fields", () => {
    const gedcomText = [
      "0 @I1@ INDI", //
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual).toEqual(
      newGedcomIndividual({
        xref: "@I1@",
      }),
    );
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual(gedcomText);
  });
  it("more fields", () => {
    const gedcomText = [
      "0 @I1@ INDI",
      "1 NAME John /Doe/",
      "2 GIVN John",
      "2 SURN Doe",
      "2 SOUR @S1@",
      "2 SOUR @S2@",
      "1 CHAN",
      "2 DATE 1 JAN 1900",
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual).toEqual(
      newGedcomIndividual({
        xref: "@I1@",
        changeDate: newGedcomChangeDate({ value: "1 JAN 1900" }),
        names: [
          newGedcomName({
            givenName: "John",
            surname: "Doe",
            citations: [
              newGedcomSourceCitation({ sourceXref: "@S1@" }),
              newGedcomSourceCitation({ sourceXref: "@S2@" }),
            ],
          }),
        ],
      }),
    );
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual(gedcomText);
  });

  it("parse individual with name with citations", () => {
    const gedcomText = [
      "0 @I1@ INDI",
      "1 NAME John /Doe/",
      "2 GIVN John",
      "2 SURN Doe",
      "2 SOUR @S1@",
      "2 SOUR @S2@",
      "3 QUAY 3",
      "2 SOUR @S3@",
      "3 PAGE page",
      "3 QUAY 3",
      "3 DATA",
      "4 TEXT text",
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual).toEqual(
      newGedcomIndividual({
        xref: "@I1@",
        names: [
          newGedcomName({
            givenName: "John",
            surname: "Doe",
            citations: [
              newGedcomSourceCitation({
                sourceXref: "@S1@",
              }),
              newGedcomSourceCitation({
                sourceXref: "@S2@",
                quality: "3",
              }),
              newGedcomSourceCitation({
                sourceXref: "@S3@",
                text: "text",
                page: "page",
                quality: "3",
              }),
            ],
          }),
        ],
      }),
    );
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual(gedcomText);
  });

  it("parse individual with only sex", () => {
    const gedcomText = [
      "0 @I3@ INDI", //
      "1 SEX F",
      "2 SOUR @S50@",
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual).toEqual(
      newGedcomIndividual({
        xref: "@I3@",
        sex: {
          sex: "F",
          citations: [
            newGedcomSourceCitation({
              sourceXref: "@S50@",
            }),
          ],
        },
      }),
    );
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual(gedcomText);
  });

  it("parse individual with idno", () => {
    const gedcomText = [
      "0 @I5@ INDI", //
      "1 IDNO abcd",
      "2 TYPE familysearch.org",
      "1 BIRT",
      "2 CAUS normal",
      "2 DATE ABT 1 Jan 2000",
      "2 SDATE 1 Jan 2000",
      "2 PLAC place",
      "2 ADDR address",
      "2 SOUR @S1@",
      "1 OCCU Truck Driver",
      "2 TYPE Permanent",
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual).toEqual(
      newGedcomIndividual({
        xref: "@I5@",
        facts: [
          newGedcomFact({
            id: anyId,
            tag: "IDNO",
            value: "abcd",
            type: "familysearch.org",
          }),
          newGedcomFact({
            id: anyId,
            tag: "BIRT",
            place: "place",
            address: "address",
            cause: "normal",
            date: newGedcomDate({ value: "ABT 1 Jan 2000" }),
            sortDate: newGedcomDate({ value: "1 Jan 2000" }),
            citations: [
              newGedcomSourceCitation({
                sourceXref: "@S1@",
              }),
            ],
          }),
          newGedcomFact({
            id: anyId,
            tag: "OCCU",
            value: "Truck Driver",
            type: "Permanent",
          }),
        ],
      }),
    );
    // Serialization reorders facts chronologically (BIRT has a date; IDNO and
    // OCCU don't, so they keep their original relative order after it).
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual([
      "0 @I5@ INDI",
      "1 BIRT",
      "2 CAUS normal",
      "2 DATE ABT 1 Jan 2000",
      "2 SDATE 1 Jan 2000",
      "2 PLAC place",
      "2 ADDR address",
      "2 SOUR @S1@",
      "1 IDNO abcd",
      "2 TYPE familysearch.org",
      "1 OCCU Truck Driver",
      "2 TYPE Permanent",
    ]);
  });

  it("MARR on an individual is not a recognized fact", () => {
    const gedcomText = [
      "0 @I1@ INDI", //
      "1 MARR",
      "2 DATE 1 JAN 2000",
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual.facts).toHaveLength(0);
    expect(gedcomIndividual.unknownRecords).toHaveLength(1);
    expect(gedcomIndividual.unknownRecords[0]?.tag).toBe("MARR");
  });

  it("GRAD on an individual is a recognized fact", () => {
    const gedcomText = [
      "0 @I1@ INDI", //
      "1 GRAD",
      "2 DATE 15 JUN 2005",
      "2 PLAC Springfield",
    ];
    const [gedcomRecord] = parseGedcomRecords(gedcomText.join("\n"));
    assert.isDefined(gedcomRecord);
    const gedcomIndividual = parseGedcomIndividual(gedcomRecord);
    expect(gedcomIndividual).toEqual(
      newGedcomIndividual({
        xref: "@I1@",
        facts: [
          newGedcomFact({
            id: anyId,
            tag: "GRAD",
            date: newGedcomDate({ value: "15 JUN 2005" }),
            place: "Springfield",
          }),
        ],
      }),
    );
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual(gedcomText);
  });

  it("serializes facts ordered by SDATE when present, otherwise DATE", () => {
    const gedcomIndividual = newGedcomIndividual({
      xref: "@I1@",
      facts: [
        newGedcomFact({
          tag: "OCCU",
          value: "Farmer",
          date: newGedcomDate({ value: "1920" }),
        }),
        newGedcomFact({
          tag: "BIRT",
          date: newGedcomDate({ value: "ABT 1900" }),
          sortDate: newGedcomDate({ value: "1900" }),
        }),
        newGedcomFact({
          tag: "DEAT",
          date: newGedcomDate({ value: "1950" }),
        }),
      ],
    });
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(gedcomIndividual)),
    ).toEqual([
      "0 @I1@ INDI",
      "1 BIRT",
      "2 DATE ABT 1900",
      "2 SDATE 1900",
      "1 OCCU Farmer",
      "2 DATE 1920",
      "1 DEAT",
      "2 DATE 1950",
    ]);
  });
});

describe("labelGedcomIndividual", () => {
  it("is the individual's first name", () => {
    expect(
      labelGedcomIndividual(
        newGedcomIndividual({
          xref: "@I1@",
          names: [
            newGedcomName({ givenName: "John", surname: "Doe" }),
            newGedcomName({ givenName: "Johnny" }),
          ],
        }),
      ),
    ).toBe("John Doe");
  });

  it("falls back to the xref when there is no name", () => {
    expect(labelGedcomIndividual(newGedcomIndividual({ xref: "@I1@" }))).toBe(
      "@I1@",
    );
  });
});

describe("serializeGedcomIndividual cache", () => {
  it("returns the parsed record itself when it round-trips exactly", () => {
    const [record] = parseGedcomRecords(
      [
        "0 @I1@ INDI",
        "1 NAME John /Doe/",
        "2 GIVN John",
        "2 SURN Doe",
        "1 SEX M",
      ].join("\n"),
    );
    assert.isDefined(record);
    const individual = parseGedcomIndividual(record);

    expect(serializeGedcomIndividual(individual)).toBe(record);
  });

  it("returns a fresh serialization when the parsed record doesn't round-trip", () => {
    // SEX before NAME, the reverse of the order the app writes.
    const [record] = parseGedcomRecords(
      [
        "0 @I1@ INDI",
        "1 SEX M",
        "1 NAME John /Doe/",
        "2 GIVN John",
        "2 SURN Doe",
      ].join("\n"),
    );
    assert.isDefined(record);
    const individual = parseGedcomIndividual(record);

    const serialized = serializeGedcomIndividual(individual);
    expect(serialized).not.toBe(record);
    expect(serializeGedcomRecordToText(serialized)).toEqual([
      "0 @I1@ INDI",
      "1 NAME John /Doe/",
      "2 GIVN John",
      "2 SURN Doe",
      "1 SEX M",
    ]);
  });

  it("serializes an edited copy afresh", () => {
    const [record] = parseGedcomRecords(["0 @I1@ INDI", "1 SEX M"].join("\n"));
    assert.isDefined(record);
    const individual = parseGedcomIndividual(record);
    const edited = produce(individual, (draft) => {
      draft.sex = newGedcomSex({ sex: "F" });
    });

    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(edited)),
    ).toEqual(["0 @I1@ INDI", "1 SEX F"]);
    expect(
      serializeGedcomRecordToText(serializeGedcomIndividual(individual)),
    ).toEqual(["0 @I1@ INDI", "1 SEX M"]);
  });

  it("returns the same serialization each time for the same individual", () => {
    const individual = newGedcomIndividual({ xref: "@I2@" });

    expect(serializeGedcomIndividual(individual)).toBe(
      serializeGedcomIndividual(individual),
    );
  });
});
