import { withCommerce } from './commerceStore.js';
import sharp from 'sharp';
import { HttpError } from './httpError.js';
import { optionalText, orderResponse, requireOrder, requireUuid } from './orderService.js';
import { requireAdmin } from './paymentConfigService.js';
import { expireAwaitingTransfer } from './paymentLedger.js';
import { warrantyDurationMs, warrantySnapshot } from './warranty.js';

const nextStatus = {
  pending: ['ordered', 'cancelled'],
  ordered: ['warehouse', 'shipping', 'cancelled'],
  warehouse: ['shipping'],
  shipping: ['delivered'],
  delivered: ['completed'],
  completed: [],
  cancelled: [],
};

export function requireDelivery(order) {
  if (!['delivered', 'completed'].includes(order.status)) {
    throw new HttpError(409, 'Chức năng này chỉ áp dụng sau khi giao hàng.');
  }
}

async function refreshWarranty(db, order) {
  const now = await db.now();
  if (order.warranty_status === 'active' && warrantySnapshot(order, now).warranty_status === 'expired') {
    return db.expireWarranty(order.id);
  }
  return order;
}

async function activate(db, order) {
  requireDelivery(order);
  if (order.warranty_started_at) return refreshWarranty(db, order);
  const now = await db.now();
  return db.startWarranty(order.id, now, new Date(now.getTime() + warrantyDurationMs));
}

export function orderDetail(session, orderId) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    let order = await requireOrder(db, session, id);
    await expireAwaitingTransfer(db, order);
    order = await refreshWarranty(db, await requireOrder(db, session, id));
    return orderResponse({ ...order, items: await db.getOrderItems(id) });
  });
}

export function updateFulfillment(session, orderId, status) {
  const id = requireUuid(orderId, 'order_id');
  if (!Object.hasOwn(nextStatus, status)) throw new HttpError(400, 'Trạng thái giao hàng không hợp lệ.');
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    const order = await requireOrder(db, session, id, true);
    if (order.status === status) return orderResponse(order);
    if (!nextStatus[order.status].includes(status)) {
      throw new HttpError(409, 'Không thể chuyển trạng thái giao hàng theo thứ tự này.');
    }
    if (status === 'cancelled' && (Number(order.paid_amount_vnd) > 0 || await expireAwaitingTransfer(db, order))) {
      throw new HttpError(409, 'Cần xử lý giao dịch trước khi hủy đơn.');
    }
    return orderResponse(await db.setFulfillment(id, status, status === 'delivered' ? await db.now() : null));
  });
}

export function readWarranty(session, orderId, activateNow = false) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    const order = await requireOrder(db, session, id);
    const updated = await (activateNow ? activate(db, order) : refreshWarranty(db, order));
    return warrantySnapshot(updated, await db.now());
  });
}

function publicReport({ cookie_session_id: _cookie, ...report }) {
  return report;
}

function inspectionFields(input, lines) {
  if (!Array.isArray(input) || !input.length || input.length > 200) {
    throw new HttpError(400, 'checklist_items phải có từ 1 đến 200 phần kiểm tra.');
  }
  const byId = new Map(lines.map((line) => [line.id, line]));
  const counts = new Map();
  return input.map((item) => {
    const id = requireUuid(item?.order_item_id, 'order_item_id');
    const line = byId.get(id);
    if (!line) throw new HttpError(400, 'Dòng hàng kiểm tra không thuộc đơn này.');
    const quantity = item.quantity ?? line.quantity;
    const sum = (counts.get(id) ?? 0) + quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || sum > line.quantity) {
      throw new HttpError(400, 'Số lượng kiểm tra không hợp lệ hoặc vượt số lượng của dòng hàng.');
    }
    if (!['passed', 'issue'].includes(item.status)) {
      throw new HttpError(400, 'Trạng thái phần kiểm tra phải là passed hoặc issue.');
    }
    const issue = optionalText(item.issue_type, 'issue_type', 100);
    if (item.status === 'issue' && !issue) throw new HttpError(400, 'Cần loại lỗi cho phần có vấn đề.');
    counts.set(id, sum);
    return {
      order_item_id: id, product_id: line.product_id, sku_name: line.sku_name, quantity,
      status: item.status, issue_type: item.status === 'issue' ? issue : null,
      note: optionalText(item.note, 'note', 1000),
    };
  });
}

export function readInspection(session, { orderId, qrToken }) {
  const id = requireUuid(qrToken ?? orderId, qrToken ? 'qr_token' : 'order_id');
  return withCommerce(async (db) => {
    const order = qrToken ? await db.findOrderByQr(id, session) : await requireOrder(db, session, id);
    if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
    const checkout = orderResponse(await refreshWarranty(db, order));
    const lines = await db.getOrderItems(order.id);
    return {
      order_id: order.id, order_code: order.order_code, fulfillment_status: checkout.fulfillment_status,
      inspection_qr: checkout.inspection_qr,
      checklist: lines.map(({ id, product_id, sku_name, quantity }) => ({ order_item_id: id, product_id, sku_name, quantity })),
      reports: (await db.listInspections(order.id)).map(publicReport),
      warranty: warrantySnapshot(order, await db.now()),
    };
  });
}

export function submitInspection(session, orderId, input) {
  const id = requireUuid(orderId, 'order_id');
  if (input?.activate_warranty != null && typeof input.activate_warranty !== 'boolean') {
    throw new HttpError(400, 'activate_warranty phải là boolean.');
  }
  return withCommerce(async (db) => {
    const order = await requireOrder(db, session, id);
    requireDelivery(order);
    const checklist = inspectionFields(input?.checklist_items ?? input?.checklist_items_json, await db.getOrderItems(id));
    for (const [index, item] of checklist.entries()) {
      if (item.status !== 'issue') continue;
      const photo = (input.checklist_items ?? input.checklist_items_json)[index].photo;
      if (typeof photo !== 'string' || photo.length > 1400000 || !/^data:image\/(jpeg|png|webp);base64,/.test(photo)) {
        throw new HttpError(400, 'Cần ảnh JPEG, PNG hoặc WebP tối đa 1 MB cho từng lỗi.');
      }
      try {
        const bytes = Buffer.from(photo.split(',')[1], 'base64');
        const image = sharp(bytes, { limitInputPixels: 24000000 });
        if (!['jpeg','webp','png'].includes((await image.metadata()).format)) throw new Error();
        const clean = await image.rotate().resize(1000,1000,{fit:'inside',withoutEnlargement:true}).jpeg().toBuffer();
        item.photo = 'data:image/jpeg;base64,' + clean.toString('base64');
      } catch {
        throw new HttpError(400, 'Không đọc được ảnh kiểm hàng.');
      }
    }
    const report = await db.addInspection({
      order_id: id, cookie_session_id: session.cookieSessionId, user_id: session.userId,
      checklist_items_json: checklist, has_issue: checklist.some((item) => item.status === 'issue'),
    });
    const updated = await (input.activate_warranty === false ? refreshWarranty(db, order) : activate(db, order));
    return { report: publicReport(report), warranty: warrantySnapshot(updated, await db.now()) };
  });
}

export function adminInspections(session, reportId, note) {
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    if (reportId === undefined) return { reports: (await db.listInspections(null)).map(publicReport) };
    const id = requireUuid(reportId, 'report_id');
    const report = await db.reviewInspection(id, optionalText(note, 'admin_note', 1000));
    if (!report) throw new HttpError(404, 'Không tìm thấy báo cáo kiểm hàng.');
    return { report: publicReport(report) };
  });
}
