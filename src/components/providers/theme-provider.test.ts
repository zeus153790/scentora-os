import { describe, expect, it } from "vitest";

import { resolveThemePreference } from "@/components/providers/theme";

describe("resolveThemePreference", () => {
  it("keeps explicit preferences independent from the operating system", () => {
    expect(resolveThemePreference("light", true)).toBe("light");
    expect(resolveThemePreference("dark", false)).toBe("dark");
  });

  it("uses the operating-system preference only for system mode", () => {
    expect(resolveThemePreference("system", true)).toBe("dark");
    expect(resolveThemePreference("system", false)).toBe("light");
  });
});
