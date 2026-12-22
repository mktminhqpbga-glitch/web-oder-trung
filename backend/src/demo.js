// Local fixtures only. Normal startup keeps the shop's payment configuration.
process.env.DATABASE_URL = '';
process.env.AI_API_KEY = '';
process.env.SHOP_PUBLIC_ORIGIN = '';
const { withCommerce } = await import('./services/commerceStore.js');
await withCommerce(async db => db.savePaymentConfig({
  ...await db.getPaymentConfig('write'),
  bank_transfer: true,
  bank_bin: '970436',
  bank_name: 'Ngân hàng mẫu',
  account_number: '0000000000',
  account_name: 'TAI KHOAN MAU',
}));
console.log('MooZ demo · QR mẫu, không chuyển tiền.');
await import('./app.js');
