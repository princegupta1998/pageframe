import { describe, it, expect } from "vitest";
import { zipBaseName, localDate } from "@/lib/naming";

describe("ZIP name", () => {
  it("one site", () => expect(zipBaseName(["knowseafood.com", "knowseafood.com"], "2026-12-04")).toBe("knowseafood.com-2026-12-04"));
  it("several sites", () => expect(zipBaseName(["a.com", "b.com", "c.com"], "2026-12-04")).toBe("a.com-and-2-more-2026-12-04"));
  it("no odd characters", () => expect(zipBaseName(["staging.my site.com"], "2026-12-04")).toBe("staging.my-site.com-2026-12-04"));
  it("empty run", () => expect(zipBaseName([], "2026-12-04")).toBe("screenshots-2026-12-04"));
  it("local date format", () => expect(localDate(new Date(2026, 11, 4, 23, 59))).toBe("2026-12-04"));
});
