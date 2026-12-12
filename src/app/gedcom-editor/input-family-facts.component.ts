import { Component, Injector, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { newGedcomFact, type GedcomFact } from "../../gedcom/gedcomFact";
import { gedcomFamilyFacts } from "../../gedcom/gedcomFactMetadata";
import { focusLastEntry } from "./focus-last-entry";
import { InputFactComponent } from "./input-fact.component";
import { InputListSectionComponent } from "./input-list-section.component";

@Component({
  selector: "app-input-family-facts",
  imports: [InputListSectionComponent, FormField, InputFactComponent],
  templateUrl: "./input-family-facts.component.html",
  styleUrl: "./input.component.css",
})
export class InputFamilyFactsComponent implements FormValueControl<
  GedcomFact[]
> {
  private readonly _injector = inject(Injector);

  readonly workingDatabase = input.required<GedcomDatabase>();
  readonly value = model<GedcomFact[]>([]);
  readonly form = form(this.value);
  readonly tags = gedcomFamilyFacts;

  appendEvent() {
    this.value.update((events) => [...events, newGedcomFact()]);
    focusLastEntry(this.form, this._injector);
  }

  removeEvent(index: number) {
    this.value.update((events) => events.toSpliced(index, 1));
  }
}
