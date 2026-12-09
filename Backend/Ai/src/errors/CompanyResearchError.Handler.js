export function getCompanyResearchErrorResponse(error) {
  if (error?.code === "FIRECRAWL_SEARCH_FAILED") {
    return {
      status: 502,
      body: {
        msg: "Company or role research could not reach its search provider.",
        error: "Research provider request failed.",
        code: error.code,
        reason: "The Firecrawl search provider request failed.",
        stage: "company_research",
      },
    };
  }

  if (error?.code === "RESEARCH_WAIT_TIMEOUT") {
    return {
      status: 503,
      body: {
        msg: "Company research is still in progress. Please retry shortly.",
        error: "Research is still processing.",
        code: error.code,
        reason: "The company or role research lock timed out.",
        stage: "company_research",
      },
    };
  }

  return null;
}
