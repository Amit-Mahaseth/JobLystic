import rateLimit from "express-rate-limit";

const ResearchRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 10,

  keyGenerator: (req) => String(req.user.id),

  standardHeaders: "draft-8",

  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many research requests. Please try again after 15 minutes."
  }
});

export default ResearchRateLimiter;