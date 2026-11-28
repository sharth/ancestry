import { inputBinding, signal } from "@angular/core";
import type { ComponentFixture } from "@angular/core/testing";
import { render, screen } from "@testing-library/angular/zoneless";
import { produce } from "immer";
import { assert, beforeEach, describe, expect, it } from "vitest";

import { newGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomMultimedia } from "../../gedcom/gedcomMultimedia";
import { EditorMultimediaFilesComponent } from "./editor-multimedia-files.component";

describe("EditorMultimediaFilesComponent", () => {
  const originalDatabase = newGedcomDatabase({
    multimedias: {
      "@O1@": newGedcomMultimedia({ xref: "@O1@", filePath: "old.png" }),
      "@O2@": newGedcomMultimedia({ xref: "@O2@", filePath: "shared.png" }),
    },
  });
  const workingDatabase = signal(originalDatabase);
  let fixture: ComponentFixture<EditorMultimediaFilesComponent>;
  let component: EditorMultimediaFilesComponent;

  beforeEach(async () => {
    workingDatabase.set(originalDatabase);
    ({ fixture } = await render(EditorMultimediaFilesComponent, {
      bindings: [
        inputBinding("originalDatabase", () => originalDatabase),
        inputBinding("workingDatabase", workingDatabase),
      ],
    }));
    component = fixture.componentInstance;
  });

  function setFilePath(xref: string, filePath: string) {
    workingDatabase.update(
      produce((draft) => {
        const multimedia = draft.multimedias[xref];
        assert(multimedia);
        multimedia.filePath = filePath;
      }),
    );
  }

  it("lists nothing when no file path changed", () => {
    expect(component.pendingMultimedias()).toEqual([]);
    expect(component.unlinkedMultimediaFiles()).toEqual([]);
  });

  it("lists a replaced file that nothing links to any more", async () => {
    setFilePath("@O1@", "new.png");
    await fixture.whenStable();

    expect(component.unlinkedMultimediaFiles()).toEqual([
      { xref: "@O1@", oldPath: "old.png", stillLinkedFrom: [] },
    ]);
  });

  it("says which records still link to a replaced file", async () => {
    setFilePath("@O1@", "shared.png");
    setFilePath("@O2@", "other.png");
    await fixture.whenStable();

    expect(component.unlinkedMultimediaFiles()).toEqual([
      { xref: "@O1@", oldPath: "old.png", stillLinkedFrom: [] },
      { xref: "@O2@", oldPath: "shared.png", stillLinkedFrom: ["O1"] },
    ]);
  });

  it("lists a pending file to copy", async () => {
    const file = new File(["png"], "IMG_0042.PNG");
    workingDatabase.update(
      produce((draft) => {
        const multimedia = draft.multimedias["@O1@"];
        assert(multimedia);
        multimedia.filePath = "census.png";
        multimedia.pendingFile = file;
      }),
    );

    expect(
      await screen.findByRole("cell", { name: "IMG_0042.PNG" }),
    ).toBeTruthy();
    expect(screen.getByRole("cell", { name: "census.png" })).toBeTruthy();
  });
});
