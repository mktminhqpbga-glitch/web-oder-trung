import { OperationError } from "./errors.js";

const orderSnapshot = (order) =>
  Object.fromEntries(
    [
      "id",
      "order_code",
      "status",
      "fulfillment_status",
      "payment_status",
      "total_vnd",
      "paid_amount_vnd",
      "refunded_amount_vnd",
      "additional_fee_vnd",
      "transfer_status",
    ].map((key) => [key, order[key]]),
  );
const requireRecord = (row, label) => {
  if (!row)
    throw new OperationError(
      "NOT_FOUND",
      label + " không thuộc đơn hoặc không tồn tại.",
    );
  return row;
};
const check = (condition, code, message) => {
  if (!condition) throw new OperationError(code, message);
};

export async function financialPreflight(def, args, api, signal) {
  if (def.financial === "payment-config") {
    const current = await api.request("GET", "/api/admin/payment-config", {
      signal,
    });
    return {
      state: { current },
      preview: {
        operation: def.name,
        current,
        changes: args.changes,
        note: "Đổi cấu hình tài khoản nhận tiền/phương thức/mã đơn; không làm đổi snapshot đơn đã có.",
      },
    };
  }
  const detail = await api.request(
    "GET",
    "/api/admin/orders/" + args.order_id,
    { signal },
  );
  const order = detail.order;
  if (!order)
    throw new OperationError(
      "INVALID_API_RESPONSE",
      "API thiếu dữ liệu đơn để đối chiếu trước thao tác tiền.",
    );
  const state = { order: orderSnapshot(order) },
    preview = {
      operation: def.name,
      order_id: order.id,
      order_code: order.order_code,
      total_vnd: order.total_vnd,
      paid_amount_vnd: order.paid_amount_vnd,
      refunded_amount_vnd: order.refunded_amount_vnd,
    };
  if (def.financial === "transfer") {
    const intent = requireRecord(
      detail.intents?.find((row) => row.id === args.intent_id),
      "Lượt chuyển khoản",
    );
    state.intent = intent;
    Object.assign(preview, {
      action: args.action,
      intent_id: intent.id,
      intent_status: intent.status,
      amount_vnd: args.amount_vnd ?? intent.amount_vnd,
      reference_code: args.reference_code,
      verified_received: args.verified_received,
    });
    if (args.action === "confirm") {
      check(
        Number(intent.amount_vnd) === args.amount_vnd,
        "TRANSFER_AMOUNT_MISMATCH",
        "Số tiền không khớp lượt chuyển khoản.",
      );
      check(
        ["pending_verification", "confirmed"].includes(intent.status),
        "TRANSFER_NOT_READY",
        "Chỉ xác nhận lượt đang chờ đối soát hoặc replay đúng giao dịch đã xác nhận.",
      );
      if (intent.status === "confirmed") {
        const payment = detail.payments?.find(
          (row) => row.id === intent.payment_id,
        );
        check(
          payment?.reference_code === args.reference_code,
          "REFERENCE_MISMATCH",
          "Lượt đã xác nhận với mã tham chiếu khác.",
        );
      }
      preview.note =
        "Phải đối chiếu ngân hàng thực tế; khách bấm Đã chuyển khoản chỉ là pending_verification.";
    } else
      check(
        ["awaiting_transfer", "pending_verification", "cancelled"].includes(
          intent.status,
        ),
        "TRANSFER_NOT_READY",
        "Không thể hủy lượt chuyển ở trạng thái hiện tại.",
      );
  } else if (def.financial === "payment") {
    const payment = requireRecord(
      detail.payments?.find((row) => row.id === args.payment_id),
      "Giao dịch",
    );
    check(
      Number(payment.amount_vnd) === args.amount_vnd,
      "PAYMENT_AMOUNT_MISMATCH",
      "Số tiền không khớp payment gốc.",
    );
    check(
      payment.status === "completed" ||
        (payment.status === "pending" && payment.method !== "wallet"),
      "PAYMENT_NOT_READY",
      "Không xác nhận thủ công payment này.",
    );
    state.payment = payment;
    Object.assign(preview, {
      payment_id: payment.id,
      method: payment.method,
      amount_vnd: args.amount_vnd,
      verified_received: true,
    });
  } else if (["return", "refund"].includes(def.financial)) {
    const listing = await api.request("GET", "/api/admin/returns", { signal });
    const request = requireRecord(
      listing.returns?.find(
        (row) => row.id === args.return_id && row.order_id === args.order_id,
      ),
      "Yêu cầu trả hàng",
    );
    state.return_request = request;
    Object.assign(preview, {
      return_id: request.id,
      quantity: request.quantity,
      current_status: request.status,
    });
    if (def.financial === "return")
      Object.assign(preview, {
        new_status: args.status,
        admin_note: args.admin_note,
      });
    else {
      const options = await api.request(
        "GET",
        `/api/admin/orders/${args.order_id}/returns/${args.return_id}/refund-options`,
        { signal },
      );
      const payment = requireRecord(
        detail.payments?.find((row) => row.id === args.payment_id),
        "Giao dịch gốc",
      );
      check(
        payment.status === "completed",
        "PAYMENT_NOT_READY",
        "Chỉ hoàn từ payment completed.",
      );
      if (payment.method !== "wallet")
        check(
          args.external_refund_completed === true,
          "EXTERNAL_CONFIRMATION_REQUIRED",
          "Bank/manual cần xác nhận đã hoàn ngoài hệ thống thật; MCP không chuyển tiền qua ngân hàng.",
        );
      if (options.blocked_code !== "RETURN_ALREADY_REFUNDED") {
        check(
          !options.blocked_code,
          "REFUND_BLOCKED",
          options.blocked_reason || "Yêu cầu chưa đủ điều kiện hoàn.",
        );
        const option = options.options?.find(
          (row) => row.payment_id === args.payment_id,
        );
        check(
          option && args.amount_vnd <= option.refundable_amount_vnd,
          "REFUND_LIMIT_EXCEEDED",
          "Khoản hoàn vượt hạn mức giao dịch gốc/dòng hàng/đơn.",
        );
      }
      state.options = options;
      state.payment = payment;
      Object.assign(preview, {
        payment_id: payment.id,
        method: payment.method,
        amount_vnd: args.amount_vnd,
        reference_code: args.reference_code,
        external_refund_completed: args.external_refund_completed,
        note:
          payment.method === "wallet"
            ? "Ví được cộng vào đúng người đã thanh toán; không chọn user_id khác."
            : "Chỉ ghi nhận khoản hoàn sau khi đã thực hiện qua kênh ngoài.",
        replay_only: options.blocked_code === "RETURN_ALREADY_REFUNDED",
      });
    }
  } else if (def.financial === "charge") {
    const activity = await api.request(
      "GET",
      `/api/admin/orders/${args.order_id}/activity`,
      { signal },
    );
    state.quotes = activity.quotes;
    if (args.quote_id) {
      const quote = requireRecord(
        activity.quotes?.find((row) => row.id === args.quote_id),
        "Báo phí",
      );
      Object.assign(preview, {
        quote_id: quote.id,
        current_status: quote.status,
        action: "cancel",
      });
    } else
      Object.assign(preview, {
        weight_kg: args.weight_kg,
        domestic_shipping_cny: args.domestic_shipping_cny,
        rate_per_kg_vnd: args.rate_per_kg_vnd,
        other_fee_vnd: args.other_fee_vnd,
        reference_code: args.reference_code,
        reason: args.reason,
        note: "Backend tính phí bằng tỷ giá đã chốt; khách phải chấp nhận báo phí trước khi cộng vào đơn.",
      });
  }
  return { state, preview };
}
