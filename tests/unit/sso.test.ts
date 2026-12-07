import { test } from "node:test";
import assert from "node:assert/strict";
import { isStudentEmail, isValidOtp, normaliseEmail } from "../../lib/mock/sso.ts";

test("accepts MOE student emails, any case and with spaces", () => {
  assert.ok(isStudentEmail("amy.tan@students.edu.sg"));
  assert.ok(isStudentEmail("  Amy.Tan@Students.EDU.sg "));
});

test("rejects every other domain (FR-02)", () => {
  for (const email of [
    "amy@gmail.com",
    "amy@students.edu.sg.evil.com",
    "amy@fake-students.edu.sg",
    "teacher@moe.edu.sg",
    "@students.edu.sg",
    "a b@students.edu.sg",
    "",
  ]) assert.equal(isStudentEmail(email), false, email);
});

test("normalises email to trimmed lowercase", () => {
  assert.equal(normaliseEmail(" Amy@Students.edu.SG "), "amy@students.edu.sg");
});

test("OTP must be exactly 6 digits", () => {
  assert.ok(isValidOtp("123456"));
  assert.ok(isValidOtp(" 000000 "));
  for (const otp of ["12345", "1234567", "12a456", ""]) assert.equal(isValidOtp(otp), false, otp);
});
