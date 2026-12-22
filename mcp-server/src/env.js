import { loadEnvFile } from "node:process";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { OperationError } from "./errors.js";

export function loadRuntimeEnvironment() {
  const explicit = process.env.MOOZ_MCP_ENV_FILE;
  if (explicit && !isAbsolute(explicit)) {
    throw new OperationError(
      "CONFIG_ERROR",
      "MOOZ_MCP_ENV_FILE phải là đường dẫn tuyệt đối.",
    );
  }
  try {
    loadEnvFile(explicit || fileURLToPath(new URL("../.env", import.meta.url)));
  } catch (error) {
    if (!explicit && error.code === "ENOENT") return;
    throw new OperationError(
      "CONFIG_ERROR",
      "Không đọc được file môi trường MCP đã cấu hình.",
    );
  }
}
