import { inputBinding, signal } from "@angular/core";
import type { ComponentFixture } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { render, screen } from "@testing-library/angular/zoneless";
import { userEvent } from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { newGedcomDatabase } from "../../gedcom/gedcomDatabase";
import { InputSourceCitationsComponent } from "./input-source-citations.component";

describe("InputSourceCitationsComponent", () => {
  let fixture: ComponentFixture<InputSourceCitationsComponent>;
  let component: InputSourceCitationsComponent;

  beforeEach(async () => {
    const renderResult = await render(InputSourceCitationsComponent, {
      providers: [provideRouter([])],
      bindings: [inputBinding("workingDatabase", signal(newGedcomDatabase()))],
    });

    fixture = renderResult.fixture;
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("focuses the new citation's source picker when a citation is added", async () => {
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Add citation" }));
    await fixture.whenStable();

    expect(document.activeElement).toBe(screen.getByRole("combobox"));
  });
});
