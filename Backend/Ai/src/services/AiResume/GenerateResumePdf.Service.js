import createGeminiClient from "../GeminiClient.js"
import { generateGeminiContent } from "../GeminiRequest.js";
import { measureResumeGenerationStage } from "../ResumeGenerationTiming.js";
import * as z from "zod";
import Puppeteer from 'puppeteer'
import { resumeHtmlSchema } from "./AiResume.schema.js";
import { createResumePrompt } from "./GenerateResumePrompt.js";

const ai = createGeminiClient()


/**
 * Compiles a self-contained HTML resume into a print-ready A4 PDF buffer using Puppeteer.
 *
 * @param {Object} params - PDF generation parameters.
 * @param {string} params.resumeHtml - Valid, self-contained HTML string with embedded CSS.
 * @returns {Promise<Buffer>} Generated PDF binary buffer.
 * @throws {Error} If Puppeteer fails during page rendering or PDF print.
 */
async function GeneratePdf({ resumeHtml }) {
  let browser;
  let stage = "pdf_browser_launch";
  try {
    browser = await measureResumeGenerationStage(
      "pdf_browser_launch",
      () => Puppeteer.launch()
    );
    stage = "pdf_new_page";
    const page = await measureResumeGenerationStage(
      "pdf_new_page",
      () => browser.newPage()
    );

    stage = "pdf_content_load";
    await measureResumeGenerationStage(
      "pdf_content_load",
      () => page.setContent(resumeHtml, {
        waitUntil: "domcontentloaded",
        timeout: 120_000,
      })
    );
    stage = "pdf_print_media_setup";
    await measureResumeGenerationStage(
      "pdf_print_media_setup",
      () => page.emulateMediaType("print")
    );
    stage = "pdf_render";
    return await measureResumeGenerationStage("pdf_render", () =>
      page.pdf({
        format: "A4",
        printBackground: true,
        margin: {
          top: "20px",
          bottom: "20px",
          left: "20px",
          right: "20px",
        },
      })
    );
  }  catch (cause) {
  console.error("[ResumePdfError] generation failed", {
    stage,
    name: cause?.name,
    message: cause?.message,
    code: cause?.code,
    stack: cause?.stack,
    cause: cause?.cause?.message,
    causeStack: cause?.cause?.stack,
  });
    const error = new Error("Resume PDF generation failed.");
    error.name = "ResumePdfGenerationError";
    error.code = "RESUME_PDF_GENERATION_FAILED";
    error.stage = stage;
    error.causeName = cause?.name;
    error.causeCode = cause?.code;
    error.causeMessage = cause?.message;
    error.cause = cause;
    throw error;
  } finally {
    if (browser) {
      try {
        await measureResumeGenerationStage(
          "pdf_browser_close",
          () => browser.close()
        );
      } catch (cause) {
        console.error("[ResumePdfError] browser close failed", {
          causeName: cause?.name,
          causeCode: cause?.code,
          causeMessage: cause?.message,
        });
      }
    }
  }
}

/**
 * Generates an ATS-compliant, role-tailored resume HTML via Gemini and converts it to an A4 PDF buffer.
 *
 * @param {Object} params - Resume synthesis parameters.
 * @param {string} params.resume - Extracted text of the candidate's existing resume.
 * @param {Array} params.extractedLinks - List of extracted links from the resume.
 * @param {string} params.SelfDescription - Candidate's personal self-description.
 * @param {string} params.jobDescription - Target job requirements and specifications.
 * @param {string} params.targetRole - Target role title.
 * @returns {Promise<Buffer>} Binary PDF buffer of the tailored resume.
 */

async function generateResumePdf({ resume, extractedLinks = [], SelfDescription,targetRole, jobDescription, companyResearch }) {

 
  const resumeHtmlJsonSchema = z.toJSONSchema(resumeHtmlSchema)


const prompt = createResumePrompt({ resume, extractedLinks, SelfDescription, targetRole, jobDescription, companyResearch });


  const response = await measureResumeGenerationStage(
    "resume_gemini",
    () => generateGeminiContent(ai, {
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: resumeHtmlJsonSchema
      }
    }, "resume_generation")
  );

  const resumeHtmlJson = JSON.parse(response.text)
  return measureResumeGenerationStage(
    "pdf_generation",
    () => GeneratePdf({ resumeHtml: resumeHtmlJson.html })
  );
}

export { generateResumePdf }