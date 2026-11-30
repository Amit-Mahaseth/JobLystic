import express from "express";
import GenerateAiResumeController from "../controllers/GenerateAiResume.controller.js";
import AuthMiddleware from "../middlewares/auth.middleware.js";
import ResearchRateLimiter from "../middlewares/ResearchRateLimiter.js";
const router = express.Router();

router.post("/resume/pdf/:reportId", AuthMiddleware.VerifyAuthMiddleware, ResearchRateLimiter, GenerateAiResumeController.GenerateResumePdf);
router.get("/resume/pdf/:reportId", AuthMiddleware.VerifyAuthMiddleware, ResearchRateLimiter, GenerateAiResumeController.GetGeneratedResumePdf);

export default router;