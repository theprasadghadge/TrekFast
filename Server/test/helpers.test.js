import test from "node:test";
import assert from "node:assert/strict";
import {
  escapeHtml,
  escapeRegex,
  isValidEmail,
  isValidHttpUrl,
  isValidPhone,
  normalizeEmail,
  normalizePhone,
  requireEmail,
  requireInt,
  requirePassword,
  requirePhone,
  requireString,
} from "../src/utils/helpers.js";

test("escapeHtml escapes HTML metacharacters", () => {
  assert.equal(
    escapeHtml(`<img src=x onerror="alert('x')">&`),
    "&lt;img src=x onerror=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;"
  );
  assert.equal(escapeHtml(null), "");
});

test("escapeRegex escapes regular expression special characters", () => {
  assert.equal(escapeRegex("a.b[c](d)"), "a\\.b\\[c\\]\\(d\\)");
});

test("email validation and normalization", () => {
  assert.equal(normalizeEmail("  User@Example.COM "), "user@example.com");
  assert.equal(isValidEmail("user@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(requireEmail("USER@example.com"), "user@example.com");
  assert.throws(() => requireEmail("bad"), /not valid/);
});

test("phone validation strips formatting", () => {
  assert.equal(normalizePhone("+91 98765 43210"), "919876543210");
  assert.equal(isValidPhone("9876543210"), true);
  assert.equal(isValidPhone("98765"), false);
  assert.equal(requirePhone("98765 43210"), "9876543210");
});

test("string and password validation", () => {
  assert.equal(requireString("  hello  ", "Name"), "hello");
  assert.equal(requireString("", "Nickname", { optional: true }), "");
  assert.throws(() => requireString("", "Name"), /required/);
  assert.equal(requirePassword("12345678"), "12345678");
  assert.throws(() => requirePassword("short"), /at least 8/);
});

test("integer and URL validation", () => {
  assert.equal(requireInt("5", "Count", { min: 1, max: 10 }), 5);
  assert.throws(() => requireInt("1.5", "Count"), /whole number/);
  assert.throws(() => requireInt("11", "Count", { min: 1, max: 10 }), /out of range/);
  assert.equal(isValidHttpUrl("https://example.com/a"), true);
  assert.equal(isValidHttpUrl("javascript:alert(1)"), false);
});
