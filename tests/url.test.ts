import { describe, it, expect } from "vitest";
import { normalizeUrl, hostOf, pageKey, slugFromUrl } from "@/lib/url";

describe("normalizeUrl", () => {
  it("adds https to a bare domain", () => expect(normalizeUrl("gigwise.com")).toBe("https://gigwise.com/"));
  it("keeps http", () => expect(normalizeUrl("http://example.com/a")).toBe("http://example.com/a"));
  it("drops the #fragment", () => expect(normalizeUrl("example.com/a#top")).toBe("https://example.com/a"));
  it("rejects junk", () => {
    expect(normalizeUrl("hello")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
    expect(normalizeUrl("ftp://example.com")).toBeNull();
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("pageKey (duplicate detection)", () => {
  it("treats www, capitals and trailing slash as the same page", () => {
    const keys = ["example.com", "https://www.example.com/", "EXAMPLE.com"].map((u) => pageKey(normalizeUrl(u)!));
    expect(new Set(keys).size).toBe(1);
  });
  it("keeps different pages apart", () => {
    expect(pageKey("https://a.com/x/")).not.toBe(pageKey("https://a.com/y/"));
  });
});

describe("labels", () => {
  it("hostOf strips www", () => expect(hostOf("https://www.gigwise.com/x")).toBe("gigwise.com"));
  it("slug is the last part of the path", () => {
    expect(slugFromUrl("https://a.com/")).toBe("home");
    expect(slugFromUrl("https://a.com/blog/2026/My-Post/")).toBe("my-post");
  });
});
