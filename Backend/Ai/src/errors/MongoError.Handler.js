export function isMongoTimeoutError(error) {
  const name = String(error?.name || "");
  const code = String(error?.code || "").toUpperCase();
  const message = String(error?.message || "");

  return (
    /Mongo.*(Timeout|Selection).*Error/.test(name) ||
    code === "ETIMEDOUT" ||
    /buffering timed out|server selection timed out|mongo.*timed out/i.test(message)
  );
}

export function isMongoConnectionError(error) {
  return /MongoNetworkError/.test(String(error?.name || ""));
}

export function getMongoErrorResponse(error) {
  if (isMongoTimeoutError(error)) {
    return {
      status: 503,
      body: {
        msg: "Database operation timed out. Please retry shortly.",
        error: "MongoDB operation timed out.",
        code: "MONGODB_TIMEOUT",
        reason: "MongoDB buffering or server selection timed out.",
        stage: "database",
      },
    };
  }

  if (isMongoConnectionError(error)) {
    return {
      status: 503,
      body: {
        msg: "Database connection failed. Please retry shortly.",
        error: "MongoDB connection failed.",
        code: "MONGODB_CONNECTION_ERROR",
        reason: "MongoDB network connection failed.",
        stage: "database",
      },
    };
  }

  return null;
}
