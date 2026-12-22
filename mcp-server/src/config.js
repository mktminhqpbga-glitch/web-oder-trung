import { isIP } from "node:net";
import { isAbsolute } from "node:path";
import { OperationError } from "./errors.js";

export function loadConfig(env = process.env) {
  let api;
  try {
    api = new URL(env.MOOZ_API_URL || "http://127.0.0.1:4000");
  } catch {
    throw new OperationError("CONFIG_ERROR", "MOOZ_API_URL không hợp lệ.");
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(api.hostname);
  if (
    !["https:", "http:"].includes(api.protocol) ||
    api.username ||
    api.password ||
    api.search ||
    api.hash ||
    api.pathname !== "/" ||
    (api.protocol === "http:" &&
      !loopback &&
      env.MOOZ_MCP_ALLOW_INSECURE_HTTP !== "true")
  ) {
    throw new OperationError(
      "CONFIG_ERROR",
      "MOOZ_API_URL phải là origin HTTPS; HTTP mặc định chỉ dùng loopback, không chứa credential/path/query.",
    );
  }
  if (isIP(api.hostname) === 0 && api.hostname.length > 253)
    throw new OperationError("CONFIG_ERROR", "Tên máy chủ API không hợp lệ.");
  const access = env.MOOZ_MCP_ACCESS || "read-only",
    moneyMode = env.MOOZ_MCP_FINANCIAL_MODE || "approval";
  if (
    !["read-only", "read-write"].includes(access) ||
    !["disabled", "approval", "direct"].includes(moneyMode)
  )
    throw new OperationError(
      "CONFIG_ERROR",
      "Chế độ truy cập hoặc xác nhận tiền không hợp lệ.",
    );
  const timeout = Number(env.MOOZ_MCP_TIMEOUT_MS || 30000),
    ttl = Number(env.MOOZ_MCP_APPROVAL_TTL_SECONDS || 300);
  if (
    !Number.isInteger(timeout) ||
    timeout < 1000 ||
    timeout > 120000 ||
    !Number.isInteger(ttl) ||
    ttl < 30 ||
    ttl > 600
  )
    throw new OperationError(
      "CONFIG_ERROR",
      "Timeout cần 1–120 giây, thời hạn duyệt cần 30–600 giây.",
    );
  const email = env.MOOZ_ADMIN_EMAIL?.trim(),
    password = env.MOOZ_ADMIN_PASSWORD;
  if (Boolean(email) !== Boolean(password))
    throw new OperationError(
      "CONFIG_ERROR",
      "Cần đủ MOOZ_ADMIN_EMAIL và MOOZ_ADMIN_PASSWORD.",
    );
  const cookie = env.MOOZ_ADMIN_COOKIE?.trim(),
    cookieFile = env.MOOZ_ADMIN_COOKIE_FILE?.trim();
  if (
    [Boolean(email), Boolean(cookie), Boolean(cookieFile)].filter(Boolean)
      .length > 1
  )
    throw new OperationError(
      "CONFIG_ERROR",
      "Chỉ chọn một cách xác thực: email/password, cookie hoặc cookie file.",
    );
  const approvalDir = env.MOOZ_MCP_APPROVAL_DIR?.trim(),
    auditFile = env.MOOZ_MCP_AUDIT_FILE?.trim();
  for (const path of [cookieFile, approvalDir, auditFile].filter(Boolean))
    if (!isAbsolute(path))
      throw new OperationError(
        "CONFIG_ERROR",
        "Đường dẫn file/approval/audit phải là đường dẫn tuyệt đối.",
      );
  return Object.freeze({
    apiOrigin: api.origin,
    access,
    moneyMode,
    timeout,
    approvalTtl: ttl * 1000,
    auth: Object.freeze({ email, password, cookie, cookieFile }),
    approvalDir,
    auditFile,
  });
}

export function publicConfig(config) {
  return {
    api_origin: config.apiOrigin,
    access: config.access,
    financial_mode: config.moneyMode,
    auth_configured: Boolean(
      config.auth.email || config.auth.cookie || config.auth.cookieFile,
    ),
    approval_configured: Boolean(config.approvalDir),
    approval_ttl_seconds: config.approvalTtl / 1000,
    timeout_ms: config.timeout,
    transport: "stdio",
    write_default: "dry_run",
  };
}
