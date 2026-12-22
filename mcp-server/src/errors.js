export class OperationError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export function safeError(error) {
  return error instanceof OperationError
    ? { code: error.code, message: error.message, ...error.details }
    : {
        code: "INTERNAL_ERROR",
        message: "Không hoàn tất thao tác MCP. Kiểm tra nhật ký vận hành.",
      };
}

export function redact(value, secrets = []) {
  if (typeof value === "string") {
    let text = value;
    for (const secret of secrets.filter(
      (item) => typeof item === "string" && item.length >= 4,
    ))
      text = text.split(secret).join("[REDACTED]");
    return text;
  }
  if (Array.isArray(value)) return value.map((item) => redact(item, secrets));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(
          ([key]) =>
            !/(?:cookie|password|secret|authorization|api[_-]?key|link_challenge|lease_token)/i.test(
              key,
            ),
        )
        .map(([key, item]) => [key, redact(item, secrets)]),
    );
  return value;
}
