import { GoogleGenAI } from "@google/genai"
import config from "../config/config.js"

export default function createGeminiClient() {
  return new GoogleGenAI({
    apiKey: config.GEMINI_API_KEY,
    httpOptions: {
      retryOptions: {
        attempts: 1,
      },
      timeout: 120000,
    },
  })
}
