import { createInterface } from "node:readline/promises";
import { loadConfig } from "./config.js";
import { Approvals } from "./approvals.js";
import { safeError } from "./errors.js";
import { loadRuntimeEnvironment } from "./env.js";

try {
  loadRuntimeEnvironment();
  const [command, id, ...extra] = process.argv.slice(2);
  if (!["show", "approve", "reject"].includes(command) || !id || extra.length)
    throw new Error(
      "Usage: node src/approve.js show|approve|reject APPROVAL_ID",
    );
  const approvals = new Approvals(loadConfig()),
    pending = await approvals.read(id);
  console.log(
    JSON.stringify(
      {
        tool: pending.tool,
        actor: pending.actor,
        api_origin: pending.api_origin,
        expires_at: new Date(pending.expires_at).toISOString(),
        preview: pending.preview,
      },
      null,
      2,
    ),
  );
  if (command !== "show") {
    const phrase = (command === "approve" ? "APPROVE " : "REJECT ") + id;
    const reader = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    const response = await reader.question(
      "Kiểm tra nội dung trên; nhập chính xác " + phrase + ": ",
    );
    reader.close();
    if (response.trim() !== phrase)
      throw new Error("Không xác nhận; chưa ghi quyết định.");
    console.log(
      JSON.stringify(await approvals.decide(id, command === "approve")),
    );
  }
} catch (error) {
  console.error(
    JSON.stringify(
      error.code
        ? safeError(error)
        : { code: "APPROVAL_CLI_ERROR", message: error.message },
    ),
  );
  process.exitCode = 1;
}
