import { createHmac, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline';

// Local operator console, never exposed through HTTP.
const secret = randomBytes(32).toString('hex');
Object.assign(process.env, {
  NODE_ENV:'development', DATABASE_URL:'', ACCOUNT_LINK_SECRET:secret,
  PAYMENT_CONFIRMATION_SECRET:'', SESSION_COOKIE_SECRET:randomBytes(32).toString('hex'),
  AI_API_URL:'', AI_API_KEY:'', AI_MODEL:'', AI_ALLOWED_ORIGINS:'',
  SESSION_COOKIE_SECURE:'false', SHOP_PUBLIC_ORIGIN:'', CRAWLER_URL:'http://127.0.0.1:18001',
});
await import('./app.js');
const cli = createInterface({input:process.stdin,output:process.stdout});
console.log('MooZ TEST · Trong Tài khoản, sao chép mã phiên. Nhập admin hoặc customer, dấu cách và mã phiên.');
cli.on('line', line => {
  const [role,challenge] = line.trim().split(/\s+/);
  if (!['admin','customer'].includes(role) || !/^[a-f0-9]{64}$/.test(challenge)) {
    console.log('Cú pháp: admin <mã phiên> hoặc customer <mã phiên>');
    return;
  }
  const id = '00000000-0000-4000-8000-00000000000' + (role === 'admin' ? '2' : '1');
  const exp = Math.floor(Date.now()/1000) + 120;
  const mac = createHmac('sha256',secret).update(`account-link:${id}.${exp}.${challenge}`).digest('hex');
  console.log('ID',id,'\nToken TEST 120 giây',exp+'.'+mac);
});
