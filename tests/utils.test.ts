import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration, getInitials, sanitizeDisplayName } from "@/lib/utils";

describe("Utility helpers", () => {
  it("formats bytes cleanly", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1 KB");
    expect(formatBytes(1048576)).toBe("1 MB");
  });

  it("formats presenter durations", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(125)).toBe("02:05");
    expect(formatDuration(3661)).toBe("01:01:01");
  });

  it("sanitizes filenames and computes initials", () => {
    expect(sanitizeDisplayName('my<>file:name?.pdf')).toBe("my__file_name_.pdf");
    expect(sanitizeDisplayName("report..v2.pdf")).toBe("report.v2.pdf");
    expect(getInitials("Alex Morgan")).toBe("AM");
    expect(getInitials("vault@example.com")).toBe("VE");
  });
});
