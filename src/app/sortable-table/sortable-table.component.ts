import { NgTemplateOutlet } from "@angular/common";
import {
  Component,
  computed,
  contentChild,
  input,
  linkedSignal,
  TemplateRef,
} from "@angular/core";

/** One column of a sortable table: its header, and the value its rows
 * sort by. Strings compare with localeCompare, numbers numerically. */
export interface SortableColumn<Row> {
  header: string;
  sortKey: (row: Row) => string | number;
}

/**
 * A Bootstrap striped table whose rows can be sorted by clicking a column
 * header (again to reverse it). The page gives the columns, the rows and
 * an `<ng-template let-row>` holding one `<td>` per column; this owns the
 * header row and the order. Ties are broken by the other columns, left to
 * right, always ascending.
 */
@Component({
  selector: "app-sortable-table",
  imports: [NgTemplateOutlet],
  templateUrl: "./sortable-table.component.html",
})
export class SortableTableComponent<Row> {
  readonly columns = input.required<readonly SortableColumn<Row>[]>();
  readonly rows = input.required<readonly Row[]>();
  /** Which column the rows start sorted by. */
  readonly initialSortColumn = input(0);
  /** Identifies a row, for `@for`'s track. */
  readonly trackBy = input.required<(row: Row) => unknown>();

  readonly cells =
    contentChild.required<TemplateRef<{ $implicit: Row }>>(TemplateRef);

  readonly sort = linkedSignal(() => ({
    column: this.initialSortColumn(),
    descending: false,
  }));

  readonly sortedRows = computed(() => {
    const columns = this.columns();
    const { column, descending } = this.sort();
    const sortKey = columns[column]?.sortKey;
    const direction = descending ? -1 : 1;
    const tieBreaks = columns.filter((_, index) => index !== column);
    return this.rows().toSorted((lhs, rhs) => {
      if (sortKey) {
        const result = compare(sortKey(lhs), sortKey(rhs)) * direction;
        if (result !== 0) return result;
      }
      for (const tieBreak of tieBreaks) {
        const result = compare(tieBreak.sortKey(lhs), tieBreak.sortKey(rhs));
        if (result !== 0) return result;
      }
      return 0;
    });
  });

  sortBy(column: number) {
    this.sort.update((sort) => ({
      column,
      descending: sort.column === column && !sort.descending,
    }));
  }

  ariaSort(column: number): "ascending" | "descending" | "none" {
    const sort = this.sort();
    if (sort.column !== column) return "none";
    return sort.descending ? "descending" : "ascending";
  }
}

function compare(lhs: string | number, rhs: string | number): number {
  return typeof lhs === "number" && typeof rhs === "number"
    ? lhs - rhs
    : String(lhs).localeCompare(String(rhs));
}
