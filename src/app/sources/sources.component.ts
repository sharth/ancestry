import { Component, computed, input } from "@angular/core";
import { RouterLink } from "@angular/router";

import type { GedcomResourceValue } from "../../database/ancestry.service";
import type { GedcomSource } from "../../gedcom/gedcomSource";
import { GedcomEditorButtonComponent } from "../gedcom-editor-button/gedcom-editor-button.component";

@Component({
  selector: "app-sources",
  imports: [RouterLink, GedcomEditorButtonComponent],
  templateUrl: "./sources.component.html",
  styleUrl: "./sources.component.css",
})
export class SourcesComponent {
  readonly gedcom = input.required<GedcomResourceValue>();
  readonly ancestryDatabase = computed(() => this.gedcom().gedcomDatabase);

  vm = computed(() => {
    const ancestryDatabase = this.ancestryDatabase();
    const sources = Object.values(ancestryDatabase.sources);
    // Sort by the same label the template shows for each source.
    const label = (source: GedcomSource) => source.abbr || source.xref;
    sources.sort((lhs, rhs) => label(lhs).localeCompare(label(rhs)));

    return { sources };
  });
}
