import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { OperationError, redact } from "./errors.js";

const statuses = {
  400: "API_BAD_REQUEST",
  401: "AUTH_FAILED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE",
  422: "API_BAD_REQUEST",
  429: "RATE_LIMITED",
  503: "API_UNAVAILABLE",
};
export class ShopApiClient {
  constructor(config) {
    this.config = config;
    this.cookie = null;
    this.authenticated = false;
    this.authWork = null;
    this.abort = new AbortController();
    this.knownSecrets = new Set([config.auth.password, config.auth.cookie]);
  }
  secrets() {
    return [...this.knownSecrets];
  }
  cookieValue(value) {
    if (
      typeof value !== "string" ||
      value.length > 4096 ||
      /[\r\n]/.test(value) ||
      !/^cookie_session_id=[A-Za-z0-9.\-]+$/.test(value)
    )
      throw new OperationError(
        "AUTH_CONFIG_ERROR",
        "Cookie phải là một cặp cookie_session_id hợp lệ, không phải toàn bộ Set-Cookie/header khác.",
      );
    this.knownSecrets.add(value);
    this.knownSecrets.add(value.slice("cookie_session_id=".length));
    return value;
  }
  async raw(method, path, { query, body, signal } = {}) {
    if (
      !path.startsWith("/") ||
      path.startsWith("//") ||
      path.includes("..") ||
      /[\r\n\\]/.test(path)
    )
      throw new OperationError("ROUTE_ERROR", "Đường dẫn API không hợp lệ.");
    const url = new URL(path, this.config.apiOrigin);
    if (query)
      for (const [key, value] of Object.entries(query))
        if (value !== undefined && value !== null && value !== "")
          url.searchParams.set(key, String(value));
    let response;
    try {
      response = await fetch(url, {
        method,
        redirect: "manual",
        headers: {
          Accept: "application/json",
          ...(this.cookie && { Cookie: this.cookie }),
          ...(body !== undefined && { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.any([
          this.abort.signal,
          AbortSignal.timeout(this.config.timeout),
          ...(signal ? [signal] : []),
        ]),
      });
      const cookies = response.headers.getSetCookie();
      for (const item of cookies) {
        const pair = item.split(";", 1)[0];
        if (pair.startsWith("cookie_session_id="))
          this.cookie = this.cookieValue(pair);
      }
      if (response.status >= 300 && response.status < 400)
        throw new OperationError(
          "REDIRECT_REJECTED",
          "API chuyển hướng; không chuyển cookie/credential sang URL khác.",
          { outcome_unknown: method !== "GET" },
        );
      const reader = response.body?.getReader();
      if (!reader)
        throw new OperationError(
          "INVALID_API_RESPONSE",
          "API không trả JSON.",
          { outcome_unknown: method !== "GET" },
        );
      const chunks = [];
      let bytes = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.length;
          if (bytes > 2 * 1024 * 1024)
            throw new OperationError(
              "API_RESPONSE_TOO_LARGE",
              "Phản hồi API vượt giới hạn 2 MB; thu hẹp truy vấn.",
              { outcome_unknown: method !== "GET" },
            );
          chunks.push(Buffer.from(value));
        }
      } finally {
        await reader.cancel().catch(() => {});
      }
      let data;
      try {
        data = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        throw new OperationError(
          "INVALID_API_RESPONSE",
          "API trả dữ liệu không phải JSON.",
          { outcome_unknown: method !== "GET" },
        );
      }
      if (!response.ok) {
        if ([401, 403].includes(response.status)) this.authenticated = false;
        throw new OperationError(
          statuses[response.status] || "API_ERROR",
          "Backend từ chối hoặc chưa xử lý được thao tác.",
          {
            status: response.status,
            backend_message:
              typeof data.error === "string"
                ? redact(data.error, this.secrets()).slice(0, 400)
                : undefined,
            ...(method !== "GET" &&
              response.status >= 500 && { outcome_unknown: true }),
          },
        );
      }
      return data;
    } catch (error) {
      if (error instanceof OperationError) throw error;
      throw new OperationError(
        signal?.aborted ? "CANCELLED" : "API_UNAVAILABLE",
        "Không nhận được kết quả từ API; không tự gửi lại thao tác ghi.",
        { outcome_unknown: method !== "GET" },
      );
    }
  }
  async initializeAuth() {
    if (this.authenticated) return;
    if (!this.authWork)
      this.authWork = (async () => {
        const auth = this.config.auth;
        if (auth.email) {
          this.cookie = null;
          await this.raw("POST", "/api/auth/login", {
            body: { email: auth.email, password: auth.password },
          });
          if (!this.cookie)
            throw new OperationError(
              "AUTH_FAILED",
              "Đăng nhập không cấp cookie phiên.",
            );
        } else if (auth.cookie || auth.cookieFile) {
          let value = auth.cookie;
          if (auth.cookieFile) {
            let file;
            try {
              file = await open(
                auth.cookieFile,
                constants.O_RDONLY | (constants.O_NOFOLLOW || 0),
              );
              const info = await file.stat();
              if (
                !info.isFile() ||
                info.size > 4096 ||
                (process.platform !== "win32" && info.mode & 0o077)
              ) {
                throw new Error("unsafe cookie file");
              }
              value = (await file.readFile("utf8")).trim();
            } catch {
              throw new OperationError(
                "AUTH_CONFIG_ERROR",
                "File cookie cần là file riêng tư quyền 0600, tối đa 4096 byte; không dùng symlink.",
              );
            } finally {
              await file?.close();
            }
          }
          this.cookie = this.cookieValue(value);
        } else
          throw new OperationError(
            "AUTH_NOT_CONFIGURED",
            "Cần xác thực Admin qua biến môi trường trước khi đọc/ghi API quản trị.",
          );
        this.authenticated = true;
      })().finally(() => {
        this.authWork = null;
      });
    return this.authWork;
  }
  async ensureAdmin(signal) {
    await this.initializeAuth();
    const data = await this.raw("GET", "/api/session", { signal });
    if (data.role !== "admin" || typeof data.user_id !== "string") {
      this.authenticated = false;
      throw new OperationError(
        "FORBIDDEN",
        "Phiên không có tài khoản Admin hợp lệ hoặc đã hết hạn/thu hồi.",
      );
    }
    return { user_id: data.user_id, role: data.role };
  }
  async request(method, path, { admin = true, ...options } = {}) {
    if (admin) await this.ensureAdmin(options.signal);
    return this.raw(method, path, options);
  }
  close() {
    this.abort.abort();
  }
}
