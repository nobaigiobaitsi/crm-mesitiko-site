import test from "node:test";
import assert from "node:assert/strict";
import { socialStudioPostUrl, socialStudioUrl } from "../src/domain/socialStudio.ts";

const propertyId = "00000000-0000-4000-8000-000000000001";
test("Social Studio receives only the matching public listing", () => {
  for (const path of ["/retire-voula-tzakouzi-thea-thalassa/", "/διαμέρισμα-01/", "/akinita/lf-39268a60/"]) {
    const links = { [propertyId]: path, other: "/another-listing/" };
    const target = new URL(socialStudioPostUrl(links, propertyId));
    assert.equal(target.origin + target.pathname, socialStudioUrl);
    assert.deepEqual([...target.searchParams], [
      ["listing", new URL(path, "https://leafproperties.gr").href],
    ]);
    assert.ok(!target.href.includes(propertyId));
  }
});

test("An absent or invalid live listing never creates a post link", () => {
  for (const links of [null, [], {}, { other: "/another-listing/" }])
    assert.equal(socialStudioPostUrl(links, propertyId), null);
  for (const value of [
    null, 123, "", "/", "//other.example/", "https://other.example/",
    "/../private/", "/a/?token=secret", "/a/#private", "/%2Fevil/", "/a/b/",
  ])
    assert.equal(socialStudioPostUrl({ [propertyId]: value }, propertyId), null);
});
