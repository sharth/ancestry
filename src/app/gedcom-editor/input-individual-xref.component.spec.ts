import { inputBinding, signal } from "@angular/core";
import type { ComponentFixture } from "@angular/core/testing";
import { render, screen } from "@testing-library/angular/zoneless";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { newGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";
import { InputIndividualXrefComponent } from "./input-individual-xref.component";

describe("InputIndividualXrefComponent", () => {
  let fixture: ComponentFixture<InputIndividualXrefComponent>;
  let component: InputIndividualXrefComponent;

  beforeEach(async () => {
    const renderResult = await render(InputIndividualXrefComponent, {
      bindings: [inputBinding("workingDatabase", signal(newGedcomDatabase()))],
      waitForStableOnRender: true,
    });

    fixture = renderResult.fixture;
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("is labelled Individual by default", () => {
    expect(screen.getByRole("combobox", { name: "Individual" })).toBeTruthy();
  });

  it("disables the New button without an editor", () => {
    expect(screen.getByRole("button", { name: /New/ })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("disables the Edit button without an editor", () => {
    expect(screen.getByRole("button", { name: /Edit/ })).toHaveProperty(
      "disabled",
      true,
    );
  });
});

describe("InputIndividualXrefComponent with an editor", () => {
  it("creates a new individual and selects it", async () => {
    const openNewRecord = vi.fn().mockReturnValue("@I7@");
    const { fixture } = await render(InputIndividualXrefComponent, {
      bindings: [inputBinding("workingDatabase", signal(newGedcomDatabase()))],
      providers: [{ provide: GEDCOM_EDITOR, useValue: { openNewRecord } }],
      waitForStableOnRender: true,
    });

    screen.getByRole("button", { name: /New/ }).click();

    expect(openNewRecord).toHaveBeenCalledExactlyOnceWith("INDI");
    expect(fixture.componentInstance.value()).toBe("@I7@");
  });

  it("opens the selected individual", async () => {
    const openTab = vi.fn();
    await render(InputIndividualXrefComponent, {
      bindings: [
        inputBinding("workingDatabase", signal(newGedcomDatabase())),
        inputBinding("value", signal("@I3@")),
      ],
      providers: [{ provide: GEDCOM_EDITOR, useValue: { openTab } }],
      waitForStableOnRender: true,
    });

    screen.getByRole("button", { name: /Edit/ }).click();

    expect(openTab).toHaveBeenCalledWith({ type: "INDI", xref: "@I3@" });
  });

  it("disables Edit until an individual is selected", async () => {
    await render(InputIndividualXrefComponent, {
      bindings: [inputBinding("workingDatabase", signal(newGedcomDatabase()))],
      providers: [{ provide: GEDCOM_EDITOR, useValue: {} }],
      waitForStableOnRender: true,
    });

    expect(screen.getByRole("button", { name: /Edit/ })).toHaveProperty(
      "disabled",
      true,
    );
  });
});

describe("InputIndividualXrefComponent with a label", () => {
  it("uses the given label", async () => {
    await render(InputIndividualXrefComponent, {
      bindings: [
        inputBinding("workingDatabase", signal(newGedcomDatabase())),
        inputBinding("label", signal("Spouse")),
      ],
      waitForStableOnRender: true,
    });
    expect(screen.getByRole("combobox", { name: "Spouse" })).toBeTruthy();
  });
});
