import { Component, signal } from "@angular/core";
import { render, screen, within } from "@testing-library/angular/zoneless";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import {
  SortableTableComponent,
  type SortableColumn,
} from "./sortable-table.component";

interface Person {
  name: string;
  age: number;
}

@Component({
  imports: [SortableTableComponent],
  template: `
    <app-sortable-table [columns]="columns" [rows]="rows()" [trackBy]="byName">
      <ng-template let-person>
        <td>{{ person.name }}</td>
        <td>{{ person.age }}</td>
      </ng-template>
    </app-sortable-table>
  `,
})
class HostComponent {
  readonly columns: SortableColumn<Person>[] = [
    { header: "Name", sortKey: (person) => person.name },
    { header: "Age", sortKey: (person) => person.age },
  ];
  readonly rows = signal<Person[]>([
    { name: "Carol", age: 9 },
    { name: "alice", age: 30 },
    { name: "Bob", age: 30 },
  ]);
  readonly byName = (person: Person) => person.name;
}

function names(): string[] {
  return screen
    .getAllByRole("row")
    .slice(1)
    .map(
      (row) => within(row).getAllByRole("cell")[0]?.textContent.trim() ?? "",
    );
}

describe("SortableTableComponent", () => {
  it("starts sorted by the first column", async () => {
    await render(HostComponent);
    expect(names()).toEqual(["alice", "Bob", "Carol"]);
    expect(screen.getByRole("columnheader", { name: /Name/ }).ariaSort).toBe(
      "ascending",
    );
  });

  it("sorts numerically by a clicked column, breaking ties by the others", async () => {
    await render(HostComponent);
    await userEvent.click(screen.getByRole("button", { name: /Age/ }));
    expect(names()).toEqual(["Carol", "alice", "Bob"]);
  });

  it("reverses the order when the same column is clicked again", async () => {
    await render(HostComponent);
    await userEvent.click(screen.getByRole("button", { name: /Name/ }));
    expect(names()).toEqual(["Carol", "Bob", "alice"]);
    expect(screen.getByRole("columnheader", { name: /Name/ }).ariaSort).toBe(
      "descending",
    );
  });

  it("keeps tie-breaks ascending when the order is reversed", async () => {
    await render(HostComponent);
    await userEvent.click(screen.getByRole("button", { name: /Age/ }));
    await userEvent.click(screen.getByRole("button", { name: /Age/ }));
    expect(names()).toEqual(["alice", "Bob", "Carol"]);
  });
});
