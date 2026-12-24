import test from "node:test";
import assert from "node:assert/strict";
import { parsePlace, distanceKm } from "../src/geo.ts";

test("map pins and approximate neighborhoods are distinct", () => {
  const point = [33.987, 51.399];
  assert.deepEqual(parsePlace("https://maps.google.com/?q=33.987%2C51.399"), { point, approximate: false });
  assert.deepEqual(parsePlace("https://www.openstreetmap.org/#map=14/33.987/51.399"), { point, approximate: true });
  assert.equal(parsePlace("https://maps.google.com/?q=91,12"), undefined);
  assert.equal(parsePlace(null), undefined);
});

test("straight-line distances are in kilometers", () => {
  assert.equal(distanceKm([34, 51], [34, 51]), 0);
  assert.ok(Math.abs(distanceKm([0, 0], [1, 0]) - 111.195) < 0.01);
  assert.ok(distanceKm([33.987, 51.399], [33.989, 51.398]) < 0.25);
});
