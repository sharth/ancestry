import { Component, Injector, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import {
  newGedcomRepositoryLink,
  type GedcomRepositoryLink,
} from "../../gedcom/gedcomRepositoryLink";
import { focusLastEntry } from "./focus-last-entry";
import { InputListSectionComponent } from "./input-list-section.component";
import { InputRepositoryCallNumbersComponent } from "./input-repository-call-numbers.component";
import { InputRepositoryXrefComponent } from "./input-repository-xref.component";

@Component({
  selector: "app-input-repository-links",
  templateUrl: "./input-repository-links.component.html",
  styleUrl: "./input.component.css",
  imports: [
    InputListSectionComponent,
    FormField,
    InputRepositoryCallNumbersComponent,
    InputRepositoryXrefComponent,
  ],
})
export class InputRepositoryLinksComponent implements FormValueControl<
  GedcomRepositoryLink[]
> {
  private readonly _injector = inject(Injector);

  readonly workingDatabase = input.required<GedcomDatabase>();
  readonly value = model<GedcomRepositoryLink[]>([]);
  readonly form = form(this.value);

  appendLink() {
    this.value.update((repositoryLinks) => [
      ...repositoryLinks,
      // Start with one empty call number, since most links have one. The
      // user can still remove it, and an empty one isn't serialized.
      newGedcomRepositoryLink({ callNumbers: [""] }),
    ]);
    focusLastEntry(this.form, this._injector);
  }

  removeLink(index: number) {
    this.value.update((repositoryLinks) => repositoryLinks.toSpliced(index, 1));
  }
}
