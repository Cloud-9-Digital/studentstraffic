import assert from "node:assert/strict";
import { test } from "node:test";

import { blogPageTitle } from "../lib/blog-page-title";
import { programCampusCity } from "../lib/program-campus";

test("constituent college programmes use their own campus", () => {
  assert.equal(programCampusCity("anna-university", "anna-university-pkt-be-cse"), "Pattukkottai");
  assert.equal(programCampusCity("anna-university", "anna-university-tut-be-civil"), "Thoothukudi");
  assert.equal(programCampusCity("anna-university", "anna-university-bit-be-cse-ai-ml"), "Tiruchirappalli");
  assert.equal(programCampusCity("anna-university", "anna-university-ceg-be-cse"), undefined);
  assert.equal(programCampusCity("another-university", "anna-university-pkt-be-cse"), undefined);
});

test("blog titles use one terminal Students Traffic brand suffix", () => {
  const expected = "Study in Kazakhstan | Students Traffic";
  assert.equal(blogPageTitle("Study in Kazakhstan"), expected);
  assert.equal(blogPageTitle(expected), expected);
  assert.equal(blogPageTitle("Study in Kazakhstan | students traffic | Students Traffic  "), expected);
  assert.equal(blogPageTitle("Students Traffic"), "Students Traffic");
});
