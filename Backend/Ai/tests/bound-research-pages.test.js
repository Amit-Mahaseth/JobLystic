import assert from "node:assert/strict";
import { test } from "node:test";
import { boundResearchPages } from "../src/services/CompanyResearch/BoundResearchPages.js";

test("bounds research page count and total content while retaining query diversity", () => {
  const searchResults = Array.from({ length: 4 }, (_, group) => ({
    web: Array.from({ length: 5 }, (_, page) => ({
      title: `Page ${group}-${page}`,
      url: `https://example.com/${group}-${page}`,
      description: "d".repeat(600),
      markdown: `${group}-${page}-` + "x".repeat(8_000),
    })),
  }));

  const pages = boundResearchPages(searchResults);

  assert.equal(pages.length, 4);
  assert.ok(pages.every((page) => page.content.length <= 6_000));
  assert.ok(pages.reduce((total, page) => total + page.content.length, 0) <= 24_000);
  assert.ok(pages.every((page) => page.title.length <= 250));
  assert.ok(pages.every((page) => page.description.length <= 500));
  assert.deepEqual(
    pages.slice(0, 4).map((page) => page.url),
    Array.from({ length: 4 }, (_, group) => `https://example.com/${group}-0`),
  );

  const pageCountBounded = boundResearchPages(
    Array.from({ length: 4 }, (_, group) => ({
      web: Array.from({ length: 5 }, (_, page) => ({
        title: `Page ${group}-${page}`,
        url: `https://example.com/count-${group}-${page}`,
        markdown: "short content",
      })),
    })),
  );
  assert.equal(pageCountBounded.length, 12);
});

test("deduplicates URLs across query groups without dropping later unique results", () => {
  const pages = boundResearchPages([
    {
      web: [
        { url: "https://example.com/shared", markdown: "first" },
        { url: "https://example.com/first", markdown: "first unique" },
      ],
    },
    {
      web: [
        { url: "https://example.com/shared", markdown: "duplicate" },
        { url: "https://example.com/second", markdown: "second unique" },
      ],
    },
  ]);

  assert.deepEqual(
    pages.map((page) => page.url),
    [
      "https://example.com/shared",
      "https://example.com/first",
      "https://example.com/second",
    ],
  );
});
