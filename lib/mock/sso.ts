// Mock school SSO rules (FR-01, FR-02). Pure functions: unit-tested in tests/unit/sso.test.ts.

/** All MOE students share this domain, so it proves "is a student", not "which school". */
export const STUDENT_EMAIL_RE = /^[^@\s]+@students\.edu\.sg$/i;

/** Shown on the OTP screen in demo mode. Any 6 digits are accepted. */
export const DEMO_OTP_HINT = "123456";

export const NOT_STUDENT_MESSAGE = "Only MOE student accounts can access UniShare.";

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isStudentEmail(email: string): boolean {
  return STUDENT_EMAIL_RE.test(normaliseEmail(email));
}

export function isValidOtp(otp: string): boolean {
  return /^\d{6}$/.test(otp.trim());
}
