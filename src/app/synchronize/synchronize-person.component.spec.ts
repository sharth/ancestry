import { inputBinding, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular/zoneless";
import { describe, expect, it } from "vitest";

import { newGedcomResourceValue } from "../../database/ancestry.service";
import { SynchronizeService } from "../../database/synchronize.service";
import { parseGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { parseGedcomRecords } from "../../gedcom/gedcomRecord";
import { SynchronizePersonComponent } from "./synchronize-person.component";

const LOCAL_GEDCOM = [
  "0 HEAD",
  "0 @I1@ INDI",
  "1 NAME John /Doe/",
  "1 SEX M",
  "1 BIRT",
  "2 DATE 8 JAN 1900",
  "2 PLAC Boston",
  "1 DEAT",
  "2 DATE 1970",
  "1 EXID KWCB-QS1",
  "2 TYPE https://gedcom.io/exid-type/FamilySearch-PersonId",
  "0 TRLR",
].join("\n");

const FAMILYSEARCH_GEDCOM = [
  "0 HEAD",
  "1 DATE 02 Dec 2026",
  "0 @I1@ INDI",
  "1 NAME John /Doe/",
  "1 SEX M",
  "1 BIRT",
  "2 DATE 08 January 1900",
  "2 PLAC Boston",
  "1 DEAT",
  "2 DATE 1971",
  "1 _FSFTID KWCB-QS1",
  "1 SOUR @S1@",
  "0 @S1@ SOUR",
  "1 TITL Massachusetts Deaths",
  "1 PUBL https://familysearch.org/ark:/61903/1:1:AAAA",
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

describe("SynchronizePersonComponent", () => {
  it("shows a linked person's differences with FamilySearch", async () => {
    const gedcomDatabase = parseGedcomDatabase(
      parseGedcomRecords(LOCAL_GEDCOM),
    );
    await render(SynchronizePersonComponent, {
      providers: [provideRouter([])],
      bindings: [
        inputBinding(
          "gedcom",
          signal(newGedcomResourceValue({ gedcomDatabase })),
        ),
        inputBinding("xref", signal("@I1@")),
      ],
      waitForStableOnRender: true,
    });
    await TestBed.inject(SynchronizeService).setFamilySearchFile(
      await writeOpfsFile("familysearch.ged", FAMILYSEARCH_GEDCOM),
    );

    expect(await screen.findByText(/2 differences/)).toBeTruthy();
    const rows = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) =>
        [...row.querySelectorAll("th, td")].map((cell) =>
          cell.textContent.trim(),
        ),
      );
    expect(rows).toEqual([
      ["Name", "John Doe", "John Doe", "Same"],
      ["Sex", "Male", "Male", "Same"],
      ["Birth", "8 Jan 1900, Boston", "08 January 1900, Boston", "Same"],
      ["Death", "1970", "1971", "Different"],
      ["Source", "", "Massachusetts Deaths", "Only on FamilySearch"],
    ]);
    expect(
      screen
        .getByRole("link", { name: "Massachusetts Deaths" })
        .getAttribute("href"),
    ).toBe("https://familysearch.org/ark:/61903/1:1:AAAA");
  });
});
