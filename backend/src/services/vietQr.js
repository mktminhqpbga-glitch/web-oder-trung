function field(tag, data) {
  return tag + String(data.length).padStart(2, '0') + data;
}

function checksum(payload) {
  let crc = 0xffff;
  for (const character of payload) {
    crc ^= character.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = ((crc << 1) ^ ((crc & 0x8000) ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQr({ bankBin, accountNumber, amount, content }) {
  const receiver = field('00', bankBin) + field('01', accountNumber);
  const napas = field('00', 'A000000727') + field('01', receiver) + field('02', 'QRIBFTTA');
  const payload = field('00', '01') + field('01', '12') + field('38', napas) +
    field('53', '704') + field('54', String(amount)) + field('58', 'VN') +
    field('62', field('08', content)) + '6304';
  return payload + checksum(payload);
}
