import { inputBinding, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular/zoneless";
import { describe, expect, it } from "vitest";

import { newGedcomResourceValue } from "../../database/ancestry.service";
import { SynchronizeService } from "../../database/synchronize.service";
import { parseGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { parseGedcomRecords } from "../../gedcom/gedcomRecord";
import { SynchronizeComponent } from "./synchronize.component";

const LOCAL_GEDCOM = [
  "0 HEAD",
  "0 @I1@ INDI",
  "1 NAME John /Doe/",
  "2 GIVN John",
  "2 SURN Doe",
  "1 SEX M",
  "1 EXID KWCB-QS1",
  "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
  "1 FAMC @F1@",
  "0 @I2@ INDI",
  "1 NAME Robert /Doe/",
  "2 GIVN Robert",
  "2 SURN Doe",
  "1 SEX M",
  "1 FAMS @F1@",
  "0 @F1@ FAM",
  "1 HUSB @I2@",
  "1 CHIL @I1@",
  "0 TRLR",
].join("\n");

const FAMILYSEARCH_GEDCOM = [
  "0 HEAD",
  "1 SOUR getmyancestors",
  "1 DATE 02 Dec 2026",
  "0 @I1@ INDI",
  "1 NAME John /Doe/",
  "1 SEX M",
  "1 FAMC @F1@",
  "1 _FSFTID KWCB-QS1",
  "0 @I2@ INDI",
  "1 NAME Robert /Doe/",
  "1 SEX M",
  "1 FAMS @F1@",
  "1 _FSFTID L1AB-CDE",
  "0 @I3@ INDI",
  "1 NAME Mary /Roe/",
  "1 SEX F",
  "1 FAMS @F1@",
  "1 _FSFTID M2CD-EFG",
  "0 @F1@ FAM",
  "1 HUSB @I2@",
  "1 WIFE @I3@",
  "1 CHIL @I1@",
  "0 TRLR",
].join("\n");

async function writeOpfsFile(name: string, text: string) {
  const root = await navigator.storage.getDirectory();
  const fileHandle = await root.getFileHandle(name, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(text);
  await writable.close();
  return fileHandle;
}

describe("SynchronizeComponent", () => {
  async function renderPage(localGedcom = LOCAL_GEDCOM) {
    const gedcomDatabase = parseGedcomDatabase(parseGedcomRecords(localGedcom));
    await render(SynchronizeComponent, {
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

  it("asks for a FamilySearch file when none is chosen", async () => {
    await renderPage();

    expect(
      await screen.findByRole("button", { name: "Choose FamilySearch File" }),
    ).toBeTruthy();
    expect(document.body.textContent).toContain("getmyancestors");
  });

  it("shows each linked person's family on both sides", async () => {
    await renderPage();
    await TestBed.inject(SynchronizeService).setFamilySearchFile(
      await writeOpfsFile("familysearch.ged", FAMILYSEARCH_GEDCOM),
    );

    expect(
      await screen.findByText("familysearch.ged, downloaded 02 Dec 2026."),
    ).toBeTruthy();
    expect(screen.getByText("Missing Family Members (1)")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "John Doe" })).toHaveLength(2);
    expect(screen.getAllByText("John Doe (KWCB-QS1)")).toHaveLength(2);
    expect(screen.getByText("Father")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Robert Doe" })).toBeTruthy();
    expect(screen.getByText("Robert Doe (L1AB-CDE)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add EXID" })).toBeTruthy();

    expect(screen.getByText("Mother")).toBeTruthy();
    expect(screen.getByText("Not in my tree")).toBeTruthy();
    expect(screen.getByText("Mary Roe (M2CD-EFG)")).toBeTruthy();

    expect(screen.getByText("Linked People (1)")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Compare" }).getAttribute("href"),
    ).toBe("/synchronize/@I1@");
  });

  it("offers to replace a relative's id that FamilySearch doesn't have there", async () => {
    await renderPage(
      LOCAL_GEDCOM.replace(
        "1 FAMS @F1@",
        [
          "1 FAMS @F1@",
          "1 EXID ZZZZ-111",
          "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
        ].join("\n"),
      ),
    );
    await TestBed.inject(SynchronizeService).setFamilySearchFile(
      await writeOpfsFile("familysearch.ged", FAMILYSEARCH_GEDCOM),
    );

    expect(
      await screen.findByText(/Not their father on FamilySearch/),
    ).toBeTruthy();
    // In the family table, and in the "Not in This Download" table.
    expect(screen.getAllByRole("link", { name: "ZZZZ-111" })).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: "Robert Doe (L1AB-CDE)" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Replace EXID" })).toBeTruthy();
  });

  it("asks to keep one id for people with more than one", async () => {
    await renderPage(
      LOCAL_GEDCOM.replace(
        "1 FAMC @F1@",
        [
          "1 EXID ZZZZ-999",
          "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
          "1 FAMC @F1@",
        ].join("\n"),
      ),
    );
    await TestBed.inject(SynchronizeService).setFamilySearchFile(
      await writeOpfsFile("familysearch.ged", FAMILYSEARCH_GEDCOM),
    );

    expect(
      await screen.findByText("More Than One FamilySearch Id"),
    ).toBeTruthy();
    expect(screen.getByText("KWCB-QS1")).toBeTruthy();
    expect(screen.getByText("ZZZZ-999")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open editor" })).toBeTruthy();
    expect(await screen.findByText("Missing Family Members (0)")).toBeTruthy();
  });
});
