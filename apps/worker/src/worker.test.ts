import { describe, expect, it } from "vitest";
import { listJobs } from "./index";
describe("worker", () => it("registers freshness and gtfs jobs", () => {
  expect(listJobs()).toContain("freshness"); expect(listJobs()).toContain("gtfs-refresh");
}));
