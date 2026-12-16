import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { hashPassword, passwordProblem, verifyPassword } from "./password";
import { slugify } from "./slug";

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("mat-khau-du-dai");
    assert.match(hash, /^scrypt\$16384\$8\$1\$/);
    assert.equal(await verifyPassword("mat-khau-du-dai", hash), true);
    assert.equal(await verifyPassword("mat-khau-sai", hash), false);
  });

  it("salts every hash", async () => {
    assert.notEqual(await hashPassword("abcdefgh"), await hashPassword("abcdefgh"));
  });

  it("treats Unicode-equivalent Vietnamese input as the same password", async () => {
    const composed = "Mật khẩu";
    const decomposed = composed.normalize("NFD");
    const hash = await hashPassword(composed);
    assert.equal(await verifyPassword(decomposed, hash), true);
  });

  it("returns false for missing or malformed hashes", async () => {
    assert.equal(await verifyPassword("x", null), false);
    assert.equal(await verifyPassword("x", "bcrypt$abc"), false);
  });

  it("checks minimum length", () => {
    assert.ok(passwordProblem("1234567"));
    assert.equal(passwordProblem("12345678"), null);
  });
});

describe("slugify", () => {
  it("strips Vietnamese marks and đ", () => {
    assert.equal(slugify("Nhà trọ Hoa Sứ"), "nha-tro-hoa-su");
    assert.equal(slugify("Đặng Văn Định"), "dang-van-dinh");
  });

  it("collapses punctuation and trims dashes", () => {
    assert.equal(slugify("  Trọ 24/7 -- Quận 1! "), "tro-24-7-quan-1");
  });

  it("falls back when nothing usable is left", () => {
    assert.equal(slugify("!!!"), "workspace");
  });

  it("limits length without a trailing dash", () => {
    const s = slugify("a".repeat(39) + " bbbb");
    assert.ok(s.length <= 40);
    assert.ok(!s.endsWith("-"));
  });
});
