import { inputBinding, signal } from "@angular/core";
import { render, screen } from "@testing-library/angular/zoneless";
import { describe, expect, it, vi } from "vitest";

import {
  newGedcomDatabase,
  type GedcomDatabase,
} from "../../gedcom/gedcomDatabase";
import { newGedcomIndividual } from "../../gedcom/gedcomIndividual";
import { newGedcomMultimedia } from "../../gedcom/gedcomMultimedia";
import { newGedcomName } from "../../gedcom/gedcomName";
import { newGedcomRepository } from "../../gedcom/gedcomRepository";
import { newGedcomSource } from "../../gedcom/gedcomSource";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";
import { InputRecordXrefComponent } from "./input-record-xref.component";

type PickerType = "INDI" | "SOUR" | "REPO" | "OBJE";

async function renderPicker(
  type: PickerType,
  {
    database = newGedcomDatabase(),
    value = "",
    label,
    editor,
  }: {
    database?: GedcomDatabase;
    value?: string;
    label?: string;
    editor?: object;
  } = {},
) {
  return render(InputRecordXrefComponent, {
    bindings: [
      inputBinding("type", signal(type)),
      inputBinding("workingDatabase", signal(database)),
      inputBinding("value", signal(value)),
      ...(label === undefined ? [] : [inputBinding("label", signal(label))]),
    ],
    providers: editor ? [{ provide: GEDCOM_EDITOR, useValue: editor }] : [],
    waitForStableOnRender: true,
  });
}

describe("InputRecordXrefComponent", () => {
  describe.for([
    { type: "INDI", label: "Individual", xref: "@I7@" },
    { type: "SOUR", label: "Source", xref: "@S7@" },
    { type: "REPO", label: "Repository", xref: "@R7@" },
    { type: "OBJE", label: "Multimedia Record", xref: "@O7@" },
  ] as const)("for $type", ({ type, label, xref }) => {
    it(`is labelled ${label} by default`, async () => {
      await renderPicker(type);
      expect(screen.getByRole("combobox", { name: label })).toBeTruthy();
    });

    it("disables New and Edit without an editor", async () => {
      await renderPicker(type, { value: xref });
      expect(screen.getByRole("button", { name: /New/ })).toHaveProperty(
        "disabled",
        true,
      );
      expect(screen.getByRole("button", { name: /Edit/ })).toHaveProperty(
        "disabled",
        true,
      );
    });

    it("creates a new record and selects it", async () => {
      const openNewRecord = vi.fn().mockReturnValue(xref);
      const { fixture } = await renderPicker(type, {
        editor: { openNewRecord },
      });

      screen.getByRole("button", { name: /New/ }).click();

      expect(openNewRecord).toHaveBeenCalledExactlyOnceWith(type);
      expect(fixture.componentInstance.value()).toBe(xref);
    });

    it("opens the selected record", async () => {
      const openTab = vi.fn();
      await renderPicker(type, { value: xref, editor: { openTab } });

      screen.getByRole("button", { name: /Edit/ }).click();

      expect(openTab).toHaveBeenCalledWith({ type, xref });
    });

    it("disables Edit until a record is selected", async () => {
      await renderPicker(type, { editor: {} });
      expect(screen.getByRole("button", { name: /Edit/ })).toHaveProperty(
        "disabled",
        true,
      );
    });

    it("focuses its select when focus() is called", async () => {
      const { fixture } = await renderPicker(type);

      fixture.componentInstance.focus();
      await fixture.whenStable();

      expect(document.activeElement).toBe(screen.getByRole("combobox"));
    });
  });

  it("uses the given label", async () => {
    await renderPicker("INDI", { label: "Spouse" });
    expect(screen.getByRole("combobox", { name: "Spouse" })).toBeTruthy();
  });

  it("labels individuals by name, falling back to unnamed", async () => {
    const database = newGedcomDatabase({
      individuals: {
        "@I1@": newGedcomIndividual({
          xref: "@I1@",
          names: [newGedcomName({ givenName: "Ada", surname: "Byron" })],
        }),
        "@I2@": newGedcomIndividual({ xref: "@I2@" }),
      },
    });
    await renderPicker("INDI", { database });

    expect(
      screen.getByRole("option", { name: "Ada /Byron/ (@I1@)" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "Unnamed Person (@I2@)" }),
    ).toBeTruthy();
  });

  it("labels sources by abbreviation, falling back to untitled", async () => {
    const database = newGedcomDatabase({
      sources: {
        "@S1@": newGedcomSource({ xref: "@S1@", abbr: "Census" }),
        "@S2@": newGedcomSource({ xref: "@S2@" }),
      },
    });
    await renderPicker("SOUR", { database });

    expect(screen.getByRole("option", { name: "Census (@S1@)" })).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "Untitled Source (@S2@)" }),
    ).toBeTruthy();
  });

  it("labels repositories by name", async () => {
    const database = newGedcomDatabase({
      repositories: {
        "@R1@": newGedcomRepository({ xref: "@R1@", name: "FamilySearch" }),
      },
    });
    await renderPicker("REPO", { database });

    expect(screen.getByRole("option", { name: "FamilySearch" })).toBeTruthy();
  });

  it("labels multimedia by title, falling back to the xref", async () => {
    const database = newGedcomDatabase({
      multimedias: {
        "@O1@": newGedcomMultimedia({ xref: "@O1@", title: "Portrait" }),
        "@O2@": newGedcomMultimedia({ xref: "@O2@" }),
      },
    });
    await renderPicker("OBJE", { database });

    expect(screen.getByRole("option", { name: "Portrait" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "@O2@" })).toBeTruthy();
  });
});
