
import { PDFParse } from "pdf-parse";
import ExtractPdfLinks from "./ExtractPdfLinks.Service.js";
import OptimizeResumeText from "./OptimizeResume.Service.js";
import { GeminiQuotaError } from "../GeminiRequest.js";

function CleanResumeText(text) {
  return text
    .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function ExtractResume(pdfBuffer) {
  let parser;

  try {
    const pdfData = new Uint8Array(pdfBuffer);

    parser = new PDFParse({
      data: pdfData,
    });

    const pdfContent = await parser.getText();

    const rawExtractedText = pdfContent.text?.trim() || "";

    if (!rawExtractedText) {
      throw new Error("Unable to extract resume text");
    }

    const cleanedText = CleanResumeText(rawExtractedText);

   
    let extractedText;

    try {
      extractedText = await OptimizeResumeText(cleanedText);
    } catch (error) {
      if (error instanceof GeminiQuotaError) {
        throw error;
      }
      console.error("Resume optimization failed:", error.message);

     
      extractedText = cleanedText;
    }

    const extractedLinks = await ExtractPdfLinks(parser);

    await parser.destroy();
    parser = null;

    return {
      extractedText,
      extractedLinks,
    };

  } finally {
    if (parser) {
      await parser.destroy().catch(() => {});
    }
  }
}

export default ExtractResume;
