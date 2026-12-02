import { Component, input, output } from "@angular/core";

/**
 * The section around one of the editor's lists: a collapsible header with
 * the list's name, its length and an add button, and the entries below it.
 * With collapseWhenEmpty, an empty list is just its add button.
 */
@Component({
  selector: "app-input-list-section",
  templateUrl: "./input-list-section.component.html",
  styleUrls: ["./input.component.css"],
  // Lay the section out as if it were the list component's own content.
  styles: ":host { display: contents; }",
})
export class InputListSectionComponent {
  readonly heading = input.required<string>();
  readonly addLabel = input.required<string>();
  readonly count = input.required<number>();
  readonly collapseWhenEmpty = input(false);
  readonly add = output();
}
