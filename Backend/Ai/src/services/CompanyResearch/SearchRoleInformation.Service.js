
import { Firecrawl } from "firecrawl";
import config from "../../config/config.js";
import { boundResearchPages } from "./BoundResearchPages.js";

const firecrawl = new Firecrawl({
  apiKey: config.FIRECRAWL_API
});

async function SearchRoleInformation({
  companyName,
  targetRole,
  jobDescription
}) {
  const queries = [
    `${companyName} official careers ${targetRole} job requirements`,
    `${companyName} ${targetRole} required skills qualifications`,
    `${companyName} ${targetRole} eligibility criteria`,
    `${companyName} ${targetRole} interview process technical topics`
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
    targetRole,
    jobDescription,
    pages: boundResearchPages(SearchResults),
  };
}

export { SearchRoleInformation };
