import { describe, expect, it } from "vitest";

import { AuthorizationError } from "@/modules/access/domain/authorization";
import { requireBearerAccessToken } from "@/modules/access/server/require-bearer-actor";

describe("requireBearerAccessToken", () => {
  it("accepts exactly one bearer credential", () => {
    expect(requireBearerAccessToken("Bearer valid.access.token")).toBe("valid.access.token");
  });

  it("rejects missing, malformed, or whitespace-separated credentials", () => {
    for (const value of [null, "", "Basic credentials", "Bearer", "Bearer first second"]) {
      expect(() => requireBearerAccessToken(value)).toThrow(AuthorizationError);
    }
  });
});
