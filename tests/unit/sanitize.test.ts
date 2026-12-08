import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanLine, cleanMultiline, hasAngleBrackets } from "../../lib/sanitize.ts";

test("one-line clean-up: invisible characters, whitespace, length", () => {
  assert.equal(cleanLine("  Ah​   Boy\u0007 ", 30), "Ah Boy");
  assert.equal(cleanLine("abc‮def", 30), "abcdef", "bidi override removed");
  assert.equal(cleanLine("x".repeat(50), 10), "x".repeat(10));
  assert.equal(cleanLine("line1\nline2", 30), "line1 line2");
  assert.equal(cleanLine(42, 10), "");
  assert.equal(cleanLine("ＭＥＤＩＵＭ", 10), "MEDIUM", "full-width letters normalised");
});

test("multi-line clean-up keeps address line breaks", () => {
  assert.equal(cleanMultiline(" Blk 123  \r\n\r\n\r\n\r\n #05-67 ​\n Singapore 123456 ", 200), "Blk 123\n\n#05-67\nSingapore 123456");
});

test("angle brackets are flagged for short labels", () => {
  assert.ok(hasAngleBrackets("<script>"));
  assert.ok(!hasAngleBrackets("Ah Boy"));
});
