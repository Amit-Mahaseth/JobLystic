const TIMING_ENABLED =
  process.env.NODE_ENV !== "production" &&
  process.env.RESUME_GENERATION_TIMING === "true";

export function logResumeGenerationTiming(stage, details = {}) {
  if (!TIMING_ENABLED) {
    return;
  }

  const detailText = Object.entries(details)
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");

  console.info(
    `[ResumeGenerationTiming] stage=${stage}${detailText ? ` ${detailText}` : ""}`,
  );
}

export async function measureResumeGenerationStage(stage, operation) {
  if (!TIMING_ENABLED) {
    return operation();
  }

  const startedAt = Date.now();
  try {
    return await operation();
  } finally {
    logResumeGenerationTiming(stage, {
      durationMs: Date.now() - startedAt,
    });
  }
}
