import { reportUnparsedRecord } from "../util/record-unparsed-records";
import { gedcomDateExact } from "./gedcomDate";
import {
  filterTrivialGedcomRecords,
  newGedcomRecord,
  type GedcomRecord,
} from "./gedcomRecord";

export interface GedcomHeader {
  // HEAD.DATE: when the file was written, e.g. "02 Dec 2026".
  date: string;
  // HEAD.DATE.TIME, e.g. "13:51:33".
  time: string;
  // The rest of the header (GEDC, SOUR, SUBM, CHAR, ...), kept untouched.
  unknownRecords: GedcomRecord[];
}

export function newGedcomHeader(
  fieldsToUpdate: Partial<GedcomHeader> = {},
): GedcomHeader {
  return {
    date: "",
    time: "",
    unknownRecords: [],
    ...fieldsToUpdate,
  };
}

export function parseGedcomHeader(gedcomRecord: GedcomRecord): GedcomHeader {
  if (gedcomRecord.tag !== "HEAD") throw new Error();
  if (gedcomRecord.xref != "") throw new Error();
  if (gedcomRecord.value != "") throw new Error();

  const gedcomHeader = newGedcomHeader();

  for (const childRecord of gedcomRecord.children) {
    switch (childRecord.tag) {
      case "DATE":
        if (childRecord.xref != "") throw new Error();
        if (childRecord.value == "") throw new Error();
        gedcomHeader.date = childRecord.value;
        for (const dateChildRecord of childRecord.children) {
          switch (dateChildRecord.tag) {
            case "TIME":
              if (dateChildRecord.xref != "") throw new Error();
              if (dateChildRecord.value == "") throw new Error();
              dateChildRecord.children.forEach(reportUnparsedRecord);
              gedcomHeader.time = dateChildRecord.value;
              break;
            default:
              reportUnparsedRecord(dateChildRecord);
              break;
          }
        }
        break;
      default:
        gedcomHeader.unknownRecords.push(childRecord);
        break;
    }
  }

  return gedcomHeader;
}

export function serializeGedcomHeader(
  gedcomHeader: GedcomHeader,
): GedcomRecord {
  return newGedcomRecord({
    tag: "HEAD",
    children: filterTrivialGedcomRecords([
      newGedcomRecord({
        tag: "DATE",
        value: gedcomHeader.date,
        children: filterTrivialGedcomRecords([
          newGedcomRecord({ tag: "TIME", value: gedcomHeader.time }),
        ]),
      }),
      ...gedcomHeader.unknownRecords,
    ]),
  });
}

export function generateGedcomHeader(now = new Date()): GedcomHeader {
  return newGedcomHeader({
    date: gedcomDateExact(now),
    unknownRecords: [
      newGedcomRecord({
        tag: "GEDC",
        children: [newGedcomRecord({ tag: "VERS", value: "7.0.18" })],
      }),
      newGedcomRecord({
        tag: "SOUR",
        value: "https://github.com/sharth/ancestry",
      }),
    ],
  });
}
