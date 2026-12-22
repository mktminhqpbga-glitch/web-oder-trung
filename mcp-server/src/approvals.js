import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { constants } from "node:fs";
import {
  mkdir,
  lstat,
  open,
  readFile,
  realpath,
  writeFile,
  link,
  rm,
} from "node:fs/promises";
import { dirname, isAbsolute, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { OperationError } from "./errors.js";

const repository = fileURLToPath(new URL("../..", import.meta.url));
const idPattern =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => value[key] !== undefined)
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}
export const digest = (value) =>
  createHash("sha256")
    .update(JSON.stringify(canonical(value)))
    .digest("hex");
export async function privateDirectory(folder) {
  if (!folder || !isAbsolute(folder))
    throw new OperationError(
      "APPROVAL_NOT_CONFIGURED",
      "Cần thư mục trạng thái tuyệt đối ngoài repo.",
    );
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const actual = await realpath(folder),
    root = await realpath(repository),
    rel = relative(root, actual),
    info = await lstat(actual);
  if (!rel || (!rel.startsWith("../") && rel !== ".." && !isAbsolute(rel)))
    throw new OperationError(
      "STATE_DIRECTORY_UNSAFE",
      "Thư mục approval/audit phải nằm ngoài mã nguồn.",
    );
  if (process.platform !== "win32" && info.mode & 0o077)
    throw new OperationError(
      "STATE_DIRECTORY_UNSAFE",
      "Thư mục approval/audit phải riêng tư, quyền 0700.",
    );
  return actual;
}

export class Approvals {
  constructor(config, { now = () => Date.now() } = {}) {
    this.config = config;
    this.now = now;
    this.key = null;
    this.folder = null;
  }
  async initialize() {
    if (this.key) return;
    if (this.initializing) return this.initializing;
    this.initializing = (async () => {
      this.folder = await privateDirectory(this.config.approvalDir);
      const path = join(this.folder, ".approval-key");
      try {
        await writeFile(path, randomBytes(32), { flag: "wx", mode: 0o600 });
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
      }
      const info = await lstat(path);
      if (
        !info.isFile() ||
        info.isSymbolicLink() ||
        (process.platform !== "win32" && info.mode & 0o077)
      )
        throw new OperationError(
          "APPROVAL_KEY_UNSAFE",
          "File khóa duyệt phải là file riêng tư quyền 0600.",
        );
      this.key = await readFile(path);
      if (this.key.length !== 32)
        throw new OperationError(
          "APPROVAL_KEY_UNSAFE",
          "File khóa duyệt không hợp lệ.",
        );
    })().finally(() => {
      this.initializing = null;
    });
    return this.initializing;
  }
  sign(value) {
    return createHmac("sha256", this.key)
      .update(JSON.stringify(canonical(value)))
      .digest("hex");
  }
  verify(record) {
    const { mac, ...value } = record;
    const expected = this.sign(value);
    if (
      typeof mac !== "string" ||
      mac.length !== expected.length ||
      !timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
    )
      throw new OperationError(
        "APPROVAL_INVALID",
        "Bản ghi duyệt đã thay đổi hoặc không hợp lệ.",
      );
    if (record.expires_at <= this.now())
      throw new OperationError(
        "APPROVAL_EXPIRED",
        "Bản duyệt đã hết hạn. Cần chuẩn bị và duyệt lại.",
      );
    return value;
  }
  async read(id, suffix = "pending") {
    if (!idPattern.test(id ?? ""))
      throw new OperationError("APPROVAL_INVALID", "Mã duyệt không hợp lệ.");
    await this.initialize();
    let record;
    try {
      const path = join(this.folder, id + "." + suffix + ".json"),
        info = await lstat(path);
      if (!info.isFile() || info.isSymbolicLink() || info.size > 65536)
        throw new Error("unsafe record");
      record = JSON.parse(await readFile(path, "utf8"));
    } catch {
      throw new OperationError(
        "APPROVAL_NOT_FOUND",
        "Không tìm thấy bản ghi duyệt tương ứng.",
      );
    }
    return this.verify(record);
  }
  async publish(id, suffix, value) {
    const destination = join(this.folder, id + "." + suffix + ".json"),
      temp = destination + "." + randomUUID() + ".tmp";
    try {
      await writeFile(
        temp,
        JSON.stringify({ ...value, mac: this.sign(value) }),
        { flag: "wx", mode: 0o600 },
      );
      await link(temp, destination); // atomic publication without overwriting any previous decision/use
    } catch (error) {
      if (error.code === "EEXIST")
        throw new OperationError(
          "APPROVAL_ALREADY_DECIDED",
          "Bản duyệt đã được quyết định hoặc sử dụng.",
        );
      throw error;
    } finally {
      await rm(temp, { force: true });
    }
  }
  async prepare(binding, preview) {
    await this.initialize();
    const id = randomUUID(),
      now = this.now();
    const value = {
      version: 1,
      id,
      ...binding,
      preview,
      created_at: now,
      expires_at: now + this.config.approvalTtl,
    };
    await this.publish(id, "pending", value);
    return {
      approval_id: id,
      expires_at: new Date(value.expires_at).toISOString(),
      next_step:
        "Người vận hành duyệt riêng bằng CLI: node mcp-server/src/approve.js approve " +
        id +
        ". MCP không có tool tự duyệt.",
    };
  }
  async decide(id, approved) {
    const pending = await this.read(id);
    await this.publish(id, "decision", {
      ...pending,
      approved,
      decided_at: this.now(),
    });
    return { approval_id: id, approved };
  }
  async consume(id, binding) {
    const pending = await this.read(id),
      decision = await this.read(id, "decision");
    if (!decision.approved)
      throw new OperationError(
        "APPROVAL_REJECTED",
        "Người vận hành không duyệt thao tác này.",
      );
    try {
      await lstat(join(this.folder, id + ".used.json"));
      throw new OperationError(
        "APPROVAL_USED",
        "Bản duyệt đã dùng. Hãy đọc đối soát trước khi chuẩn bị lại.",
      );
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    for (const key of [
      "tool",
      "actor",
      "api_origin",
      "request_hash",
      "state_hash",
    ]) {
      if (pending[key] !== binding[key] || decision[key] !== binding[key])
        throw new OperationError(
          key === "state_hash" ? "STALE_APPROVAL" : "APPROVAL_MISMATCH",
          "Tham số, tài khoản, môi trường hoặc trạng thái đã khác bản được duyệt.",
        );
    }
    try {
      await this.publish(id, "used", {
        ...binding,
        id,
        expires_at: pending.expires_at,
        used_at: this.now(),
      });
    } catch (error) {
      if (error.code === "APPROVAL_ALREADY_DECIDED")
        throw new OperationError(
          "APPROVAL_USED",
          "Bản duyệt đã dùng. Không tự gửi lại thao tác tiền; hãy đọc đối soát trước.",
        );
      throw error;
    }
  }
}

export class Audit {
  constructor(config) {
    this.file = config.auditFile;
    this.ready = null;
  }
  async record(data) {
    const line =
      JSON.stringify({ at: new Date().toISOString(), ...data }) + "\n";
    if (!this.file) {
      process.stderr.write(line);
      return;
    }
    if (!this.ready) this.ready = privateDirectory(dirname(this.file));
    await this.ready;
    const file = await open(
      this.file,
      constants.O_WRONLY |
        constants.O_APPEND |
        constants.O_CREAT |
        (constants.O_NOFOLLOW || 0),
      0o600,
    );
    try {
      const info = await file.stat();
      if (!info.isFile() || (process.platform !== "win32" && info.mode & 0o077))
        throw new OperationError("AUDIT_UNSAFE", "File audit cần quyền 0600.");
      await file.write(line);
    } finally {
      await file.close();
    }
  }
}
