import { Component, computed, input, output, signal } from "@angular/core";

import type { GedcomDatabase } from "../../gedcom/gedcomDatabase";
import { recordLabel } from "../../util/record-label";
import { bestMatchRank, type MatchRank } from "../search/search.util";
import type { TabInformation } from "./gedcom-editor-interface";

interface ExistingRecord {
  tab: TabInformation;
  icon: string;
  label: string;
}

const maxResults = 10;

// A search box in the editor's "Add to Session" menu that finds a record
// already in the database (individual, family, source, repository or
// multimedia) by name or xref, so it can be opened as a session tab.
@Component({
  selector: "app-open-existing-record",
  templateUrl: "./open-existing-record.component.html",
})
export class OpenExistingRecordComponent {
  readonly workingDatabase = input.required<GedcomDatabase>();
  readonly opened = output<TabInformation>();

  readonly query = signal("");

  readonly records = computed<ExistingRecord[]>(() => {
    const database = this.workingDatabase();
    const types = [
      { type: "INDI", key: "individuals", icon: "bi-person" },
      { type: "FAM", key: "families", icon: "bi-people" },
      { type: "SOUR", key: "sources", icon: "bi-journal-bookmark" },
      { type: "REPO", key: "repositories", icon: "bi-building" },
      { type: "OBJE", key: "multimedias", icon: "bi-image" },
    ] as const;
    return types.flatMap(({ type, key, icon }) =>
      Object.keys(database[key]).map((xref) => {
        const tab = { type, xref };
        return { tab, icon, label: recordLabel(database, tab) };
      }),
    );
  });

  // The best matches for the query, by label or xref (with or without
  // its @ delimiters), exact matches first, then prefixes, then the rest.
  readonly results = computed<ExistingRecord[]>(() => {
    const query = this.query().trim();
    if (!query) return [];
    const ranked: { record: ExistingRecord; rank: MatchRank }[] = [];
    for (const record of this.records()) {
      const xref = record.tab.xref;
      const rank = bestMatchRank(
        [record.label, xref, xref.replace(/^@(.*)@$/, "$1")],
        query,
      );
      if (rank !== undefined) ranked.push({ record, rank });
    }
    return ranked
      .sort(
        (a, b) =>
          a.rank - b.rank || a.record.label.localeCompare(b.record.label),
      )
      .slice(0, maxResults)
      .map(({ record }) => record);
  });

  open(record: ExistingRecord) {
    this.query.set("");
    this.opened.emit(record.tab);
  }

  // Enter opens the top result, rather than submitting the editor's form.
  openFirstResult(event: Event) {
    event.preventDefault();
    const first = this.results()[0];
    if (first) this.open(first);
  }
}
