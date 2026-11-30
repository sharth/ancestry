import type { ComponentFixture } from "@angular/core/testing";
import { render } from "@testing-library/angular/zoneless";
import { beforeEach, describe, expect, it } from "vitest";

import { InputUnknownRecordsComponent } from "./input-unknown-records.component";

describe("InputUnknownRecordsComponent", () => {
  let fixture: ComponentFixture<InputUnknownRecordsComponent>;
  let component: InputUnknownRecordsComponent;

  beforeEach(async () => {
    const renderResult = await render(InputUnknownRecordsComponent);

    fixture = renderResult.fixture;
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
