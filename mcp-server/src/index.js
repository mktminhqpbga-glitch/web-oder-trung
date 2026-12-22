import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createOperationsServer } from "./server.js";
import { safeError } from "./errors.js";
import { loadRuntimeEnvironment } from "./env.js";

try {
  loadRuntimeEnvironment();
  const app = createOperationsServer();
  await app.server.connect(new StdioServerTransport());
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => void app.close().finally(() => process.exit(0)));
} catch (error) {
  process.stderr.write(JSON.stringify(safeError(error)) + "\n");
  process.exitCode = 1;
}
