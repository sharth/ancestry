import { inputBinding, signal } from "@angular/core";
import type { ComponentFixture } from "@angular/core/testing";
import { render, screen, within } from "@testing-library/angular/zoneless";
import { assert, beforeEach, describe, expect, it, vi } from "vitest";

import { newGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomRepository } from "../../gedcom/gedcomRepository";
import { GEDCOM_EDITOR } from "./gedcom-editor-interface";
import { InputRepositoryXrefComponent } from "./input-repository-xref.component";

describe("InputRepositoryXrefComponent", () => {
  let fixture: ComponentFixture<InputRepositoryXrefComponent>;
  let component: InputRepositoryXrefComponent;

  const workingDatabase = signal(
    newGedcomDatabase({
      repositories: {
        R1: newGedcomRepository({ xref: "R1", name: "Mock Repository 1" }),
      },
    }),
  );
  const value = signal("R1");

  beforeEach(async () => {
    const renderResult = await render(InputRepositoryXrefComponent, {
      bindings: [
        inputBinding("workingDatabase", workingDatabase),
        inputBinding("value", value),
      ],
      waitForStableOnRender: true,
    });

    fixture = renderResult.fixture;
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("should focus the select element when focus() is called", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const select =
      within(element).getByLabelText<HTMLSelectElement>("Repository");
    assert.isOk(select);

    component.focus();
    await fixture.whenStable();

    expect(document.activeElement).toBe(select);
  });
});

describe("InputRepositoryXrefComponent with an editor", () => {
  it("creates a new repository and selects it", async () => {
    const openNewRecord = vi.fn().mockReturnValue("@R7@");
    const { fixture } = await render(InputRepositoryXrefComponent, {
      bindings: [inputBinding("workingDatabase", signal(newGedcomDatabase()))],
      providers: [{ provide: GEDCOM_EDITOR, useValue: { openNewRecord } }],
      waitForStableOnRender: true,
    });

    screen.getByRole("button", { name: /New/ }).click();

    expect(openNewRecord).toHaveBeenCalledExactlyOnceWith("REPO");
    expect(fixture.componentInstance.value()).toBe("@R7@");
  });

  it("opens the selected repository", async () => {
    const openTab = vi.fn();
    await render(InputRepositoryXrefComponent, {
      bindings: [
        inputBinding("workingDatabase", signal(newGedcomDatabase())),
        inputBinding("value", signal("@R3@")),
      ],
      providers: [{ provide: GEDCOM_EDITOR, useValue: { openTab } }],
      waitForStableOnRender: true,
    });

    screen.getByRole("button", { name: /Edit/ }).click();

    expect(openTab).toHaveBeenCalledWith({ type: "REPO", xref: "@R3@" });
  });
});

describe("InputRepositoryXrefComponent without an editor", () => {
  it("disables New and Edit", async () => {
    await render(InputRepositoryXrefComponent, {
      bindings: [
        inputBinding("workingDatabase", signal(newGedcomDatabase())),
        inputBinding("value", signal("@R3@")),
      ],
      waitForStableOnRender: true,
    });

    expect(screen.getByRole("button", { name: /New/ })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByRole("button", { name: /Edit/ })).toHaveProperty(
      "disabled",
      true,
    );
  });
});
