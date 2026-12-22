import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import pg from 'pg';
import { adminId, browser, linkProof, startApp } from './helpers/api.js';

for (const [mode, databaseUrl] of [
  ['memory', ''],
  ['PostgreSQL', process.env.OPERATIONS_TEST_DATABASE_URL],
]) {
  test(
    `accounts, charges and operations (${mode})`,
    {
      skip: databaseUrl === undefined ? 'Set OPERATIONS_TEST_DATABASE_URL to a fresh seeded database' : false,
      timeout: 60000,
    },
    async (t) => {
      const { base } = await startApp(t, databaseUrl);
      const admin = browser(base),
        outsider = browser(base);
      let buyer = browser(base);
      const nonce = randomUUID(),
        email = `buyer-${nonce}@example.test`,
        password = 'Example strong password 123!';
      let product, order, quote, paymentId, accountId;
      const adminOrder = () => `/api/admin/orders/${order.id}`;
      const orderPath = () => `/api/orders/${order.id}`;
      await admin.post(
        '/api/session/link',
        linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId),
      );
      const db = databaseUrl ? new pg.Client({ connectionString: databaseUrl }) : null;
      if (db) {
        await db.connect();
        t.after(() => db.end());
      }

      await t.test('malformed contact and category updates cannot erase operational settings', async () => {
        const contact = { name: 'Shop kiểm thử', phone: '0901234567', zalo: '0901234567', email: 'shop@example.test' };
        await admin.put('/api/admin/shop-info', contact);
        for (const input of [[], {}, { unknown: 'Không được xóa liên hệ' }]) {
          await admin.put('/api/admin/shop-info', input, 400);
          assert.deepEqual((await admin.get('/api/admin/shop-info')).contact, contact);
        }
        const slug = 'test_' + nonce.slice(0, 8);
        const { category } = await admin.post('/api/admin/categories', { slug, name: 'Danh mục kiểm thử' });
        for (const input of [[], {}, { slug: 'changed' }, { is_active: null }, { unknown: true }]) {
          await admin.patch('/api/admin/categories/' + slug, input, 400);
          const stored = (await admin.get('/api/admin/shop-info')).categories.find((row) => row.slug === slug);
          assert.deepEqual(stored, category);
        }
        await admin.patch('/api/admin/categories/' + slug, { is_active: false });
        assert.ok(!(await outsider.get('/api/shop-info')).categories.some((row) => row.slug === slug));
      });

      await t.test(
        'registration claims guest orders, cart, private links, recipient and live chat atomically',
        async () => {
          product = await buyer.post('/api/products/custom-link', {
            url: `https://item.taobao.com/item.htm?id=${nonce}`,
          });
          await buyer.post('/api/cart/items', { product_id: product.id, quantity: 1 });
          await buyer.put('/api/recipient', {
            customer_name: 'Khách vận hành',
            phone: '0901234567',
          shipping_address: 'Hà Nội\nQuận Hoàn Kiếm',
            copy_phone_to_zalo: true,
          });
          order = await buyer.post('/api/orders', { items: [{ product_id: product.id, quantity: 1 }] }, 201);
          const guestMessage = { body: 'Giữ lịch sử của tôi', client_message_id: randomUUID() };
          const sentChat = await buyer.post(
            '/api/chat/messages',
            guestMessage,
            201,
          );
          const staleGuest = browser(base, buyer.cookie);
          const result = await buyer.post(
            '/api/auth/register',
            { name: 'Khách vận hành', email: email.toUpperCase(), password },
            201,
          );
          accountId = result.user_id;
          assert.equal(result.user.role, 'customer');
          assert.equal(result.user.email, email);
          assert.equal(result.user.password_hash, undefined);
          assert.equal(result.cart.items.length, 1);
          assert.equal((await buyer.get(orderPath())).user_id, accountId);
          assert.equal((await buyer.get('/api/recipient')).recipient.zalo_phone, '0901234567');
        assert.equal((await buyer.get('/api/recipient')).recipient.shipping_address, 'Hà Nội Quận Hoàn Kiếm');
          const chat = await buyer.get('/api/chat');
          assert.equal(chat.temporary, false);
          assert.equal(chat.conversation.expires_at, null);
          assert.equal(chat.messages[0].body, 'Giữ lịch sử của tôi');
          const replay = await buyer.post('/api/chat/messages', {
            ...guestMessage, conversation_id: sentChat.conversation.id,
          });
          assert.equal(replay.replayed, true);
          assert.equal(replay.message.id, guestMessage.client_message_id);
          assert.equal(replay.messages.length, 1);
          await staleGuest.get(orderPath(), 404);
          await staleGuest.get('/api/products/' + product.id, 404);
          assert.equal((await staleGuest.get('/api/chat')).conversation, null);
          if (db) {
            const {
              rows: [row],
            } = await db.query('SELECT password_hash FROM users WHERE id=$1', [accountId]);
            assert.match(row.password_hash, /^scrypt\$16384\$8\$1\$/);
            assert.ok(!row.password_hash.includes(password));
          }
          await outsider.post(
            '/api/auth/register',
            { name: 'Nâng quyền', email: 'admin-' + email, password, role: 'admin' },
            400,
          );
          await outsider.post('/api/auth/register', { name: 'Trùng', email, password }, 409);
        },
      );

      await t.test(
        'logout revokes copied signed cookie; login restores account history on another cookie',
        async () => {
          const old = browser(base, buyer.cookie);
          await buyer.post('/api/auth/logout', {});
          assert.equal((await old.get('/api/session')).user_id, null);
          await old.get(orderPath(), 404);
          buyer = browser(base);
          await buyer.post('/api/auth/login', { email, password: 'Incorrect password 123!' }, 401);
          await buyer.post('/api/auth/login', { email, password });
          assert.equal((await buyer.get('/api/session')).user_id, accountId);
          assert.equal(
            (await buyer.get('/api/orders')).some((row) => row.id === order.id),
            true,
          );
          assert.equal((await buyer.get('/api/chat')).messages[0].body, 'Giữ lịch sử của tôi');
          assert.equal((await buyer.get('/api/products/' + product.id)).id, product.id);
          const response = await fetch(base + '/api/auth/logout', {
            method: 'POST',
            headers: { Cookie: buyer.cookie, Origin: 'https://unrelated.example' },
          });
          assert.equal(response.status, 403);
          assert.equal((await buyer.get('/api/session')).user_id, accountId);
        },
      );

      await t.test(
        'failed password login merge rolls back ownership, chat and private link grants',
        async () => {
          const guest = browser(base);
          await guest.post('/api/products/custom-link', { url: product.source_url });
          const chat = await guest.post(
            '/api/chat/messages',
            { body: 'Không mất khi gộp lỗi', client_message_id: randomUUID() },
            201,
          );
          await guest.post('/api/cart/items', { product_id: product.id, quantity: 1 });
          const cart = await buyer.post('/api/cart/items', { product_id: product.id, quantity: 2147483647 });
          await guest.post('/api/auth/login', { email, password }, 409);
          assert.equal((await guest.get('/api/session')).user_id, null);
          assert.equal((await guest.get('/api/chat')).conversation.id, chat.conversation.id);
          assert.equal((await guest.get('/api/products/' + product.id)).id, product.id);
          await guest.get(orderPath(), 404);
          assert.equal((await buyer.get('/api/chat')).messages.length, 1);
          await buyer.patch('/api/cart/items/' + cart.items[0].id, { quantity: 1 });
        },
      );

      await t.test('charges are explicit, idempotent and cannot replace a live payment QR', async () => {
        await admin.put('/api/admin/payment-config', {
          bank_transfer: true,
          bank_bin: '970436',
          bank_name: 'Ngân hàng thử',
          account_number: '0000000000',
          account_name: 'TAI KHOAN MAU',
        });
        const intent = (await buyer.post(orderPath() + '/transfer-intents', { amount_vnd: 10000 }, 201))
          .intent;
        const input = {
          reference_code: nonce + '-quote',
          weight_kg: 1.25,
          domestic_shipping_cny: 6.5,
          rate_per_kg_vnd: 30000,
          other_fee_vnd: 2500,
          reason: '1,25kg, phí nội địa và đóng gói',
        };
        await outsider.post(adminOrder() + '/charges', input, 403);
        await admin.post(adminOrder() + '/charges', { ...input, weight_kg: 1.2345 }, 400);
        const quotes = await Promise.all(
          [1, 2].map(() =>
            admin.request(adminOrder() + '/charges', { method: 'POST', data: input, status: [200, 201] }),
          ),
        );
        assert.deepEqual(quotes.map((row) => row.status).sort(), [200, 201]);
        quote = quotes[0].body.quote;
        assert.equal(quote.amount_vnd, 62750);
        await admin.post(adminOrder() + '/charges', { ...input, reason: 'Khác nội dung' }, 409);
        await admin.post(adminOrder() + '/charges', { ...input, reference_code: nonce + '-other' }, 409);
        const decision = orderPath() + '/charges/' + quote.id;
        await outsider.get(orderPath() + '/activity', 404);
        await outsider.post(decision, { action: 'accept' }, 404);
        await buyer.post(decision, { action: 'accept' }, 409);
        assert.equal((await buyer.get(orderPath())).total_vnd, order.total_vnd);
        assert.equal(
          (await buyer.get(orderPath() + '/transfer-intents')).intents[0].qr_payload,
          intent.qr_payload,
        );
        await buyer.post(`${orderPath()}/transfer-intents/${intent.id}/cancel`, {});
        const accepted = await Promise.all([
          buyer.post(decision, { action: 'accept' }),
          buyer.post(decision, { action: 'accept' }),
        ]);
        assert.equal(accepted.filter((row) => row.replayed).length, 1);
        const updated = await buyer.get(orderPath());
        assert.equal(updated.total_vnd, order.total_vnd + 62750);
        assert.equal(updated.base_total_vnd, order.total_vnd);
        assert.equal(updated.additional_fee_vnd, 62750);
        assert.equal(updated.exchange_rate, order.exchange_rate);
        await admin.post(`${adminOrder()}/charges/${quote.id}`, { action: 'cancel' }, 409);
        assert.equal((await admin.get(adminOrder() + '/reconciliation')).consistent, true);
      });

      await t.test('report, actual receipt, work queue and order timeline stay consistent', async () => {
        const intent = (await buyer.post(orderPath() + '/transfer-intents', {}, 201)).intent;
        const pending = (
          await admin.post(
            adminOrder() + '/charges',
            { reference_code: nonce + '-cancel', other_fee_vnd: 1000, reason: 'Mẫu hủy phí' },
            201,
          )
        ).quote;
        await buyer.post(`${orderPath()}/charges/${pending.id}`, { action: 'cancel' });
        const before = (await admin.get('/api/admin/operations')).counts.pending_transfers;
        await buyer.post(`${orderPath()}/transfer-intents/${intent.id}/report`, {});
        await buyer.post(`${orderPath()}/transfer-intents/${intent.id}/report`, {});
        assert.equal((await buyer.get(orderPath())).paid_amount_vnd, 0);
        const tasks = await admin.get('/api/admin/operations');
        assert.equal(tasks.counts.pending_transfers, before + 1);
        assert.ok(tasks.tasks.some((row) => row.order_id === order.id && row.type === 'transfer'));
        await outsider.get('/api/admin/operations', 403);
        const received = await admin.post(`${adminOrder()}/transfer-intents/${intent.id}/reconcile`, {
          action: 'confirm',
          amount_vnd: intent.amount_vnd,
          reference_code: nonce + '-receipt',
        });
        paymentId = received.intent.payment_id;
        assert.equal(received.order.payment_status, 'paid');
        assert.equal((await admin.get('/api/admin/operations')).counts.pending_transfers, before);
        const history = await buyer.get(orderPath() + '/activity');
        assert.equal(history.events.filter((row) => row.type === 'transfer_reported').length, 1);
        assert.equal(history.events.filter((row) => row.type === 'payment_completed').length, 1);
        assert.ok(history.events.some((row) => row.type === 'quote_accepted'));
      });

      await t.test('refund caps exclude shipping extras and warranty remains exactly 360 hours', async () => {
        for (const fulfillment_status of ['ordered', 'shipping', 'delivered'])
          await admin.patch(adminOrder() + '/fulfillment', { fulfillment_status });
        const report = await buyer.post(
          orderPath() + '/inspection',
          {
            checklist_items: [
              {
                order_item_id: order.items[0].id,
                status: 'issue',
                quantity: 1,
                issue_type: 'Lỗi sản phẩm',
              },
            ],
          },
          201,
        );
        const again = await buyer.post(orderPath() + '/warranty/activate', {});
        assert.equal(again.warranty_started_at, report.warranty.warranty_started_at);
        assert.equal(
          Date.parse(again.warranty_expires_at) - Date.parse(again.warranty_started_at),
          1296000000,
        );
        const request = (
          await buyer.post(
            orderPath() + '/returns',
            { inspection_report_id: report.report.id, inspection_item_index: 0 },
            201,
          )
        ).return_request;
        const path = `${adminOrder()}/returns/${request.id}`;
        await admin.patch(path, { status: 'approved' });
        const input = {
          payment_id: paymentId,
          reference_code: nonce + '-refund',
          amount_vnd: order.total_vnd,
          confirmed: true,
        };
        await admin.post(path + '/refunds', { ...input, amount_vnd: order.total_vnd + 1 }, 409);
        await admin.post(path + '/refunds', input, 201);
        assert.equal((await admin.post(path + '/refunds', input)).replayed, true);
        const audit = await admin.get(adminOrder() + '/reconciliation');
        assert.equal(audit.consistent, true, JSON.stringify(audit));
        assert.equal(audit.totals.net_collected_vnd, 62750);
        const events = (await buyer.get(orderPath() + '/activity')).events;
        assert.equal(events.filter((row) => row.type === 'refund_completed').length, 1);
        assert.equal(events.filter((row) => row.type === 'warranty_started').length, 1);
        if (db) {
          await db.query(
            "UPDATE orders SET additional_fee_vnd=additional_fee_vnd+1,total_vnd=total_vnd+1,payment_status='partial' WHERE id=$1",
            [order.id],
          );
          const drift = await admin.get(adminOrder() + '/reconciliation');
          assert.equal(drift.consistent, false);
          assert.ok(drift.issues.some((row) => row.code === 'ADDITIONAL_FEES_MISMATCH'));
          await db.query(
            "UPDATE orders SET additional_fee_vnd=additional_fee_vnd-1,total_vnd=total_vnd-1,payment_status='paid' WHERE id=$1",
            [order.id],
          );
        }
      });

      await t.test('refund options are scoped, read-only and exclude money already refunded', async () => {
        const target=await buyer.post('/api/orders',{items:[{product_id:product.id,quantity:2}]},201);
        const path='/api/orders/'+target.id, control='/api/admin/orders/'+target.id;
        await buyer.post(path+'/payment-method',{method:'pay_later'});
        const payments=[];
        for (const amount of [50000,5000]) {
          const payment=(await buyer.post(path+'/payments',{method:'manual',amount_vnd:amount,
            reference_code:nonce+'-options-'+amount},201)).payment;
          await admin.post(`${control}/payments/${payment.id}/confirm`,{amount_vnd:amount,confirmed:true});
          payments.push(payment);
        }
        for (const fulfillment_status of ['ordered','shipping','delivered']) {
          await admin.patch(control+'/fulfillment',{fulfillment_status});
        }
        const requests=[];
        for (const reason of ['Lỗi phần đầu','Lỗi phần còn lại']) {
          requests.push((await buyer.post(path+'/returns',{order_item_id:target.items[0].id,quantity:1,reason},201)).return_request);
        }
        const endpoint=(request) => `${control}/returns/${request.id}`;
        const first=endpoint(requests[0]), second=endpoint(requests[1]);
        assert.equal((await admin.get(first+'/refund-options')).blocked_code,'RETURN_NOT_APPROVED');
        await buyer.get(first+'/refund-options',403);
        await outsider.get(first+'/refund-options',403);
        await admin.get(`${control}/returns/${randomUUID()}/refund-options`,404);
        for (const request of requests) await admin.patch(endpoint(request),{status:'approved'});
        const intent=(await buyer.post(path+'/transfer-intents',{amount_vnd:1000},201)).intent;
        assert.equal((await admin.get(first+'/refund-options')).blocked_code,'TRANSFER_OPEN');
        assert.equal((await buyer.get(path+'/transfer-intents')).intents[0].status,'awaiting_transfer');
        await buyer.post(`${path}/transfer-intents/${intent.id}/cancel`,{});
        const available=await admin.get(first+'/refund-options');
        assert.equal(available.maximum_amount_vnd,50000);
        assert.equal(available.options.length,2);
        assert.equal((await buyer.get(path)).paid_amount_vnd,55000);
        assert.equal((await buyer.get(path)).refunded_amount_vnd,0);
        await admin.post(first+'/refunds',{payment_id:payments[0].id,amount_vnd:50000,
          reference_code:nonce+'-options-refund-1',confirmed:true},201);
        assert.equal((await admin.get(first+'/refund-options')).blocked_code,'RETURN_ALREADY_REFUNDED');
        const remaining=await admin.get(second+'/refund-options');
        assert.equal(remaining.maximum_amount_vnd,5000);
        assert.deepEqual(remaining.options.map((row) => row.payment_id),[payments[1].id]);
        await admin.post(second+'/refunds',{payment_id:payments[1].id,amount_vnd:5001,
          reference_code:nonce+'-options-refund-2',confirmed:true},409);
        await admin.post(second+'/refunds',{payment_id:payments[1].id,amount_vnd:5000,
          reference_code:nonce+'-options-refund-2',confirmed:true},201);
        assert.equal((await admin.get(second+'/refund-options')).maximum_amount_vnd,0);
        assert.equal((await admin.get(control+'/reconciliation')).consistent,true);
      });

      await t.test('fee acceptance races a receipt safely and reopens only the extra balance', async () => {
        const extra = await buyer.post(
          '/api/orders',
          { items: [{ product_id: product.id, quantity: 1 }] },
          201,
        );
        const path = '/api/orders/' + extra.id,
          control = '/api/admin/orders/' + extra.id;
        await buyer.post(path + '/payment-method', { method: 'pay_later' });
        const payment = (
          await buyer.post(
            path + '/payments',
            { method: 'manual', amount_vnd: extra.total_vnd, reference_code: nonce + '-base' },
            201,
          )
        ).payment;
        const surcharge = (
          await admin.post(
            control + '/charges',
            {
              reference_code: nonce + '-decimal',
              weight_kg: 0.125,
              rate_per_kg_vnd: 31,
              domestic_shipping_cny: 0.01,
              reason: 'Phí cân thực tế',
            },
            201,
          )
        ).quote;
        assert.equal(surcharge.amount_vnd, 39);
        await Promise.all([
          admin.post(`${control}/payments/${payment.id}/confirm`, {
            amount_vnd: extra.total_vnd,
            confirmed: true,
          }),
          buyer.post(`${path}/charges/${surcharge.id}`, { action: 'accept' }),
        ]);
        const reopened = await buyer.get(path);
        assert.equal(reopened.payment_status, 'partial');
        assert.equal(reopened.paid_amount_vnd, extra.total_vnd);
        assert.equal(reopened.remaining_amount_vnd, 39);
        const additional = (
          await admin.post(
            control + '/charges',
            { reference_code: nonce + '-one-more', other_fee_vnd: 1, reason: 'Phụ phí đã giải thích' },
            201,
          )
        ).quote;
        await buyer.post(`${path}/charges/${additional.id}`, { action: 'accept' });
        const residual = (
          await buyer.post(
            path + '/payments',
            { method: 'manual', amount_vnd: 40, reference_code: nonce + '-residual' },
            201,
          )
        ).payment;
        await admin.post(`${control}/payments/${residual.id}/confirm`, { amount_vnd: 40, confirmed: true });
        const audit = await admin.get(control + '/reconciliation');
        assert.equal(audit.consistent, true, JSON.stringify(audit));
        assert.equal(audit.totals.additional_fee_vnd, 40);
        assert.equal((await buyer.get(path)).payment_status, 'paid');
      });

      if (db)
        await t.test(
          'readiness rejects an outdated schema revision and recovers after migration',
          async () => {
            await db.query('DELETE FROM app_schema_versions WHERE version=$1', [20261215]);
            try {
              const response = await fetch(base + '/health');
              assert.equal(response.status, 503);
              assert.equal((await response.json()).schema, 'outdated');
            } finally {
              await db.query(
                'INSERT INTO app_schema_versions (version) VALUES ($1) ON CONFLICT DO NOTHING',
                [20261215],
              );
            }
            const response = await fetch(base + '/health');
            assert.equal(response.status, 200);
            assert.equal((await response.json()).schema_version, 20261215);
          },
        );

      if (db) await t.test('operator can set an existing Admin password through stdin without exposing it',async () => {
        const password='Admin bootstrap password 123!';
        const child=spawn(process.execPath,[fileURLToPath(new URL('../scripts/set-password.js',import.meta.url)),'admin@example.test'],{
          env:{...process.env,NODE_ENV:'test',DATABASE_URL:databaseUrl},stdio:['pipe','pipe','pipe'],
        });
        let output='';
        child.stdout.on('data',(chunk) => { output+=chunk.toString(); });
        child.stderr.on('data',(chunk) => { output+=chunk.toString(); });
        const exited=once(child,'exit');
        child.stdin.end(password+'\n');
        const [code]=await exited;
        assert.equal(code,0,output);
        assert.ok(!output.includes(password));
        const operator=browser(base);
        const result=await operator.post('/api/auth/login',{email:'admin@example.test',password});
        assert.equal(result.user.role,'admin');
        assert.equal((await operator.get('/api/session')).role,'admin');
        await operator.get('/api/admin/payment-config');
      });

      await t.test('credential endpoint throttles repeated failures', async () => {
        const attacker = browser(base);
        let limited = false;
        for (let i = 0; i < 32; i++) {
          const result = await attacker.request('/api/auth/login', {
            method: 'POST',
            data: { email, password: 'Wrong password 123!' },
            status: [401, 429],
          });
          if (result.status === 429) {
            limited = true;
            break;
          }
        }
        assert.equal(limited, true);
      });
    },
  );
}
