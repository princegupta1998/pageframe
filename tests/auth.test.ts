import { describe, it, expect } from "vitest";
import { sanitizeLogin, authHeader, loginStore, loginFor } from "@/lib/auth";
import { passcodeOk } from "@/lib/passcode";

describe("staging login", () => {
  it("ignores empty input", () => {
    expect(sanitizeLogin(null)).toBeNull();
    expect(sanitizeLogin({ username: "", password: "" })).toBeNull();
  });
  it("builds a Basic auth header", () => {
    expect(authHeader({ username: "shivam", password: "p@ss" })).toBe("Basic " + Buffer.from("shivam:p@ss").toString("base64"));
  });
  it("is only sent to the host that asked for it", () => {
    loginStore.run({ username: "u", password: "p", host: "staging.example.com" }, () => {
      expect(loginFor("https://staging.example.com/page")).not.toBeNull();
      expect(loginFor("https://www.staging.example.com/")).not.toBeNull();
      expect(loginFor("https://example.com/")).toBeNull();
      expect(loginFor("https://evil.com/staging.example.com")).toBeNull();
    });
  });
  it("nothing outside a request", () => expect(loginFor("https://staging.example.com/")).toBeNull());
});

describe("passcode", () => {
  it("open when no passcode is configured", () => expect(passcodeOk("")).toBe(true));
});
