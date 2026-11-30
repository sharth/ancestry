import { Component, computed, input } from "@angular/core";
import { RouterModule } from "@angular/router";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { labelledRecords } from "../../util/record-label";

@Component({
  selector: "app-multimedia-sources",
  templateUrl: "./multimedia-sources.component.html",
  styleUrl: "./multimedia.component.css",
  imports: [RouterModule],
})
export class MultimediaSourcesComponent {
  readonly ancestryDatabase = input.required<GedcomDatabase>();
  readonly xref = input.required<string>();

  /** Sources whose own record links to this multimedia object (SOUR.OBJE). */
  readonly sources = computed(() => {
    const xref = this.xref();
    return labelledRecords(this.ancestryDatabase(), "SOUR").filter((source) =>
      this.ancestryDatabase().sources[source.xref]?.multimediaLinks.some(
        (multimediaLink) => multimediaLink.xref === xref,
      ),
    );
  });
}
