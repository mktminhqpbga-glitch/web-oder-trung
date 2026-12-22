import { randomUUID } from 'node:crypto';
import { config } from '../config/env.js';
import { withCommerce } from './commerceStore.js';
import { requireAdmin } from './paymentConfigService.js';
import { HttpError } from './httpError.js';
import { commitPattern, updateBranch, updateRepository } from './systemUpdateEngine.js';

const requests = new Map();
let listening = false;
export function isManagedProcess() { return process.env.MOOZ_MANAGED === '1' && Boolean(process.send); }

function control(command, data) {
  if (!isManagedProcess()) throw new HttpError(409, 'Cần thiết lập một lần và chạy npm run start:managed để cập nhật từ Admin.');
  if (!listening) {
    process.on('message', (message) => {
      if (message?.type !== 'mooz:update:reply') return;
      const pending = requests.get(message.id);
      if (!pending) return;
      clearTimeout(pending.timer);
      requests.delete(message.id);
      if (message.error) pending.reject(new HttpError(message.status ?? 503, message.error));
      else pending.resolve(message.data);
    });
    listening = true;
  }
  return new Promise((resolve, reject) => {
    const id = randomUUID();
    const timer = setTimeout(() => {
      requests.delete(id);
      reject(new HttpError(503, 'Bộ cập nhật chưa phản hồi. Hãy tải lại trạng thái.'));
    }, 75000);
    requests.set(id, { resolve, reject, timer });
    process.send({ type: 'mooz:update:request', id, command, data }, (error) => {
      if (!error) return;
      clearTimeout(timer);
      requests.delete(id);
      reject(new HttpError(503, 'Mất kết nối với bộ quản lý cập nhật.'));
    });
  });
}

export async function systemUpdate(session, command, body) {
  await withCommerce((db) => requireAdmin(db, session));
  // Do not keep a database transaction open while fetching Git or restarting services.
  if (command === 'status' && !isManagedProcess()) {
    return { enabled: config.updateEnabled, managed: false, configured: false, repository: updateRepository,
      branch: updateBranch, current_commit: process.env.MOOZ_RUNNING_COMMIT ?? null, busy: false,
      last_check: null, job: null, history: [],
      setup_message: 'Thiết lập một lần trên máy chủ: PostgreSQL, thư mục backup ngoài repo và npm run start:managed.' };
  }
  if (command !== 'status' && !config.updateEnabled) throw new HttpError(409, 'Chức năng cập nhật chưa được bật trên máy chủ.');
  if (command === 'apply') {
    if (!body || Array.isArray(body) || typeof body !== 'object' ||
        Object.keys(body).some((key) => !['current_commit', 'target_commit'].includes(key)) ||
        !commitPattern.test(body.current_commit ?? '') || !commitPattern.test(body.target_commit ?? '')) {
      throw new HttpError(400, 'Chỉ nhận current_commit và target_commit từ lần kiểm tra bản mới.');
    }
  } else if (command === 'check' && body && Object.keys(body).length) {
    throw new HttpError(400, 'Repo và nhánh cập nhật được cố định; không nhận URL hoặc câu lệnh từ trình duyệt.');
  }
  return control(command, { ...body, user_id: session.userId });
}
