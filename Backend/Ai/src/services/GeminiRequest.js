import { createHash } from "node:crypto";
import GeminiUsageModel from "../models/GeminiUsage.model.js";
import { logResumeGenerationTiming } from "./ResumeGenerationTiming.js";

const configuredTokenBudget = Number.parseInt(
  process.env.GEMINI_INPUT_TOKENS_PER_MINUTE || "200000",
  10
);
const INPUT_TOKEN_BUDGET = Number.isFinite(configuredTokenBudget) && configuredTokenBudget > 0
  ? configuredTokenBudget
  : 200_000;
const configuredRequestBudget = Number.parseInt(
  process.env.GEMINI_REQUESTS_PER_MINUTE || "12",
  10
);
const REQUEST_BUDGET = Number.isFinite(configuredRequestBudget) && configuredRequestBudget > 0
  ? configuredRequestBudget
  : 12;
const INPUT_TOKEN_WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 3;
const INITIAL_RETRY_DELAY_MS = 500;
const MAX_RETRY_DELAY_MS = 5_000;
const MAX_CONCURRENT_REQUESTS = 3;
const RESPONSE_CACHE_TTL_MS = 15 * 60_000;
const RESPONSE_CACHE_LIMIT = 50;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const USAGE_FEATURES = new Set([
  "resume_analysis",
  "interview_report",
  "project_analysis",
  "resume_generation",
  "company_research",
  "role_research",
  "other",
]);
const RESUME_DIAGNOSTIC_FEATURES = new Set([
  "resume_generation",
  "company_research",
  "role_research",
]);

function isResumeDiagnosticMode(feature) {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.GEMINI_DIAGNOSTIC_MODE === "true" &&
    RESUME_DIAGNOSTIC_FEATURES.has(feature)
  );
}

if (process.env.GEMINI_DIAGNOSTIC_MODE === "true") {
  console.warn(
    process.env.NODE_ENV === "production"
      ? "GEMINI_DIAGNOSTIC_MODE is ignored in production."
      : "Gemini resume diagnostic mode is active; local Gemini limits and retries are disabled.",
  );
}

const modelRequestUsage = new Map();
const inFlightRequests = new Map();
const responseCache = new Map();
const requestSlotQueues = new Map();
const activeRequests = new Map();
const quotaCooldownUntil = new Map();

export function createContentFingerprint(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export class GeminiQuotaError extends Error {
  constructor(retryAfterSeconds, cause, { cooldown = false } = {}) {
    super(
      cooldown
        ? `A Gemini quota cooldown is active. Wait ${retryAfterSeconds} seconds before retrying.`
        : "Gemini API quota is temporarily exhausted."
    );
    this.name = "GeminiQuotaError";
    this.code = cooldown ? "GEMINI_QUOTA_COOLDOWN" : "GEMINI_QUOTA_EXHAUSTED";
    this.status = 429;
    this.retryAfterSeconds = retryAfterSeconds;
    this.cause = cause;
  }
}

export class GeminiInputBudgetError extends Error {
  constructor(inputTokens, tokenBudget) {
    super("The estimated Gemini input exceeds the configured per-minute token budget.");
    this.name = "GeminiInputBudgetError";
    this.code = "GEMINI_INPUT_BUDGET_EXCEEDED";
    this.status = 413;
    this.inputTokens = inputTokens;
    this.tokenBudget = tokenBudget;
  }
}

export class GeminiServiceUnavailableError extends Error {
  constructor(retryAfterSeconds, cause) {
    super("Gemini service is temporarily unavailable.");
    this.name = "GeminiServiceUnavailableError";
    this.code = "GEMINI_SERVICE_UNAVAILABLE";
    this.status = 503;
    this.retryAfterSeconds = retryAfterSeconds;
    this.cause = cause;
  }
}

export class GeminiNetworkError extends Error {
  constructor(cause) {
    const socketHangUp = isSocketHangUpError(cause);
    super(
      socketHangUp
        ? "The Gemini connection was closed unexpectedly."
        : "The Gemini network request failed."
    );
    this.name = "GeminiNetworkError";
    this.code = socketHangUp ? "GEMINI_SOCKET_HANG_UP" : "GEMINI_NETWORK_ERROR";
    this.status = 502;
    this.cause = cause;
  }
}

export function getGeminiQuotaResponse(error) {
  if (!(error instanceof GeminiQuotaError)) {
    return null;
  }

  const isCooldown = error.code === "GEMINI_QUOTA_COOLDOWN";
  return {
    status: 429,
    body: {
      msg: isCooldown
        ? `A Gemini quota cooldown is active. Please wait ${error.retryAfterSeconds} seconds before retrying.`
        : "Gemini API quota is temporarily exhausted. Please retry later.",
      error: error.message,
      code: error.code,
      retryAfterSeconds: error.retryAfterSeconds,
    },
  };
}

export function getGeminiInputBudgetResponse(error) {
  if (!(error instanceof GeminiInputBudgetError)) {
    return null;
  }

  return {
    status: error.status,
    body: {
      msg: "This request is too large for the configured Gemini input budget.",
      error: error.message,
      code: error.code,
    },
  };
}

export function getGeminiServiceUnavailableResponse(error) {
  if (!(error instanceof GeminiServiceUnavailableError)) {
    return null;
  }

  return {
    status: 503,
    body: {
      msg: `The AI service is temporarily busy. Please try again in about ${error.retryAfterSeconds} seconds.`,
      error: error.message,
      code: error.code,
      retryAfterSeconds: error.retryAfterSeconds,
    },
  };
}

export function getGeminiNetworkResponse(error) {
  if (!(error instanceof GeminiNetworkError)) {
    return null;
  }

  return {
    status: error.status,
    body: {
      msg: error.message,
      error: error.message,
      code: error.code,
    },
  };
}

export function throwIfGeminiQuotaCooldownActive(
  feature = "other",
  model = DEFAULT_GEMINI_MODEL,
) {
  if (isResumeDiagnosticMode(feature)) {
    return;
  }

  const retryAfterSeconds = Math.ceil(
    ((quotaCooldownUntil.get(model) || 0) - Date.now()) / 1_000,
  );
  if (retryAfterSeconds > 0) {
    throw new GeminiQuotaError(retryAfterSeconds, undefined, { cooldown: true });
  }
}

function getProviderErrorPayload(error) {
  const candidates = [
    error?.response?.data,
    error?.error,
    error?.message,
  ];

  for (const candidate of candidates) {
    if (candidate && typeof candidate === "object") {
      return candidate.error ?? candidate;
    }

    if (typeof candidate === "string") {
      try {
        const parsed = JSON.parse(candidate);
        if (parsed && typeof parsed === "object") {
          return parsed.error ?? parsed;
        }
      } catch {
    
      }
    }
  }

  return {};
}

function isRateLimitError(error) {
  const payload = getProviderErrorPayload(error);
  const status = error?.status ?? error?.response?.status ?? payload.code;
  const code = error?.code ?? payload.code;
  const details = `${error?.message || ""} ${payload.status || ""}`;

  return (
    Number(status) === 429 ||
    Number(code) === 429 ||
    /RESOURCE_EXHAUSTED/i.test(String(code)) ||
    /RESOURCE_EXHAUSTED/i.test(details)
  );
}

function isServiceUnavailableError(error) {
  const payload = getProviderErrorPayload(error);
  const status = error?.status ?? error?.response?.status ?? payload.code;
  const code = error?.code ?? payload.code;
  const details = `${error?.message || ""} ${payload.status || ""}`;

  return (
    Number(status) === 503 ||
    Number(code) === 503 ||
    /UNAVAILABLE/i.test(details)
  );
}

function parseRetryDelay(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, value * 1_000);
  }

  if (value && typeof value === "object") {
    const seconds = Number(value.seconds ?? value.secs ?? 0);
    const nanos = Number(value.nanos ?? 0);
    if (Number.isFinite(seconds) && Number.isFinite(nanos)) {
      return Math.max(0, seconds * 1_000 + nanos / 1_000_000);
    }
  }

  if (typeof value !== "string") {
    return null;
  }

  const duration = value.trim().match(/^(\d+(?:\.\d+)?)(ms|s|sec|seconds)?$/i);
  if (duration) {
    return Number(duration[1]) * (duration[2]?.toLowerCase() === "ms" ? 1 : 1_000);
  }

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : Math.max(0, timestamp - Date.now());
}

function getServerRetryDelayMs(error) {
  const headers = error?.response?.headers ?? error?.headers;
  const headerDelay = headers?.get?.("retry-after") ?? headers?.["retry-after"];
  const parsedHeaderDelay = parseRetryDelay(headerDelay);
  if (parsedHeaderDelay !== null) {
    return parsedHeaderDelay;
  }

  const details = [
    error?.retryDelay,
    error?.retry_after,
    error?.error?.retryDelay,
    ...(Array.isArray(error?.details) ? error.details : []),
    ...(Array.isArray(error?.error?.details) ? error.error.details : []),
    ...(Array.isArray(error?.errorDetails) ? error.errorDetails : []),
  ];
  for (const detail of details) {
    const delay = parseRetryDelay(
      detail?.retryDelay ?? detail?.retry_delay ?? detail
    );
    if (delay !== null) {
      return delay;
    }
  }

  const message = `${error?.message || ""} ${error?.error?.message || ""}`;
  const match = message.match(/retry(?:\s+in)?\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|seconds)\b/i);
  if (!match) {
    return null;
  }
  return Number(match[1]) * (match[2].toLowerCase() === "ms" ? 1 : 1_000);
}

const TRANSIENT_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_SOCKET",
  "ERR_SOCKET_CLOSED",
  "ABORT_ERR",
]);
const RETRYABLE_NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_SOCKET",
  "ERR_SOCKET_CLOSED",
]);

function isSocketHangUpError(error) {
  let current = error;
  for (let depth = 0; current && depth < 4; depth += 1) {
    if (
      current.code === "ECONNRESET" ||
      /socket hang up|connection reset/i.test(String(current.message || ""))
    ) {
      return true;
    }
    current = current.cause;
  }
  return false;
}

function isTransientNetworkError(error) {
  let current = error;
  for (let depth = 0; current && depth < 4; depth += 1) {
    const code = String(current.code || "").toUpperCase();
    const name = String(current.name || "");
    if (
      TRANSIENT_NETWORK_CODES.has(code) ||
      /TimeoutError|AbortError/.test(name) ||
      /socket hang up|network error|fetch failed|connection reset|timed out|timeout/i.test(
        String(current.message || "")
      )
    ) {
      return true;
    }
    current = current.cause;
  }
  return false;
}

function isRetryableNetworkError(error) {
  let current = error;
  let retryable = false;
  for (let depth = 0; current && depth < 4; depth += 1) {
    const code = String(current.code || "").toUpperCase();
    const name = String(current.name || "");
    const message = String(current.message || "");
    if (
      code === "ETIMEDOUT" ||
      code === "ABORT_ERR" ||
      /TimeoutError|AbortError/.test(name) ||
      /timed out|timeout/i.test(message)
    ) {
      return false;
    }

    if (
      RETRYABLE_NETWORK_CODES.has(code) ||
      /socket hang up|network error|fetch failed|connection reset/i.test(message)
    ) {
      retryable = true;
    }
    current = current.cause;
  }
  return retryable;
}

function estimateInputTokens(contents) {
  const text = typeof contents === "string" ? contents : JSON.stringify(contents);
  return Math.max(1, Math.ceil(Array.from(text || "").length / 4));
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function getModelUsageWindow(model) {
  let entries = modelRequestUsage.get(model);
  if (!entries) {
    entries = [];
    modelRequestUsage.set(model, entries);
  }
  return entries;
}

async function waitForInputBudget(model, inputTokens, feature) {
  if (inputTokens > INPUT_TOKEN_BUDGET) {
    throw new GeminiInputBudgetError(inputTokens, INPUT_TOKEN_BUDGET);
  }

  const waitStartedAt = Date.now();
  while (true) {
    throwIfGeminiQuotaCooldownActive(feature, model);
    const now = Date.now();
    const entries = getModelUsageWindow(model);
    while (entries.length && now - entries[0].timestamp >= INPUT_TOKEN_WINDOW_MS) {
      entries.shift();
    }

    const usedTokens = entries.reduce((total, item) => total + item.inputTokens, 0);
    const requestWaitMs = entries.length >= REQUEST_BUDGET
      ? Math.max(0, entries[0].timestamp + INPUT_TOKEN_WINDOW_MS - now)
      : 0;
    let tokenWaitMs = 0;
    if (usedTokens + inputTokens > INPUT_TOKEN_BUDGET) {
      let remainingTokens = usedTokens;
      for (const entry of entries) {
        remainingTokens -= entry.inputTokens;
        if (remainingTokens + inputTokens <= INPUT_TOKEN_BUDGET) {
          tokenWaitMs = Math.max(
            0,
            entry.timestamp + INPUT_TOKEN_WINDOW_MS - now,
          );
          break;
        }
      }
    }

    const waitMs = Math.max(requestWaitMs, tokenWaitMs);
    if (waitMs === 0) {
      const reservation = { timestamp: now, inputTokens };
      entries.push(reservation);
      const durationMs = Date.now() - waitStartedAt;
      if (durationMs > 0) {
        logResumeGenerationTiming("gemini_input_budget_wait", {
          model,
          durationMs,
        });
      }
      return reservation;
    }

    await sleep(Math.min(waitMs, 1_000));
  }
}

function reconcileInputReservation(reservation, usageMetadata) {
  const actualInputTokens = usageMetadata?.promptTokenCount;
  if (Number.isFinite(actualInputTokens) && actualInputTokens >= 0) {
    reservation.inputTokens = actualInputTokens;
  }
}

function getErrorUsageMetadata(error) {
  return (
    error?.usageMetadata ||
    error?.response?.data?.usageMetadata ||
    error?.cause?.usageMetadata ||
    error?.cause?.response?.data?.usageMetadata
  );
}

function cancelInputReservation(model, reservation) {
  const entries = getModelUsageWindow(model);
  const reservationIndex = entries.indexOf(reservation);
  if (reservationIndex >= 0) {
    entries.splice(reservationIndex, 1);
  }
}

async function acquireRequestSlot(model) {
  const activeForModel = activeRequests.get(model) || 0;
  if (activeForModel < MAX_CONCURRENT_REQUESTS) {
    activeRequests.set(model, activeForModel + 1);
    return;
  }

  let queue = requestSlotQueues.get(model);
  if (!queue) {
    queue = [];
    requestSlotQueues.set(model, queue);
  }
  await new Promise((resolve) => queue.push(resolve));
}

function releaseRequestSlot(model) {
  const queue = requestSlotQueues.get(model);
  const nextRequest = queue?.shift();
  if (nextRequest) {
    nextRequest();
  } else {
    activeRequests.set(model, Math.max(0, (activeRequests.get(model) || 0) - 1));
  }
}

function getCachedResponse(key) {
  const cached = responseCache.get(key);
  if (!cached) {
    return null;
  }
  if (cached.expiresAt <= Date.now()) {
    responseCache.delete(key);
    return null;
  }

  responseCache.delete(key);
  responseCache.set(key, cached);
  return cached.response;
}

function cacheResponse(key, response) {
  responseCache.delete(key);
  responseCache.set(key, {
    response,
    expiresAt: Date.now() + RESPONSE_CACHE_TTL_MS,
  });
  while (responseCache.size > RESPONSE_CACHE_LIMIT) {
    responseCache.delete(responseCache.keys().next().value);
  }
}

async function requestGeminiProvider(ai, request, requestMetrics) {
  requestMetrics.providerAttempts += 1;
  const providerStartedAt = Date.now();
  try {
    const response = await ai.models.generateContent(request);
    logResumeGenerationTiming("gemini_provider_request", {
      durationMs: Date.now() - providerStartedAt,
      outcome: "success",
    });
    return response;
  } catch (error) {
    const errorCode = String(error?.code || error?.status || "unknown");
    logResumeGenerationTiming("gemini_provider_request", {
      durationMs: Date.now() - providerStartedAt,
      outcome: "failed",
      code: /^[A-Z0-9_-]{1,40}$/i.test(errorCode) ? errorCode : "unknown",
    });
    throw error;
  }
}

function normalizeSingleAttemptError(error) {
  if (isRateLimitError(error)) {
    const retryDelayMs = getServerRetryDelayMs(error) ?? INITIAL_RETRY_DELAY_MS;
    throw new GeminiQuotaError(Math.ceil(retryDelayMs / 1_000), error);
  }
  if (isServiceUnavailableError(error)) {
    const retryDelayMs = getServerRetryDelayMs(error) ?? INITIAL_RETRY_DELAY_MS;
    throw new GeminiServiceUnavailableError(Math.ceil(retryDelayMs / 1_000), error);
  }
  if (isTransientNetworkError(error)) {
    throw new GeminiNetworkError(error);
  }
  throw error;
}

async function runWithRateLimitRetry(ai, request, feature, requestMetrics) {
  const model = request.model || DEFAULT_GEMINI_MODEL;
  if (isResumeDiagnosticMode(feature)) {
    try {
      return await requestGeminiProvider(ai, request, requestMetrics);
    } catch (error) {
      normalizeSingleAttemptError(error);
    }
  }

  const inputTokens =
    estimateInputTokens(request.contents) +
    estimateInputTokens(request.config?.responseSchema || "");
  let lastError;
  let retryDelayMs = INITIAL_RETRY_DELAY_MS;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    throwIfGeminiQuotaCooldownActive(feature, model);
    const reservation = await waitForInputBudget(model, inputTokens, feature);
    const slotWaitStartedAt = Date.now();
    await acquireRequestSlot(model);
    const slotWaitMs = Date.now() - slotWaitStartedAt;
    if (slotWaitMs > 0) {
      logResumeGenerationTiming("gemini_request_slot_wait", {
        model,
        durationMs: slotWaitMs,
      });
    }

    let retryForRateLimit = false;
    try {
      throwIfGeminiQuotaCooldownActive(feature, model);
      const response = await requestGeminiProvider(ai, request, requestMetrics);
      reconcileInputReservation(reservation, response?.usageMetadata);
      return response;
    } catch (error) {
      if (error?.code === "GEMINI_QUOTA_COOLDOWN") {
        cancelInputReservation(model, reservation);
        throw error;
      }

      reconcileInputReservation(
        reservation,
        getErrorUsageMetadata(error),
      );
      const rateLimitError = isRateLimitError(error);
      retryForRateLimit = rateLimitError;
      const serviceUnavailableError = isServiceUnavailableError(error);
      const networkError = isTransientNetworkError(error);
      const retryableNetworkError = isRetryableNetworkError(error);
      if (!rateLimitError && !serviceUnavailableError && !retryableNetworkError) {
        if (networkError) {
          lastError = error;
          retryDelayMs = 0;
          break;
        }
        throw error;
      }

      lastError = error;
      const maximumBackoffMs = Math.min(
        INITIAL_RETRY_DELAY_MS * (2 ** (attempt - 1)),
        MAX_RETRY_DELAY_MS,
      );
      const backoffMs = Math.round(
        maximumBackoffMs * (0.5 + Math.random() * 0.5),
      );
      const serverDelayMs = rateLimitError || serviceUnavailableError
        ? getServerRetryDelayMs(error)
        : null;
      retryDelayMs = Math.max(backoffMs, serverDelayMs ?? 0);

      if (rateLimitError) {
        quotaCooldownUntil.set(model, Math.max(
          quotaCooldownUntil.get(model) || 0,
          Date.now() + retryDelayMs,
        ));
      }

      if (serverDelayMs !== null && serverDelayMs > MAX_RETRY_DELAY_MS) {
        break;
      }
    } finally {
      releaseRequestSlot(model);
    }

    if (attempt < MAX_ATTEMPTS) {
      const cooldownRemainingMs = retryForRateLimit
        ? Math.max(0, (quotaCooldownUntil.get(model) || 0) - Date.now())
        : 0;
      await sleep(Math.max(retryDelayMs, cooldownRemainingMs) + (retryForRateLimit ? 10 : 0));
    }
  }

  const retryAfterSeconds = Math.ceil(retryDelayMs / 1_000);
  if (isRateLimitError(lastError)) {
    quotaCooldownUntil.set(model, Math.max(
      quotaCooldownUntil.get(model) || 0,
      Date.now() + retryAfterSeconds * 1_000,
    ));
    throw new GeminiQuotaError(retryAfterSeconds, lastError);
  }
  if (isServiceUnavailableError(lastError)) {
    throw new GeminiServiceUnavailableError(retryAfterSeconds, lastError);
  }
  throw new GeminiNetworkError(lastError);
}

function getTokenCount(value) {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function getSafeErrorType(error) {
  const candidate = String(error?.code || error?.status || error?.name || "UNKNOWN_ERROR");
  return /^[A-Z0-9_-]{1,60}$/i.test(candidate)
    ? candidate.toUpperCase()
    : "UNKNOWN_ERROR";
}

function recordGeminiUsage({
  feature,
  model,
  status,
  durationMs,
  response,
  error,
  providerAttempts,
}) {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.GEMINI_USAGE_TRACKING_ENABLED === "false" ||
    GeminiUsageModel.db.readyState !== 1
  ) {
    return;
  }

  const usage = response?.usageMetadata || getErrorUsageMetadata(error);
  const inputTokens = getTokenCount(usage?.promptTokenCount);
  const outputTokens = getTokenCount(usage?.candidatesTokenCount);
  const totalTokens = getTokenCount(usage?.totalTokenCount) || inputTokens + outputTokens;

  try {
    void GeminiUsageModel.create({
      feature: USAGE_FEATURES.has(feature) ? feature : "other",
      model: response?.modelVersion || model || "unknown",
      status,
      inputTokens,
      outputTokens,
      totalTokens,
      durationMs,
      providerAttempts,
      ...(status === "failed"
        ? {
            errorMessage: "Gemini request failed",
            errorType: getSafeErrorType(error),
          }
        : {}),
    }).catch(() => {
      console.warn("Gemini usage record could not be saved.");
    });
  } catch {
    console.warn("Gemini usage record could not be saved.");
  }
}

export function generateGeminiContent(ai, request, feature = "other") {
  const key = createContentFingerprint(request);
  const cachedResponse = getCachedResponse(key);
  if (cachedResponse) {
    return Promise.resolve(cachedResponse);
  }

  const pendingRequest = inFlightRequests.get(key);
  if (pendingRequest) {
    return pendingRequest;
  }

  try {
    throwIfGeminiQuotaCooldownActive(feature, request.model || DEFAULT_GEMINI_MODEL);
  } catch (error) {
    return Promise.reject(error);
  }

  const startedAt = Date.now();
  const requestMetrics = { providerAttempts: 0 };
  const scheduledRequest = runWithRateLimitRetry(ai, request, feature, requestMetrics);

  const sharedRequest = scheduledRequest
    .then(
      (response) => {
        recordGeminiUsage({
          feature,
          model: request.model,
          status: "success",
          durationMs: Date.now() - startedAt,
          response,
          providerAttempts: requestMetrics.providerAttempts,
        });
        cacheResponse(key, response);
        return response;
      },
      (error) => {
        recordGeminiUsage({
          feature,
          model: request.model,
          status: "failed",
          durationMs: Date.now() - startedAt,
          error,
          providerAttempts: requestMetrics.providerAttempts,
        });
        throw error;
      },
    )
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, sharedRequest);
  return sharedRequest;
}