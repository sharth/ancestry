import { describe, expect, it } from "vitest";

import { sortBy } from "./sort-by";

describe("sortBy", () => {
  it("sorts by the first key, breaking ties with later keys", () => {
    const people = [
      { surname: "Smith", given: "John" },
      { surname: "Jones", given: "Mary" },
      { surname: "Smith", given: "Anne" },
    ];
    expect(
      sortBy(
        people,
        (person) => person.surname,
        (person) => person.given,
      ),
    ).toEqual([
      { surname: "Jones", given: "Mary" },
      { surname: "Smith", given: "Anne" },
      { surname: "Smith", given: "John" },
    ]);
  });

  it("leaves the input untouched", () => {
    const names = ["b", "a"];
    expect(sortBy(names, (name) => name)).toEqual(["a", "b"]);
    expect(names).toEqual(["b", "a"]);
  });
});
