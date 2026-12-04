import { describe, it, expect } from "vitest";
import { checkHost } from "@/lib/guard";

// SSRF protection: none of these may ever be screenshotted
describe("checkHost blocks private and local addresses", () => {
  const blocked = ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "0.0.0.0",
    "100.64.0.1", "::1", "[::1]", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "localhost", "printer.local", "db.internal"];
  for (const host of blocked) it(host, async () => expect(await checkHost(host)).toBe("private"));
  it("allows a public IP", async () => expect(await checkHost("93.184.215.14")).toBe("ok"));
});
