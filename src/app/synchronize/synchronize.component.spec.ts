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
  "1 EXID KWCB-QS1",
  "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
  "1 BIRT",
  "2 DATE 1900",
  "0 TRLR",
].join("\n");

const FAMILYSEARCH_GEDCOM = [
  "0 HEAD",
  "1 SOUR getmyancestors",
  "1 DATE 02 Dec 2026",
  "0 @I1@ INDI",
  "1 NAME John /Doe/",
  "1 BIRT",
  "2 DATE 1901",
  "1 _FSFTID KWCB-QS1",
  "0 @I2@ INDI",
  "1 NAME Mary /Roe/",
  "1 _FSFTID L1AB-CDE",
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
  async function renderPage() {
    const gedcomDatabase = parseGedcomDatabase(
      parseGedcomRecords(LOCAL_GEDCOM),
    );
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

  it("groups people and compares a linked person", async () => {
    await renderPage();
    await TestBed.inject(SynchronizeService).setFamilySearchFile(
      await writeOpfsFile("familysearch.ged", FAMILYSEARCH_GEDCOM),
    );

    expect(
      await screen.findByText("familysearch.ged, downloaded 02 Dec 2026."),
    ).toBeTruthy();
    expect(screen.getByText("Linked (1)")).toBeTruthy();
    expect(screen.getByText("Only on FamilySearch (1)")).toBeTruthy();
    expect(screen.getByText("Mary Roe")).toBeTruthy();

    screen.getByRole("button", { name: "Compare (1)" }).click();

    const birth = await screen.findByRole("rowheader", { name: "Birth" });
    expect(birth.parentElement?.textContent).toContain("1900");
    expect(birth.parentElement?.textContent).toContain("1901");
    expect(birth.parentElement?.textContent).toContain("Different");
  });
});
