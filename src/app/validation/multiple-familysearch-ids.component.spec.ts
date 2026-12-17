import { inputBinding, signal } from "@angular/core";
import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular/zoneless";
import { describe, expect, it } from "vitest";

import { newGedcomResourceValue } from "../../database/ancestry.service";
import {
  newGedcomDatabase,
  type GedcomDatabase,
} from "../../gedcom/gedcomDatabase";
import { newGedcomExternalIdentifier } from "../../gedcom/gedcomExternalIdentifier";
import { newGedcomIndividual } from "../../gedcom/gedcomIndividual";
import { newGedcomName } from "../../gedcom/gedcomName";
import { newGedcomRecord } from "../../gedcom/gedcomRecord";
import { familySearchPersonIdType } from "../../util/external-identifier-link";
import {
  findMultipleFamilySearchIds,
  MultipleFamilySearchIdsComponent,
} from "./multiple-familysearch-ids.component";

const exid = (id: string) =>
  newGedcomExternalIdentifier({ id, type: familySearchPersonIdType });

const database = newGedcomDatabase({
  individuals: {
    "@I1@": newGedcomIndividual({
      xref: "@I1@",
      names: [newGedcomName({ givenName: "John", surname: "Doe" })],
      externalIdentifiers: [exid("AAAA-111")],
      unknownRecords: [newGedcomRecord({ tag: "_FSFTID", value: "BBBB-222" })],
    }),
    "@I2@": newGedcomIndividual({
      xref: "@I2@",
      externalIdentifiers: [exid("CCCC-333")],
      unknownRecords: [newGedcomRecord({ tag: "_FSFTID", value: "CCCC-333" })],
    }),
  },
});

describe("findMultipleFamilySearchIds", () => {
  it("finds individuals with more than one distinct FamilySearch id", () => {
    expect(
      findMultipleFamilySearchIds(database).map(({ individual, personIds }) => [
        individual.xref,
        personIds,
      ]),
    ).toEqual([["@I1@", ["AAAA-111", "BBBB-222"]]]);
  });
});

describe("MultipleFamilySearchIdsComponent", () => {
  async function renderWith(gedcomDatabase: GedcomDatabase) {
    await render(MultipleFamilySearchIdsComponent, {
      providers: [provideRouter([])],
      bindings: [
        inputBinding(
          "gedcom",
          signal(newGedcomResourceValue({ gedcomDatabase })),
        ),
      ],
      waitForStableOnRender: true,
    });
  }

  it("says so when nobody has more than one id", async () => {
    await renderWith(newGedcomDatabase());
    expect(
      screen.getByText("No individual has more than one FamilySearch id."),
    ).toBeTruthy();
  });

  it("lists every id with a button to open the editor", async () => {
    await renderWith(database);
    expect(screen.getByRole("link", { name: "John Doe" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "AAAA-111" }).getAttribute("href"),
    ).toBe("https://www.familysearch.org/tree/person/details/AAAA-111");
    expect(screen.getByRole("link", { name: "BBBB-222" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Open editor" })).toHaveLength(
      1,
    );
  });
});
