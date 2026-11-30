import { Injector, Component, input, model, inject } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import type { GedcomFactSharedWith } from "../../gedcom/gedcomFact";
import { IdGenerator } from "../../util/id-generator";
import { focusLastEntry } from "./focus-last-entry";
import { InputIndividualXrefComponent } from "./input-individual-xref.component";
import { InputListSectionComponent } from "./input-list-section.component";

@Component({
  selector: "app-input-shared-with",
  imports: [InputListSectionComponent, FormField, InputIndividualXrefComponent],
  templateUrl: "./input-shared-with.component.html",
  styleUrl: "./input.component.css",
  host: { "[class.empty-list]": "collapseWhenEmpty() && form.length === 0" },
})
export class InputSharedWithComponent implements FormValueControl<
  GedcomFactSharedWith[]
> {
  readonly id = inject(IdGenerator).getId("input-shared-with");
  private readonly _injector = inject(Injector);
  readonly workingDatabase = input.required<GedcomDatabase>();
  /** Show only an add button, not a whole section, while the list is empty. */
  readonly collapseWhenEmpty = input(true);
  readonly value = model<GedcomFactSharedWith[]>([]);
  readonly form = form(this.value);

  appendSharedEvent() {
    this.value.update((sharedWith) => [...sharedWith, { xref: "", role: "" }]);
    focusLastEntry(this.form, this._injector);
  }

  removeSharedEvent(index: number) {
    this.value.update((sharedWith) => sharedWith.toSpliced(index, 1));
  }
}
