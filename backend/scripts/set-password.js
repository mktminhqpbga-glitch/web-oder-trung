import { pool } from '../src/config/database.js';
import { hashPassword } from '../src/services/accountService.js';
import { withCommerce } from '../src/services/commerceStore.js';

// Password comes from stdin, never from argv or a committed configuration file.
try {
  if (!pool) throw new Error('Cần DATABASE_URL để đặt mật khẩu lâu dài.');
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Cách dùng: node backend/scripts/set-password.js EMAIL < mật_khẩu_từ_stdin');
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    input += chunk.toString('utf8');
    if (Buffer.byteLength(input) > 1024) throw new Error('Mật khẩu vượt giới hạn đầu vào.');
  }
  const password = input.replace(/\r?\n$/, '');
  const hash = await hashPassword(password);
  await withCommerce(async (db) => {
    const user = await db.findAccount(email);
    if (!user) throw new Error('Không tìm thấy tài khoản đã có. Script không tự tạo quyền quản trị.');
    await db.setPassword(user.id, hash);
  });
  console.log('Đã đặt mật khẩu cho tài khoản hiện có.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await pool?.end();
}
