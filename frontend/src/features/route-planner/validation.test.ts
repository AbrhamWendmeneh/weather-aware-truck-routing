import { describe, expect, it } from "vitest";
import { REQUEST } from "@/test/fixtures";
import {
  defaultPlan,
  differsFromRequest,
  fromApiDetails,
  fromRequest,
  toRequest,
  validatePlan,
} from "./validation";

const NOW = new Date("2030-01-14T12:00:00Z");
const valid = fromRequest(REQUEST);

describe("validatePlan", () => {
  it("accepts a complete plan", () => {
    expect(validatePlan(valid, NOW)).toEqual({});
  });

  it("requires every field on an empty form", () => {
    expect(Object.keys(validatePlan({ ...defaultPlan(NOW), date: "" }, NOW)).sort()).toEqual([
      "departure",
      "destination",
      "loadWeight",
      "origin",
    ]);
  });

  it("defaults to a 25 mile interval", () => {
    expect(defaultPlan().interval).toBe(25);
  });

  it.each(["0", "-500", "abc", "", "Infinity"])("rejects load weight %j", (loadWeight) => {
    expect(validatePlan({ ...valid, loadWeight }, NOW).loadWeight).toBeTruthy();
  });

  it("rejects identical origin and destination", () => {
    const errors = validatePlan({ ...valid, destination: valid.origin }, NOW);
    expect(errors.destination).toMatch(/different/);
  });

  it("rejects a departure in the past", () => {
    expect(validatePlan({ ...valid, date: "2029-12-31" }, NOW).departure).toMatch(/past/);
  });
});

describe("request mapping", () => {
  it("keeps the same instant through form values and back", () => {
    const request = toRequest(valid);
    expect(new Date(request!.departure_at).getTime()).toBe(
      new Date(REQUEST.departure_at).getTime(),
    );
    expect(differsFromRequest(valid, REQUEST)).toBe(false);
    expect(differsFromRequest({ ...valid, loadWeight: "1" }, REQUEST)).toBe(true);
  });

  it("maps backend field errors to form fields", () => {
    expect(fromApiDetails({ load_weight_lb: ["Too heavy."], "origin.id": ["Unknown."] })).toEqual({
      loadWeight: "Too heavy.",
      origin: "Unknown.",
    });
  });
});
