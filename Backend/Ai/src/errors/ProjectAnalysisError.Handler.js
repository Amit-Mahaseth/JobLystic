export function getProjectAnalysisErrorResponse(error) {
  if (error?.code === "PROJECT_ANALYSIS_FAILED") {
    return {
      status: 500,
      body: {
        msg: "Project analysis could not be completed.",
        error: "Project analysis failed.",
        code: error.code,
      },
    };
  }

  return null;
}
