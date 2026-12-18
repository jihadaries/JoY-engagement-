import { describe, expect, it } from "vitest";
import { escapeFormula, parseCsv, toCsv } from "../../src/shared/csv";

describe("escapeFormula", () => {
  it.each(["=1+1", "+1", "-1", "@SUM(A1)", "\tx", "\rx"])("prefixes %j", (v) => {
    expect(escapeFormula(v)).toBe("'" + v);
  });
  it("leaves ordinary text alone", () => {
    expect(escapeFormula("نور")).toBe("نور");
    expect(escapeFormula("a=b")).toBe("a=b");
  });
});

describe("toCsv", () => {
  it("adds a BOM, CRLF endings, quoting and formula escaping", () => {
    const csv = toCsv([
      ["name", "word"],
      ["سارة, عمر", '=HYPERLINK("x")'],
      [3, null],
    ]);
    expect(csv).toBe('\uFEFFname,word\r\n"سارة, عمر","\'=HYPERLINK(""x"")"\r\n3,\r\n');
  });
});

describe("parseCsv", () => {
  it("round-trips quoted fields, embedded newlines and Arabic", () => {
    const rows = [
      ["display_name", "notes"],
      ["بيت \"سارة\"", "line1\nline2"],
    ];
    expect(parseCsv(toCsv(rows))).toEqual(rows);
  });
  it("skips blank lines and handles LF, CRLF and no trailing newline", () => {
    expect(parseCsv("a,b\n\n1,2\r\n,\n3,4")).toEqual([
      ["a", "b"],
      ["1", "2"],
      ["3", "4"],
    ]);
  });
});
