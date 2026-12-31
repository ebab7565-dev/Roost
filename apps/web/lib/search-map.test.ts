import { describe, expect, it } from "vitest";
import { PRICE_PIN_COLOURS, pricePinColour, quintileEdges } from "../app/search/SearchMap";

describe("search map price pins", () => {
  it("colours cheaper greener and pricier redder by quintile", () => {
    const edges = quintileEdges([200, 250, 300, 350, 400, 450, 500, 550, 600, 700]);
    expect(pricePinColour(200, edges)).toBe(PRICE_PIN_COLOURS[0]);
    expect(pricePinColour(700, edges)).toBe(PRICE_PIN_COLOURS[4]);
    expect(PRICE_PIN_COLOURS[0]).toBe("#1e7d46");
    expect(PRICE_PIN_COLOURS[4]).toBe("#7c1d22");
  });
});
