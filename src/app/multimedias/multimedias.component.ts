import { Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomMultimedia } from "../../gedcom/gedcomMultimedia";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";

@Component({
  selector: "app-multimedias",
  imports: [RouterLink, GedcomEditorButtonComponent],
  templateUrl: "./multimedias.component.html",
  styleUrl: "./multimedias.component.css",
})
export class MultimediasComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  readonly vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const multimedias = Object.values(ancestryDatabase.multimedias);
    // Sort by the same label the template shows for each multimedia.
    const label = (multimedia: GedcomMultimedia) =>
      multimedia.title || multimedia.filePath || multimedia.xref;
    multimedias.sort((lhs, rhs) => label(lhs).localeCompare(label(rhs)));

    return { multimedias };
  });
}
