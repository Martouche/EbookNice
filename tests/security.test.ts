import assert from "node:assert/strict";
import { test } from "node:test";
import { localizePath, splitLocalePath } from "../lib/i18n/config";
import { safeInternalPath } from "../lib/safe-path";
import { isStorageUrl, isUuid, parseUuidList } from "../lib/validation";

const ID = "3f2b1c4d-0000-4000-8000-123456789abc";

test("safeInternalPath garde les chemins internes", () => {
  for (const path of ["/", "/compte", "/en/lieux/chez-pipo", "/explorer?category=plage&view=map", "/#envies"]) {
    assert.equal(safeInternalPath(path), path);
  }
});

test("safeInternalPath refuse tout ce qui sort du site", () => {
  const attacks = ["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/a/..//evil.com", "/.//evil.com", "https://evil.com", "javascript:alert(1)", "", null, undefined, 3];
  for (const attack of attacks) assert.equal(safeInternalPath(attack), "/compte", JSON.stringify(attack));
});

test("le préfixe de langue ne peut pas produire une URL externe", () => {
  for (const path of ["/en//evil.com", "/en/\\evil.com", "/en///evil.com"]) {
    const { path: inner } = splitLocalePath(path);
    assert.equal(new URL(localizePath(inner, "fr"), "https://nice-guide.app").origin, "https://nice-guide.app");
  }
  assert.deepEqual(splitLocalePath("/en/lieux/x"), { locale: "en", path: "/lieux/x" });
  assert.deepEqual(splitLocalePath("/en"), { locale: "en", path: "/" });
  assert.deepEqual(splitLocalePath("/english"), { locale: null, path: "/english" });
});

test("identifiants et listes", () => {
  assert.ok(isUuid(ID));
  assert.ok(!isUuid("1 or 1=1"));
  assert.deepEqual(parseUuidList([ID, ID], 5), [ID]);
  assert.equal(parseUuidList([ID, "x"], 5), null);
  assert.equal(parseUuidList("x", 5), null);
  assert.equal(parseUuidList([ID, ID], 1), null);
});

test("isStorageUrl n'accepte que notre Storage public", () => {
  const base = "https://abc.supabase.co";
  assert.ok(isStorageUrl(`${base}/storage/v1/object/public/places-images/a.webp`, base));
  assert.ok(!isStorageUrl("https://evil.com/storage/v1/object/public/a.webp", base));
  assert.ok(!isStorageUrl("javascript:alert(1)", base));
  assert.ok(!isStorageUrl(`${base}/auth/v1/x`, base));
});
