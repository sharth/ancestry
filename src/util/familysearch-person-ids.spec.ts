import { describe, expect, it } from "vitest";

import { newGedcomExternalIdentifier } from "../gedcom/gedcomExternalIdentifier";
import { newGedcomIndividual } from "../gedcom/gedcomIndividual";
import { newGedcomRecord } from "../gedcom/gedcomRecord";
import { familySearchPersonIdType } from "./external-identifier-link";
import { familySearchPersonIds } from "./familysearch-person-ids";

describe("familySearchPersonIds", () => {
  const fsftid = newGedcomRecord({ tag: "_FSFTID", value: "AAAA-111" });
  const exid = (id: string) =>
    newGedcomExternalIdentifier({ id, type: familySearchPersonIdType });

  it("reads both FamilySearch EXIDs and _FSFTID, without repeats", () => {
    expect(
      familySearchPersonIds(
        newGedcomIndividual({
          xref: "@I1@",
          externalIdentifiers: [
            exid("BBBB-222"),
            exid("AAAA-111"),
            newGedcomExternalIdentifier({
              id: "123",
              type: "https://example.com/",
            }),
          ],
          unknownRecords: [fsftid],
        }),
      ),
    ).toEqual(["BBBB-222", "AAAA-111"]);
  });

  it("reads _FSFTID alone", () => {
    expect(
      familySearchPersonIds(
        newGedcomIndividual({ xref: "@I1@", unknownRecords: [fsftid] }),
      ),
    ).toEqual(["AAAA-111"]);
  });
});
