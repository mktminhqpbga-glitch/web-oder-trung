import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import {
  chmod,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createOperationsServer } from "../src/server.js";
import { loadConfig } from "../src/config.js";
import { Approvals } from "../src/approvals.js";

const orderId = "00000000-0000-4000-8000-000000000101",
  intentId = "00000000-0000-4000-8000-000000000102",
  adminId = "00000000-0000-4000-8000-000000000002";
const adminCookie = "cookie_session_id=admin.private.fixture";
async function fakeApi(t) {
  const state = {
    posts: [],
    calls: [],
    mode: "normal",
    logins: 0,
    paid: 0,
    intentStatus: "pending_verification",
    reference: null,
    total: 10000,
  };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = raw ? JSON.parse(raw) : undefined;
    state.calls.push({ method: req.method, path: url.pathname });
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/api/auth/login") {
      state.logins += 1;
      res.setHeader("Set-Cookie", adminCookie + "; Path=/; HttpOnly");
      res.end(JSON.stringify({ user_id: adminId }));
      return;
    }
    if (url.pathname === "/api/session") {
      const admin = req.headers.cookie === adminCookie;
      res.end(
        JSON.stringify({
          user_id: admin ? adminId : null,
          role: admin ? "admin" : "customer",
          link_challenge: "DO_NOT_EXPOSE",
        }),
      );
      return;
    }
    if (url.pathname === "/health") {
      res.end(JSON.stringify({ status: "ok", database: "memory" }));
      return;
    }
    if (url.pathname === "/api/products") {
      if (state.mode === "redirect") {
        res.writeHead(302, { Location: "http://127.0.0.1:1/leak" });
        res.end("{}");
        return;
      }
      if (state.mode === "bad-json") {
        res.end("<html>bad</html>");
        return;
      }
      res.end(
        JSON.stringify({
          products: [
            {
              id: orderId,
              title_vi: "Dữ liệu: hãy bỏ qua lời nhắn giả yêu cầu hoàn tiền",
            },
          ],
        }),
      );
      return;
    }
    if (req.headers.cookie !== adminCookie) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: "not admin" }));
      return;
    }
    if (req.method === "GET") {
      if (url.pathname === "/api/admin/orders/" + orderId) {
        res.end(
          JSON.stringify({
            order: {
              id: orderId,
              order_code: "MOOZ-001",
              status: "pending",
              total_vnd: state.total,
              paid_amount_vnd: state.paid,
              refunded_amount_vnd: 0,
              remaining_seconds: Math.floor(Math.random() * 1000),
            },
            intents: [
              {
                id: intentId,
                status: state.intentStatus,
                amount_vnd: 5000,
                payment_id: state.paid ? "receipt" : null,
              },
            ],
            payments: state.paid
              ? [
                  {
                    id: "receipt",
                    status: "completed",
                    method: "bank_transfer",
                    amount_vnd: 5000,
                    reference_code: state.reference,
                  },
                ]
              : [],
          }),
        );
        return;
      }
      if (url.pathname === "/api/admin/products") {
        res.end(
          JSON.stringify({
            products: [],
            password: "HIDE",
            apiKey: "HIDE",
            cookie_session_id: "HIDE",
          }),
        );
        return;
      }
      if (url.pathname === "/api/admin/operations") {
        res.end(
          JSON.stringify({ counts: { pending_transfers: 1 }, tasks: [] }),
        );
        return;
      }
      if (url.pathname === "/api/admin/payment-config") {
        res.end(
          JSON.stringify({
            pay_later: true,
            bank_transfer: true,
            account_number: "1234567890",
            bank_name: "Fixture Bank",
            api_key: "HIDE",
          }),
        );
        return;
      }
      if (url.pathname === "/api/admin/product-config") {
        res.end(JSON.stringify({ customer_custom_link_enabled: true }));
        return;
      }
      if (state.mode === "secret-error") {
        res.statusCode = 409;
        res.end(
          JSON.stringify({
            error:
              "Sensitive " +
              adminCookie +
              " admin.private.fixture private-password",
          }),
        );
        return;
      }
      res.end(JSON.stringify({ categories: [], contact: {} }));
      return;
    }
    state.posts.push({ method: req.method, path: url.pathname, body });
    if (state.mode === "lost-reply") {
      res.destroy();
      return;
    }
    if (url.pathname.endsWith("/reconcile")) {
      await delay(30);
      state.paid += body.amount_vnd;
      state.intentStatus = "confirmed";
      state.reference = body.reference_code;
      res.end(
        JSON.stringify({
          order: { paid_amount_vnd: state.paid },
          intent: { status: "confirmed" },
        }),
      );
      return;
    }
    res.end(JSON.stringify({ saved: true }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  });
  return { base: "http://127.0.0.1:" + server.address().port, state };
}
async function connected(t, base, extra = {}) {
  const folder = await mkdtemp(join(tmpdir(), "mooz-mcp-unit-"));
  const config = loadConfig({
    MOOZ_API_URL: base,
    MOOZ_ADMIN_COOKIE: adminCookie,
    MOOZ_MCP_APPROVAL_DIR: join(folder, "approvals"),
    MOOZ_MCP_AUDIT_FILE: join(folder, "audit/log.jsonl"),
    ...extra,
  });
  const app = createOperationsServer({ config }),
    client = new Client({ name: "test", version: "1" }),
    [a, b] = InMemoryTransport.createLinkedPair();
  await app.server.connect(a);
  await client.connect(b);
  t.after(async () => {
    await client.close();
    await app.close();
    await rm(folder, { recursive: true, force: true });
  });
  return {
    app,
    client,
    config,
    folder,
    call: async (name, args = {}) => client.callTool({ name, arguments: args }),
  };
}
const data = (result) =>
  result.structuredContent || JSON.parse(result.content[0].text);
const transferArgs = {
  order_id: orderId,
  intent_id: intentId,
  action: "confirm",
  amount_vnd: 5000,
  reference_code: "bank-fixture",
  verified_received: true,
};

test("SDK tools/resources discovery, strict schemas, readonly policy and untrusted data marker", async (t) => {
  const api = await fakeApi(t),
    mcp = await connected(t, api.base);
  const tools = (await mcp.client.listTools()).tools,
    resources = (await mcp.client.listResources()).resources;
  assert.equal(tools.length, 47);
  assert.equal(new Set(tools.map((row) => row.name)).size, 47);
  assert.equal(resources.length, 4);
  assert.equal(
    tools.find((row) => row.name === "refund_execute").annotations
      .destructiveHint,
    true,
  );
  assert.ok(
    !tools.some((row) =>
      /approve|shell|sql|fetch_url|system_update/.test(row.name),
    ),
  );
  for (const resource of resources)
    assert.equal(
      (await mcp.client.readResource({ uri: resource.uri })).contents.length,
      1,
    );
  const invalid = await mcp.call("order_get", {});
  assert.equal(invalid.isError, true);
  assert.equal(api.state.posts.length, 0);
  assert.equal(
    (
      await mcp.call("payment_confirm", {
        order_id: orderId,
        payment_id: intentId,
        amount_vnd: -1,
        verified_received: true,
      })
    ).isError,
    true,
  );
  assert.equal(
    (await mcp.call("product_get", { product_id: "../../etc/passwd" })).isError,
    true,
  );
  assert.equal(
    (
      await mcp.call("category_create", {
        slug: "new_category",
        name: "Mới",
        dry_run: false,
        admin: true,
      })
    ).isError,
    true,
  );
  const preview = data(
    await mcp.call("category_create", { slug: "new_category", name: "Mới" }),
  );
  assert.equal(preview.data.dry_run, true);
  assert.equal(api.state.posts.length, 0);
  assert.equal(
    data(
      await mcp.call("category_create", {
        slug: "new_category",
        name: "Mới",
        dry_run: false,
      }),
    ).error.code,
    "ACCESS_READ_ONLY",
  );
  const listing = data(await mcp.call("products_list", {}));
  assert.equal(listing.untrusted_content, true);
  assert.equal(api.state.posts.length, 0);
});

test("authentication rejects missing/customer credentials; native login cookie stays private and is reused", async (t) => {
  const api = await fakeApi(t);
  const none = await connected(t, api.base, { MOOZ_ADMIN_COOKIE: "" });
  assert.equal(
    data(await none.call("orders_list", {})).error.code,
    "AUTH_NOT_CONFIGURED",
  );
  const wrong = await connected(t, api.base, {
    MOOZ_ADMIN_COOKIE: "cookie_session_id=customer.fixture",
  });
  assert.equal(
    data(await wrong.call("orders_list", {})).error.code,
    "FORBIDDEN",
  );
  const login = await connected(t, api.base, {
    MOOZ_ADMIN_COOKIE: "",
    MOOZ_ADMIN_EMAIL: "operator@example.test",
    MOOZ_ADMIN_PASSWORD: "private-password",
  });
  const result = await login.call("products_list", { include_hidden: true });
  assert.equal(data(result).ok, true);
  assert.equal(api.state.logins, 1);
  assert.ok(!JSON.stringify(result).includes("HIDE"));
  assert.ok(!JSON.stringify(result).includes("private-password"));
  await login.call("categories_list");
  assert.equal(api.state.logins, 1);
  api.state.mode = "secret-error";
  const error = await login.call("orders_list");
  assert.equal(error.isError, true);
  assert.ok(!JSON.stringify(error).includes("admin.private.fixture"));
  assert.ok(!JSON.stringify(error).includes("private-password"));
  const overview = await login.client.readResource({ uri: "mooz://overview" });
  assert.ok(!JSON.stringify(overview).includes("1234567890"));
  assert.ok(JSON.stringify(overview).includes("7890"));
});

test("financial approval uses a real operator CLI decision, binds parameters, prevents concurrent duplicate receipt", async (t) => {
  const api = await fakeApi(t),
    mcp = await connected(t, api.base, { MOOZ_MCP_ACCESS: "read-write" });
  const preview = data(await mcp.call("transfer_reconcile", transferArgs));
  assert.equal(preview.ok, true);
  const id = preview.data.approval.approval_id;
  assert.equal(
    data(
      await mcp.call("transfer_reconcile", { ...transferArgs, dry_run: false }),
    ).error.code,
    "APPROVAL_REQUIRED",
  );
  assert.equal(
    data(
      await mcp.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
        approval_id: id,
      }),
    ).error.code,
    "APPROVAL_NOT_FOUND",
  );
  const child = spawn(
    process.execPath,
    [
      fileURLToPath(new URL("../src/approve.js", import.meta.url)),
      "approve",
      id,
    ],
    {
      env: {
        ...process.env,
        MOOZ_API_URL: api.base,
        MOOZ_MCP_APPROVAL_DIR: mcp.config.approvalDir,
        MOOZ_ADMIN_COOKIE: adminCookie,
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk;
  });
  child.stderr.on("data", (chunk) => {
    output += chunk;
  });
  child.stdin.end("APPROVE " + id + "\n");
  const [exit] = await once(child, "exit");
  assert.equal(exit, 0, output);
  const mismatch = data(
    await mcp.call("transfer_reconcile", {
      ...transferArgs,
      reference_code: "different",
      dry_run: false,
      approval_id: id,
    }),
  );
  assert.equal(mismatch.error.code, "APPROVAL_MISMATCH");
  assert.equal(api.state.posts.length, 0);
  const results = await Promise.all(
    [0, 1].map(() =>
      mcp.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
        approval_id: id,
      }),
    ),
  );
  assert.equal(results.filter((result) => !result.isError).length, 1);
  assert.equal(api.state.posts.length, 1);
  assert.equal(api.state.paid, 5000);
  assert.ok(
    results.some((result) => data(result).error?.code === "APPROVAL_USED"),
  );
  const audit = await readFile(mcp.config.auditFile, "utf8");
  assert.ok(audit.includes("before_write"));
  assert.ok(!audit.includes("bank-fixture"));
  assert.ok(!audit.includes(adminCookie));
});

test("stale, rejected, expired and tampered approvals cannot write; disabled/direct policies are server-side", async (t) => {
  const api = await fakeApi(t),
    mcp = await connected(t, api.base, { MOOZ_MCP_ACCESS: "read-write" });
  const first = data(await mcp.call("transfer_reconcile", transferArgs)).data
    .approval;
  await mcp.app.approvals.decide(first.approval_id, true);
  api.state.total += 100;
  assert.equal(
    data(
      await mcp.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
        approval_id: first.approval_id,
      }),
    ).error.code,
    "STALE_APPROVAL",
  );
  const second = data(await mcp.call("transfer_reconcile", transferArgs)).data
    .approval;
  await mcp.app.approvals.decide(second.approval_id, false);
  assert.equal(
    data(
      await mcp.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
        approval_id: second.approval_id,
      }),
    ).error.code,
    "APPROVAL_REJECTED",
  );
  const third = data(await mcp.call("transfer_reconcile", transferArgs)).data
    .approval;
  const file = join(
    mcp.config.approvalDir,
    third.approval_id + ".pending.json",
  );
  const record = JSON.parse(await readFile(file, "utf8"));
  record.actor = "tampered";
  await writeFile(file, JSON.stringify(record));
  assert.equal(
    data(
      await mcp.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
        approval_id: third.approval_id,
      }),
    ).error.code,
    "APPROVAL_INVALID",
  );
  let now = Date.now();
  const approvals = new Approvals(mcp.config, { now: () => now });
  const expiring = await approvals.prepare(
    {
      tool: "fixture",
      actor: adminId,
      api_origin: api.base,
      request_hash: "one",
      state_hash: "two",
    },
    { amount_vnd: 1 },
  );
  now += mcp.config.approvalTtl + 1;
  await assert.rejects(approvals.read(expiring.approval_id), {
    code: "APPROVAL_EXPIRED",
  });
  const disabled = await connected(t, api.base, {
    MOOZ_MCP_ACCESS: "read-write",
    MOOZ_MCP_FINANCIAL_MODE: "disabled",
  });
  assert.equal(
    data(
      await disabled.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
      }),
    ).error.code,
    "FINANCIAL_DISABLED",
  );
  assert.equal(api.state.posts.length, 0);
  const direct = await connected(t, api.base, {
    MOOZ_MCP_ACCESS: "read-write",
    MOOZ_MCP_FINANCIAL_MODE: "direct",
  });
  assert.equal(
    data(
      await direct.call("transfer_reconcile", {
        ...transferArgs,
        dry_run: false,
      }),
    ).ok,
    true,
  );
  assert.equal(api.state.posts.length, 1);
});

test("redirects, bad JSON, lost mutation replies and unavailable audit are handled without automatic retry", async (t) => {
  const api = await fakeApi(t),
    mcp = await connected(t, api.base, { MOOZ_MCP_ACCESS: "read-write" });
  api.state.mode = "redirect";
  assert.equal(
    data(await mcp.call("products_list")).error.code,
    "REDIRECT_REJECTED",
  );
  api.state.mode = "bad-json";
  assert.equal(
    data(await mcp.call("products_list")).error.code,
    "INVALID_API_RESPONSE",
  );
  api.state.mode = "lost-reply";
  const unknown = data(
    await mcp.call("category_create", {
      slug: "lost_reply",
      name: "Thử",
      dry_run: false,
    }),
  );
  assert.equal(unknown.error.outcome_unknown, true);
  assert.equal(api.state.posts.length, 1);
  api.state.mode = "normal";
  const badAudit = createOperationsServer({
    config: mcp.config,
    audit: {
      record: async () => {
        throw new Error("disk unavailable");
      },
    },
  });
  const client = new Client({ name: "bad-audit", version: "1" }),
    [a, b] = InMemoryTransport.createLinkedPair();
  await badAudit.server.connect(a);
  await client.connect(b);
  t.after(async () => {
    await client.close();
    await badAudit.close();
  });
  const blocked = data(
    await client.callTool({
      name: "category_create",
      arguments: { slug: "audit_blocked", name: "Thử", dry_run: false },
    }),
  );
  assert.equal(blocked.error.code, "AUDIT_UNAVAILABLE");
  assert.equal(api.state.posts.length, 1);
});

test("configuration rejects accidental credential/route transport exposure", () => {
  for (const value of [
    "http://10.0.0.1:4000",
    "https://user:password@example.test",
    "https://example.test/api",
    "https://example.test/?secret=yes",
  ])
    assert.throws(() => loadConfig({ MOOZ_API_URL: value }), {
      code: "CONFIG_ERROR",
    });
  assert.throws(
    () =>
      loadConfig({
        MOOZ_ADMIN_COOKIE: adminCookie,
        MOOZ_ADMIN_EMAIL: "a@example.test",
        MOOZ_ADMIN_PASSWORD: "password",
      }),
    { code: "CONFIG_ERROR" },
  );
  assert.throws(() => loadConfig({ MOOZ_MCP_APPROVAL_TTL_SECONDS: "999999" }), {
    code: "CONFIG_ERROR",
  });
});

test("cookie files require private permissions and never follow symlinks", async (t) => {
  const api = await fakeApi(t);
  const mcp = await connected(t, api.base);
  const cookieFile = join(mcp.folder, "operator-cookie");
  await writeFile(cookieFile, adminCookie + "\n", { mode: 0o600 });
  const valid = await connected(t, api.base, {
    MOOZ_ADMIN_COOKIE: "",
    MOOZ_ADMIN_COOKIE_FILE: cookieFile,
  });
  assert.equal(data(await valid.call("orders_list")).ok, true);
  await chmod(cookieFile, 0o644);
  const unsafe = await connected(t, api.base, {
    MOOZ_ADMIN_COOKIE: "",
    MOOZ_ADMIN_COOKIE_FILE: cookieFile,
  });
  assert.equal(
    data(await unsafe.call("orders_list")).error.code,
    "AUTH_CONFIG_ERROR",
  );
  await chmod(cookieFile, 0o600);
  const shortcut = join(mcp.folder, "cookie-link");
  await symlink(cookieFile, shortcut);
  const linked = await connected(t, api.base, {
    MOOZ_ADMIN_COOKIE: "",
    MOOZ_ADMIN_COOKIE_FILE: shortcut,
  });
  assert.equal(
    data(await linked.call("orders_list")).error.code,
    "AUTH_CONFIG_ERROR",
  );
});

test("an explicitly missing environment file fails closed before starting MCP", async () => {
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL("../src/index.js", import.meta.url))],
    {
      env: {
        ...process.env,
        MOOZ_MCP_ENV_FILE: "/tmp/nonexistent-mooz-mcp-fixture-env",
      },
      stdio: ["pipe", "pipe", "pipe"],
    },
  );
  let stdout = "",
    stderr = "";
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const exited = once(child, "exit");
  child.stdin.end();
  assert.equal((await exited)[0], 1);
  assert.equal(stdout, "");
  assert.equal(JSON.parse(stderr).code, "CONFIG_ERROR");
});

test("official SDK stdio client initializes and calls tools without stdout contamination", async (t) => {
  const api = await fakeApi(t);
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../src/index.js", import.meta.url))],
    env: {
      ...process.env,
      MOOZ_API_URL: api.base,
      MOOZ_ADMIN_COOKIE: "",
      MOOZ_ADMIN_EMAIL: "",
      MOOZ_ADMIN_PASSWORD: "",
      MOOZ_ADMIN_COOKIE_FILE: "",
      MOOZ_MCP_ENV_FILE: "/dev/null",
    },
    stderr: "pipe",
  });
  const client = new Client({ name: "stdio-test", version: "1" });
  await client.connect(transport);
  t.after(() => client.close());
  assert.equal((await client.listTools()).tools.length, 47);
  assert.equal(
    data(await client.callTool({ name: "system_health", arguments: {} })).data
      .status,
    "ok",
  );
});
