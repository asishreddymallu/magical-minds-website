import { describe, expect, it } from "vitest";
import { WEEKDAYS, describeClassDays, weekStrip } from "./class-days";

describe("weekStrip", () => {
  it("lists the seven days from Monday, marking only the class days", () => {
    const strip = weekStrip([
      { day: "Tuesday", time: "5:00 pm" },
      { day: "Thursday", time: "5:00 pm" },
    ]);

    expect(strip.map(({ day }) => day)).toEqual([...WEEKDAYS]);
    expect(strip.filter(({ marked }) => marked).map(({ day }) => day)).toEqual(["Tuesday", "Thursday"]);
  });

  it("gives each day a three-letter form for wider screens and an initial for phones", () => {
    const [monday, , , , , saturday] = weekStrip([]);

    expect(monday).toMatchObject({ abbr: "Mon", initial: "M", marked: false });
    expect(saturday).toMatchObject({ abbr: "Sat", initial: "S" });
  });

  it("marks nothing when no day is given", () => {
    expect(weekStrip([]).every(({ marked }) => !marked)).toBe(true);
  });
});

describe("describeClassDays", () => {
  it("says the days once, then the time, when they share it", () => {
    expect(
      describeClassDays([
        { day: "Thursday", time: "5:00 pm" },
        { day: "Tuesday", time: "5:00 pm" },
      ]),
    ).toBe("Tuesday and Thursday, 5:00 pm");
  });

  it("gives each day its own time when they differ", () => {
    expect(
      describeClassDays([
        { day: "Saturday", time: "10:00 am" },
        { day: "Tuesday", time: "5:00 pm" },
      ]),
    ).toBe("Tuesday at 5:00 pm and Saturday at 10:00 am");
  });

  it("reads a list of three, and a single day", () => {
    expect(
      describeClassDays([
        { day: "Monday", time: "5 pm" },
        { day: "Wednesday", time: "5 pm" },
        { day: "Friday", time: "5 pm" },
      ]),
    ).toBe("Monday, Wednesday and Friday, 5 pm");
    expect(describeClassDays([{ day: "Sunday", time: "9 am" }])).toBe("Sunday, 9 am");
  });

  it("says nothing for no days", () => {
    expect(describeClassDays([])).toBe("");
  });
});
