
import { Firecrawl } from "firecrawl";
import config from "../../config/config.js";
import { boundResearchPages } from "./BoundResearchPages.js";

const firecrawl = new Firecrawl({
  apiKey: config.FIRECRAWL_API
});

async function SearchCompanyInformation({ companyName }) {
  const queries = [
    `${companyName} official website company overview`,
    `${companyName} official products and services`,
    `${companyName} official company values culture`,
    `${companyName} official engineering technology blog`
  ];

  const SearchResults = await Promise.all(
    queries.map(query =>
      firecrawl.search(query, {
        limit: 5,
        scrapeOptions: {
          formats: ["markdown"]
        }
      })
    )
  );

  return {
    companyName,
    pages: boundResearchPages(SearchResults),
  };
}

export { SearchCompanyInformation };
