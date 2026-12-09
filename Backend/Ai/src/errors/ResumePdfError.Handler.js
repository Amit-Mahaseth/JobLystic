export function getResumePdfErrorResponse(error) {
  if (error?.code !== "RESUME_PDF_GENERATION_FAILED") {
    return null;
  }

  const reasons = {
    pdf_browser_launch: "Puppeteer could not launch Chromium.",
    pdf_new_page: "Puppeteer could not create a PDF page.",
    pdf_content_load: "The generated resume HTML could not be loaded.",
    pdf_print_media_setup: "Print media settings could not be applied.",
    pdf_render: "Puppeteer could not render the resume to PDF.",
  };

  return {
    status: 500,
    body: {
      msg: "The resume PDF could not be generated.",
      error: "PDF generation failed.",
      code: error.code,
      reason: reasons[error.stage] || "Puppeteer PDF generation failed.",
      stage: error.stage || "pdf_generation",
      cause: {
        name: error.causeName || error.cause?.name || null,
        code: error.causeCode || error.cause?.code || null,
      },
    },
  };
}
