import { describe, expect, it } from "vitest";
import { ANCHORS, anchorBySlug } from "../app/anchors";
describe("anchors",()=>{it("covers campus work hospital cbd",()=>{expect(new Set(ANCHORS.map(a=>a.kind))).toEqual(new Set(["campus","work","hospital","cbd"]))});
it("maps prototype anchors to data catalogue",()=>{expect(anchorBySlug("melbourne-cbd")?.dataCampusSlug).toBe("rmit-city");expect(anchorBySlug("nope")?.slug).toBe("monash-clayton")})});
