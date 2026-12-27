import { describe, expect, it } from "vitest";
import { campuses, tables } from "./index";
describe("db seed", () => {
  it("Monash Clayton is first", () => expect(campuses[0].slug).toBe("monash-clayton"));
  it("canonical tables exist", () => expect(tables).toContain("raw_observations"));
});
