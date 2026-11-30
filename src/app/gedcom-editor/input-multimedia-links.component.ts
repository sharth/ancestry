import { Component, Injector, inject, input, model } from "@angular/core";
import { FormField, form, type FormValueControl } from "@angular/forms/signals";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import {
  multimediaLinkTitle,
  newGedcomMultimediaLink,
  type GedcomMultimediaCrop,
  type GedcomMultimediaLink,
} from "../../gedcom/gedcomMultimediaLink";
import { IdGenerator } from "../../util/id-generator";
import { focusLastEntry } from "./focus-last-entry";
import { InputMultimediaCropComponent } from "./input-multimedia-crop.component";
import { InputRecordXrefComponent } from "./input-record-xref.component";

@Component({
  selector: "app-input-multimedia-links",
  templateUrl: "./input-multimedia-links.component.html",
  styleUrl: "./input.component.css",
  host: { "[class.empty-list]": "collapseWhenEmpty() && form.length === 0" },
  imports: [FormField, InputMultimediaCropComponent, InputRecordXrefComponent],
})
export class InputMultimediaLinksComponent implements FormValueControl<
  GedcomMultimediaLink[]
> {
  readonly id = inject(IdGenerator).getId("input-multimedia-links");
  private readonly _injector = inject(Injector);

  readonly workingDatabase = input.required<GedcomDatabase>();
  /** Show only an add button, not a whole section, while the list is empty. */
  readonly collapseWhenEmpty = input(true);
  readonly value = model<GedcomMultimediaLink[]>([]);
  readonly form = form(this.value);
  readonly multimediaLinkTitle = multimediaLinkTitle;

  setCrop(index: number, crop: GedcomMultimediaCrop | undefined) {
    this.value.update((multimediaLinks) =>
      multimediaLinks.map((link, i) =>
        i === index ? { ...link, crop } : link,
      ),
    );
  }

  appendMultimediaLink() {
    this.value.update((multimediaLinks) => [
      ...multimediaLinks,
      newGedcomMultimediaLink(),
    ]);
    focusLastEntry(this.form, this._injector);
  }

  removeMultimediaLink(index: number) {
    this.value.update((multimediaLinks) => multimediaLinks.toSpliced(index, 1));
  }
}
