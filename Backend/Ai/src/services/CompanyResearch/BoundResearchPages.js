const MAX_RESEARCH_PAGES = 12;
const MAX_PAGE_CONTENT_CHARS = 6_000;
const MAX_TOTAL_CONTENT_CHARS = 24_000;

export function boundResearchPages(searchResults) {
  const pageGroups = searchResults.map((result) =>
    (result.web ?? []).filter((page) => page.url),
  );
  const selectedPages = [];
  const seenUrls = new Set();
  let totalContentChars = 0;

  for (
    let pageIndex = 0;
    selectedPages.length < MAX_RESEARCH_PAGES &&
    totalContentChars < MAX_TOTAL_CONTENT_CHARS;
    pageIndex += 1
  ) {
    const hasPageAtIndex = pageGroups.some((group) => Boolean(group[pageIndex]));
    for (const group of pageGroups) {
      const page = group[pageIndex];
      if (!page || seenUrls.has(page.url)) {
        continue;
      }

      seenUrls.add(page.url);
      const remainingChars = MAX_TOTAL_CONTENT_CHARS - totalContentChars;
      const content = String(page.markdown ?? "").slice(
        0,
        Math.min(MAX_PAGE_CONTENT_CHARS, remainingChars),
      );
      totalContentChars += content.length;
      selectedPages.push({
        title: String(page.title ?? "").slice(0, 250),
        url: page.url,
        description: String(page.description ?? "").slice(0, 500),
        content,
      });

      if (
        selectedPages.length >= MAX_RESEARCH_PAGES ||
        totalContentChars >= MAX_TOTAL_CONTENT_CHARS
      ) {
        break;
      }
    }

    if (!hasPageAtIndex) {
      break;
    }
  }

  return selectedPages;
}
