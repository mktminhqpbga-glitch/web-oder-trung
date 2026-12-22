import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  adminId,
  browser,
  linkProof,
  startApp,
} from "../../backend/test/helpers/api.js";
import { loadConfig } from "../src/config.js";
import { createOperationsServer } from "../src/server.js";

// Only this test fixture creates account-link proofs. The MCP package has no
// account-link secret and cannot choose or impersonate a customer's identity.
async function connect(t, base, cookie, folder, overrides = {}) {
  const config = loadConfig({
    MOOZ_API_URL: base,
    MOOZ_ADMIN_COOKIE: cookie,
    MOOZ_MCP_ACCESS: "read-write",
    MOOZ_MCP_APPROVAL_DIR: join(folder, "approvals"),
    MOOZ_MCP_AUDIT_FILE: join(folder, "audit/events.jsonl"),
    ...overrides,
  });
  const app = createOperationsServer({ config });
  const client = new Client({ name: "backend-integration", version: "1" });
  const [serverTransport, clientTransport] =
    InMemoryTransport.createLinkedPair();
  await app.server.connect(serverTransport);
  await client.connect(clientTransport);
  t.after(async () => {
    await client.close();
    await app.close();
  });
  const call = async (name, args = {}) => {
    const reply = await client.callTool({ name, arguments: args });
    return reply.structuredContent || JSON.parse(reply.content[0].text);
  };
  const ok = async (name, args = {}) => {
    const result = await call(name, args);
    assert.equal(result.ok, true, `${name}: ${JSON.stringify(result)}`);
    return result.data;
  };
  const write = (name, args) => ok(name, { ...args, dry_run: false });
  const approved = async (name, args) => {
    const preview = await ok(name, args);
    const id = preview.approval.approval_id;
    // Trusted human-decision fixture, outside the MCP protocol. The unit suite
    // separately exercises the real interactive approval CLI over stdin.
    await app.approvals.decide(id, true);
    return write(name, { ...args, approval_id: id });
  };
  return { app, client, call, ok, write, approved };
}

for (const [mode, database] of [
  ["memory", ""],
  ["PostgreSQL", process.env.MCP_TEST_DATABASE_URL],
]) {
  test(
    `MCP to real backend: catalog, drafts, money, QR, refunds, chat and banners (${mode})`,
    {
      skip:
        database === undefined
          ? "Set MCP_TEST_DATABASE_URL to a separate seeded database"
          : false,
      timeout: 90000,
    },
    async (t) => {
      const folder = await mkdtemp(join(tmpdir(), "mooz-mcp-integration-"));
      t.after(() => rm(folder, { recursive: true, force: true }));
      const backend = await startApp(t, database, {
        env: { BANNER_MEDIA_DIR: join(folder, "media") },
      });
      const admin = browser(backend.base),
        buyer = browser(backend.base),
        stranger = browser(backend.base);
      await admin.post(
        "/api/session/link",
        linkProof(
          (await admin.get("/api/session")).link_challenge,
          undefined,
          adminId,
        ),
      );
      const mcp = await connect(t, backend.base, admin.cookie, folder);
      const run = randomUUID();
      let product, order, intent, paymentId, report, returnRequest;

      await t.test(
        "native authentication, strict role checks and four resources",
        async () => {
          assert.equal(
            (await mcp.ok("system_health")).database,
            database ? "connected" : "memory",
          );
          await stranger.get("/api/session");
          const denied = await connect(
            t,
            backend.base,
            stranger.cookie,
            join(folder, "denied"),
          );
          assert.equal(
            (await denied.call("orders_list")).error.code,
            "FORBIDDEN",
          );
          for (const resource of (await mcp.client.listResources()).resources) {
            assert.equal(
              (await mcp.client.readResource({ uri: resource.uri })).contents
                .length,
              1,
            );
          }
        },
      );

      await t.test(
        "category/contact/config and product import/search/hide use existing API validation",
        async () => {
          await mcp.write("category_create", {
            slug: "mcp_test",
            name: "Danh mục MCP",
          });
          await mcp.write("category_update", {
            slug: "mcp_test",
            changes: { name: "MCP kiểm thử" },
          });
          assert.ok(
            (await mcp.ok("categories_list")).categories.some(
              (row) => row.slug === "mcp_test",
            ),
          );
          await mcp.write("shop_contact_update", {
            name: "MooZ test",
            phone: "0901234567",
            zalo: "0901234567",
            email: "shop@example.test",
          });
          assert.equal(
            (await mcp.ok("categories_list")).contact.name,
            "MooZ test",
          );
          const input = {
            url: `https://item.taobao.com/item.htm?id=${run}-unreadable-image`,
            category: "mcp_test",
            publish: true,
          };
          assert.equal((await mcp.ok("product_import", input)).dry_run, true);
          product = await mcp.write("product_import", input);
          assert.equal(product.source_type, "admin_catalog");
          assert.ok(
            product.images.every((url) =>
              new URL(url).hostname.endsWith(".alicdn.com"),
            ),
          );
          assert.ok(
            product.image_cn_warnings_json.some(
              (row) => row.status === "contains_chinese",
            ),
          );
          assert.ok(
            product.image_cn_warnings_json.some(
              (row) => row.status === "needs_review",
            ),
          );
          await mcp.write("product_update", {
            product_id: product.id,
            changes: { title_vi: "Sản phẩm MCP test" },
          });
          assert.ok(
            (
              await mcp.ok("products_list", { q: "MCP", category: "mcp_test" })
            ).products.some((row) => row.id === product.id),
          );
          await mcp.write("product_update", {
            product_id: product.id,
            changes: { is_active: false },
          });
          assert.ok(
            !(
              await mcp.ok("products_list", { category: "mcp_test" })
            ).products.some((row) => row.id === product.id),
          );
          await buyer.post(
            "/api/cart/items",
            { product_id: product.id, quantity: 1 },
            404,
          );
          await mcp.write("product_update", {
            product_id: product.id,
            changes: { is_active: true },
          });
          await mcp.write("product_config_update", {
            customer_custom_link_enabled: false,
          });
          await buyer.post(
            "/api/products/crawl",
            { url: "https://item.taobao.com/item.htm?id=blocked" },
            409,
          );
          assert.ok(
            (await mcp.ok("products_list", { category: "mcp_test" })).products
              .length,
          );
          await mcp.write("product_config_update", {
            customer_custom_link_enabled: true,
          });
        },
      );

      await t.test(
        "draft queue/OCR/batch preserves retries and MAX_RETRIES_EXCEEDED",
        async () => {
          const queued = await mcp.write("drafts_queue", {
            product_ids: [product.id],
          });
          assert.equal(queued.drafts.length, 1);
          const id = queued.drafts[0].id;
          for (let attempt = 0; attempt < 3; attempt += 1)
            await mcp.write("drafts_process", { limit: 10 });
          const draft = (
            await mcp.ok("drafts_list", { status: "failed", limit: 100 })
          ).drafts.find((row) => row.id === id);
          assert.ok(draft, "Chinese fixture text must fail the native rescan");
          assert.equal(draft.attempt_count, 3);
          assert.equal(draft.error_code, "MAX_RETRIES_EXCEEDED");
          assert.match(draft.last_error, /vượt giới hạn 2/);
          assert.ok(
            draft.image_cn_warnings_json.some(
              (row) => row.status === "contains_chinese",
            ),
          );
          assert.equal(
            (await mcp.write("draft_retry", { draft_id: id })).attempt_count,
            0,
          );
        },
      );

      await t.test(
        "payment config approval, native 12h intent, report leaves money unpaid, concurrent receipt is single-use",
        async () => {
          await mcp.approved("payment_config_update", {
            changes: {
              pay_later: true,
              bank_transfer: true,
              bank_name: "VCB fixture",
              bank_bin: "970436",
              account_number: "0000000000",
              account_name: "MOOZ TEST",
            },
          });
          await buyer.put("/api/recipient", {
            customer_name: "Khách MCP",
            phone: "0901234567",
            shipping_address: "Hà Nội",
            copy_phone_to_zalo: true,
          });
          order = await buyer.post(
            "/api/orders",
            { items: [{ product_id: product.id, quantity: 1 }] },
            201,
          );
          const path = `/api/orders/${order.id}/transfer-intents`;
          intent = (await buyer.post(path, { amount_vnd: 5000 }, 201)).intent;
          assert.equal(
            Date.parse(intent.expires_at) - Date.parse(intent.created_at),
            12 * 3600000,
          );
          await buyer.post(`${path}/${intent.id}/report`, {});
          const awaiting = await mcp.ok("order_get", { order_id: order.id });
          assert.equal(Number(awaiting.order.paid_amount_vnd), 0);
          assert.equal(awaiting.intents[0].status, "pending_verification");
          await stranger.get(`/api/orders/${order.id}`, 404);
          const input = {
            order_id: order.id,
            intent_id: intent.id,
            action: "confirm",
            amount_vnd: 5000,
            reference_code: `${run}-receipt`,
            verified_received: true,
          };
          assert.equal(
            (
              await mcp.call("transfer_reconcile", {
                ...input,
                amount_vnd: 5001,
              })
            ).ok,
            false,
          );
          const preview = await mcp.ok("transfer_reconcile", input);
          await mcp.app.approvals.decide(preview.approval.approval_id, true);
          const results = await Promise.all(
            [0, 1].map(() =>
              mcp.call("transfer_reconcile", {
                ...input,
                dry_run: false,
                approval_id: preview.approval.approval_id,
              }),
            ),
          );
          assert.equal(
            results.filter((row) => row.ok).length,
            1,
            JSON.stringify(results),
          );
          const received = await mcp.ok("order_get", { order_id: order.id });
          assert.equal(Number(received.order.paid_amount_vnd), 5000);
          assert.equal(received.payments.length, 1);
          paymentId = received.payments[0].id;
          assert.equal(
            (await mcp.ok("order_reconcile", { order_id: order.id }))
              .consistent,
            true,
          );
          assert.ok(
            (await mcp.ok("orders_list")).orders.some(
              (row) => row.id === order.id,
            ),
          );
          assert.equal(
            (await mcp.ok("transfers_list", { order_id: order.id })).intents[0]
              .status,
            "confirmed",
          );
        },
      );

      await t.test(
        "fulfillment, QR inspection, unchanged 360h warranty and linked return/refund remain consistent",
        async () => {
          for (const fulfillment_status of [
            "ordered",
            "shipping",
            "delivered",
          ]) {
            await mcp.write("order_fulfillment_update", {
              order_id: order.id,
              fulfillment_status,
            });
          }
          const detail = await buyer.get(`/api/orders/${order.id}`);
          await buyer.get(detail.inspection_qr.payload);
          const inspected = await buyer.post(
            `/api/orders/${order.id}/inspection`,
            {
              checklist_items: [
                {
                  order_item_id: detail.items[0].id,
                  quantity: 1,
                  status: "issue",
                  issue_type: "Lỗi đường may",
                  note: "Kiểm thử MCP",
                },
              ],
            },
            201,
          );
          report = inspected.report;
          const activation = await buyer.post(
            `/api/orders/${order.id}/warranty/activate`,
            {},
          );
          assert.equal(
            activation.warranty_started_at,
            inspected.warranty.warranty_started_at,
          );
          assert.equal(
            Date.parse(activation.warranty_expires_at) -
              Date.parse(activation.warranty_started_at),
            360 * 3600000,
          );
          assert.ok(
            (
              await mcp.ok("inspections_list", { order_id: order.id })
            ).reports.some((row) => row.id === report.id),
          );
          await mcp.write("inspection_review", {
            report_id: report.id,
            admin_note: "Đã nhận báo cáo",
          });
          returnRequest = (
            await buyer.post(
              `/api/orders/${order.id}/returns`,
              {
                inspection_report_id: report.id,
                inspection_item_index: 0,
              },
              201,
            )
          ).return_request;
          await mcp.approved("return_review", {
            order_id: order.id,
            return_id: returnRequest.id,
            status: "approved",
          });
          const options = await mcp.ok("refund_options", {
            order_id: order.id,
            return_id: returnRequest.id,
          });
          assert.ok(Number(options.maximum_amount_vnd) >= 2000);
          const input = {
            order_id: order.id,
            return_id: returnRequest.id,
            payment_id: paymentId,
            amount_vnd: 2000,
            reference_code: `${run}-refund`,
            external_refund_completed: true,
          };
          assert.equal(
            (
              await mcp.call("refund_execute", {
                ...input,
                external_refund_completed: false,
              })
            ).ok,
            false,
          );
          assert.equal(
            (await mcp.call("refund_execute", { ...input, amount_vnd: 5001 }))
              .ok,
            false,
          );
          const refunded = await mcp.approved("refund_execute", input);
          assert.equal(Number(refunded.refund.amount_vnd), 2000);
          assert.equal(refunded.refund.payment_id, paymentId);
          assert.equal(
            (await mcp.ok("returns_list", { order_id: order.id })).returns[0]
              .status,
            "refunded",
          );
          assert.equal(
            (await mcp.ok("order_reconcile", { order_id: order.id }))
              .consistent,
            true,
          );
          assert.equal(
            (await mcp.ok("order_get", { order_id: order.id })).order
              .warranty_status,
            "active",
          );
          assert.ok(
            (await mcp.ok("order_activity", { order_id: order.id })).events
              .length,
          );
        },
      );

      await t.test(
        "guest chat keeps original 1h expiry; Admin reply replay does not create another message",
        async () => {
          const sent = await buyer.post(
            "/api/chat/messages",
            { client_message_id: randomUUID(), body: "Xin hỗ trợ đơn MCP" },
            201,
          );
          const conversation = sent.conversation;
          assert.equal(
            Date.parse(conversation.expires_at) -
              Date.parse(conversation.created_at),
            3600000,
          );
          assert.ok(
            (await mcp.ok("chats_list")).conversations.some(
              (row) => row.id === conversation.id,
            ),
          );
          const reply = {
            conversation_id: conversation.id,
            client_message_id: randomUUID(),
            body: "Shop đã nhận thông tin.",
          };
          await mcp.write("chat_reply", reply);
          await mcp.write("chat_reply", reply);
          const history = await mcp.ok("chat_messages", {
            conversation_id: conversation.id,
          });
          assert.equal(
            history.messages.filter((row) => row.body === reply.body).length,
            1,
          );
          assert.equal(
            (await buyer.get("/api/chat")).conversation.expires_at,
            conversation.expires_at,
          );
        },
      );

      await t.test(
        "pending manual receipt, cancelled transfer, fee approval and original-wallet refund",
        async () => {
          const second = await buyer.post(
            "/api/orders",
            { items: [{ product_id: product.id, quantity: 1 }] },
            201,
          );
          const path = `/api/orders/${second.id}`;
          const open = (
            await buyer.post(
              path + "/transfer-intents",
              { amount_vnd: 1000 },
              201,
            )
          ).intent;
          await mcp.approved("transfer_reconcile", {
            order_id: second.id,
            intent_id: open.id,
            action: "cancel",
          });
          const pending = (
            await buyer.post(
              path + "/payments",
              {
                method: "manual",
                amount_vnd: 1000,
                reference_code: `${run}-manual`,
              },
              201,
            )
          ).payment;
          await mcp.approved("payment_confirm", {
            order_id: second.id,
            payment_id: pending.id,
            amount_vnd: 1000,
            verified_received: true,
          });
          const quote = (
            await mcp.approved("charges_propose", {
              order_id: second.id,
              weight_kg: 0.5,
              domestic_shipping_cny: 1,
              rate_per_kg_vnd: 30000,
              other_fee_vnd: 500,
              reference_code: `${run}-fee`,
              reason: "Cân nặng và phí nội địa",
            })
          ).quote;
          assert.equal(Number(quote.amount_vnd), 19000);
          assert.equal(
            Number(
              (await mcp.ok("order_get", { order_id: second.id })).order
                .total_vnd,
            ),
            Number(second.total_vnd),
          );
          await mcp.approved("charge_cancel", {
            order_id: second.id,
            quote_id: quote.id,
          });
          assert.equal(
            (await mcp.ok("order_reconcile", { order_id: second.id }))
              .consistent,
            true,
          );

          const member = browser(backend.base);
          await member.post(
            "/api/session/link",
            linkProof((await member.get("/api/session")).link_challenge),
          );
          await member.put("/api/recipient", {
            customer_name: "Khách ví",
            phone: "0901234567",
            shipping_address: "Hà Nội",
            copy_phone_to_zalo: true,
          });
          const balance = (await member.get("/api/session")).wallet_balance_vnd;
          const paidOrder = await member.post(
            "/api/orders",
            { items: [{ product_id: product.id, quantity: 1 }] },
            201,
          );
          const memberPath = `/api/orders/${paidOrder.id}`;
          await member.post(memberPath + "/payment-method", {
            method: "pay_later",
          });
          const paid = (
            await member.post(
              memberPath + "/payments",
              {
                method: "wallet",
                amount_vnd: 5000,
                reference_code: `${run}-wallet`,
              },
              201,
            )
          ).payment;
          for (const fulfillment_status of [
            "ordered",
            "shipping",
            "delivered",
          ]) {
            await mcp.write("order_fulfillment_update", {
              order_id: paidOrder.id,
              fulfillment_status,
            });
          }
          const inspected = (
            await member.post(
              memberPath + "/inspection",
              {
                checklist_items: [
                  {
                    order_item_id: paidOrder.items[0].id,
                    quantity: 1,
                    status: "issue",
                    issue_type: "Lỗi mẫu ví",
                  },
                ],
              },
              201,
            )
          ).report;
          const returned = (
            await member.post(
              memberPath + "/returns",
              {
                inspection_report_id: inspected.id,
                inspection_item_index: 0,
              },
              201,
            )
          ).return_request;
          await mcp.approved("return_review", {
            order_id: paidOrder.id,
            return_id: returned.id,
            status: "approved",
          });
          const refunded = await mcp.approved("refund_execute", {
            order_id: paidOrder.id,
            return_id: returned.id,
            payment_id: paid.id,
            amount_vnd: 2000,
            reference_code: `${run}-wallet-refund`,
          });
          assert.equal(refunded.refund.method, "wallet");
          assert.equal(
            (await member.get("/api/session")).wallet_balance_vnd,
            balance - 5000 + 2000,
          );
          assert.equal(
            (await mcp.ok("order_reconcile", { order_id: paidOrder.id }))
              .consistent,
            true,
          );
        },
      );

      await t.test(
        "banner AI job returns promptly, fallback stays draft, version checks and deletion work",
        async () => {
          const created = await mcp.write("banner_topic_generate", {
            request_id: randomUUID(),
            name: "Chủ đề MCP",
            placement: "hero",
            aspect_ratio: "3:2",
            image_count: 1,
          });
          let topic = created.topic;
          for (
            let attempt = 0;
            attempt < 120 && !["ready", "failed"].includes(topic.status);
            attempt += 1
          ) {
            await delay(75);
            topic = (await mcp.ok("banner_topic_get", { topic_id: topic.id }))
              .topic;
          }
          assert.equal(topic.status, "ready");
          assert.equal(topic.fallback_used, true);
          assert.ok(
            (await mcp.ok("banner_topics_list")).topics.some(
              (row) => row.id === topic.id,
            ),
          );
          const applied = await mcp.write("banner_topic_apply", {
            topic_id: topic.id,
            request_id: randomUUID(),
            image_index: 0,
            reviewed: true,
            settings: { title: "Ảnh kiểm thử MCP", cta_text: "Xem sản phẩm" },
          });
          assert.equal(applied.banner.status, "draft");
          assert.ok(
            !(await mcp.ok("banners_list", { admin: false })).banners.some(
              (row) => row.id === applied.banner.id,
            ),
          );
          const changed = await mcp.write("banner_update", {
            banner_id: applied.banner.id,
            expected_version: applied.banner.version,
            changes: { title: "Đã duyệt nháp" },
          });
          assert.equal(
            (
              await mcp.call("banner_update", {
                banner_id: applied.banner.id,
                expected_version: applied.banner.version,
                changes: { title: "Version cũ" },
                dry_run: false,
              })
            ).ok,
            false,
          );
          await mcp.write("banner_delete", {
            banner_id: changed.banner.id,
            expected_version: changed.banner.version,
          });
          assert.ok(
            !(await mcp.ok("banners_list")).banners.some(
              (row) => row.id === changed.banner.id,
            ),
          );
          const draft = (
            await mcp.write("banner_create", {
              settings: { title: "Nháp MCP" },
            })
          ).banner;
          await mcp.write("banners_reorder", {
            items: [
              { id: draft.id, expected_version: draft.version, sort_order: 7 },
            ],
          });
          const reordered = (await mcp.ok("banners_list")).banners.find(
            (row) => row.id === draft.id,
          );
          assert.equal(reordered.sort_order, 7);
          await mcp.write("banner_delete", {
            banner_id: draft.id,
            expected_version: reordered.version,
          });
        },
      );

      if (database)
        await t.test(
          "real email/password Admin sign-in uses backend authentication",
          async () => {
            const password = "MCP bootstrap fixture password 123!";
            const child = spawn(
              process.execPath,
              [
                fileURLToPath(
                  new URL(
                    "../../backend/scripts/set-password.js",
                    import.meta.url,
                  ),
                ),
                "admin@example.test",
              ],
              {
                env: {
                  ...process.env,
                  NODE_ENV: "test",
                  DATABASE_URL: database,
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
            const exited = once(child, "exit");
            child.stdin.end(password + "\n");
            assert.equal((await exited)[0], 0, output);
            assert.ok(!output.includes(password));
            const login = await connect(
              t,
              backend.base,
              "",
              join(folder, "login"),
              {
                MOOZ_ADMIN_EMAIL: "admin@example.test",
                MOOZ_ADMIN_PASSWORD: password,
              },
            );
            assert.ok(await login.ok("operations_overview"));
          },
        );
    },
  );
}
