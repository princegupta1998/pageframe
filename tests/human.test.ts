import { describe, it, expect } from "vitest";

describe("human pass", async () => {
  process.env.SESSION_SECRET = "test-secret";
  const { issuePass, passValid } = await import("@/lib/human");
  it("a fresh pass is valid", () => expect(passValid(issuePass().pass)).toBe(true));
  it("an expired pass is refused", () => {
    const { pass } = issuePass(Date.now() - 31 * 60_000);
    expect(passValid(pass)).toBe(false);
  });
  it("a forged pass is refused", () => {
    const exp = Date.now() + 3600_000;
    expect(passValid(`${exp}.forgedsignature`)).toBe(false);
    expect(passValid(`${exp + 999999}.${issuePass().pass.split(".")[1]}`)).toBe(false);
  });
  it("junk is refused", () => {
    expect(passValid("")).toBe(false);
    expect(passValid("abc")).toBe(false);
    expect(passValid(null)).toBe(false);
  });
});
