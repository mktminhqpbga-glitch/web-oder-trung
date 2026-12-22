import { createHash, randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP } from 'node:net';
import { mkdir, readFile, realpath, rename, writeFile, rm } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { config } from '../config/env.js';
import { HttpError } from './httpError.js';

export const bannerSlots = {
  hero: { width:1536, height:1024, ratio:'3:2' },
  promo_strip: { width:1536, height:384, ratio:'4:1' },
};
export const bannerMediaDir = resolve(config.bannerMediaDir || join(tmpdir(),'mooz-banner-media'));
const root = fileURLToPath(new URL('../../..',import.meta.url));
const maxBytes = 8 * 1024 * 1024;
const localImage = /^\/media\/banners\/([a-f0-9]{64}\.webp)$/;

export function publicImageAddress(address) {
  const normalized=address.toLowerCase();
  if (normalized.startsWith('::ffff:')) return publicImageAddress(normalized.slice(7));
  if (isIP(address)===4) {
    const [a,b,c]=address.split('.').map(Number);
    return !(a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||
      (a===192&&(b===168||(b===0&&(c===0||c===2))))||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
  }
  return isIP(address)===6 && /^[23][0-9a-f]{3}:/.test(normalized) && !/^(?:2001:db8:|2001:0:|2002:)/.test(normalized);
}

export function remoteBannerURL(value) {
  let url;
  try { url=new URL(value); } catch { throw new HttpError(400,'URL ảnh không hợp lệ.'); }
  const host=url.hostname.toLowerCase();
  if (url.protocol!=='https:'||url.username||url.password||(url.port&&url.port!=='443')||url.hash||value.length>2048||
      isIP(host.replace(/^\[|\]$/g,''))||!config.bannerImageHosts.some(domain=>host===domain||host.endsWith('.'+domain))) {
    throw new HttpError(400,'Ảnh ngoài cần HTTPS và thuộc CDN đã được cấu hình cho banner.');
  }
  return url;
}

export async function downloadBannerImage(value, signal) {
  const url=remoteBannerURL(value);
  let timer;
  let addresses;
  try {
    addresses=await Promise.race([lookup(url.hostname,{all:true}),new Promise((_resolve,reject)=>{
      timer=setTimeout(()=>reject(new HttpError(400,'Không phân giải được tên miền ảnh trong thời hạn.')),5000);
    })]);
  } finally { clearTimeout(timer); }
  if (!addresses.length||addresses.some(row=>!publicImageAddress(row.address))) throw new HttpError(400,'Không truy cập ảnh trên địa chỉ nội bộ/không công khai.');
  const address=addresses[0];
  return new Promise((resolve,reject)=>{
    const req=request(url,{
      signal:AbortSignal.any([AbortSignal.timeout(10000),...(signal?[signal]:[])]),
      headers:{Accept:'image/png,image/jpeg,image/webp,image/avif'},
      lookup:(_host,options,callback)=>options.all?callback(null,[address]):callback(null,address.address,address.family),
    },res=>{
      if (res.statusCode!==200||!/^image\/(png|jpeg|webp|avif)(?:;|$)/i.test(res.headers['content-type']||'')||Number(res.headers['content-length'])>maxBytes) {
        res.destroy(); reject(new HttpError(400,'URL ảnh bị lỗi, chuyển hướng hoặc không phải ảnh được hỗ trợ.')); return;
      }
      let bytes=0; const chunks=[];
      res.on('data',chunk=>{
        bytes+=chunk.length;
        if (bytes>maxBytes) { req.destroy(new Error('IMAGE_TOO_LARGE')); return; }
        chunks.push(chunk);
      });
      res.on('end',()=>resolve(Buffer.concat(chunks)));
      res.on('error',reject);
    });
    req.on('error',()=>reject(new HttpError(400,'Không tải được ảnh banner trong thời hạn cho phép.')));
    req.end();
  });
}

async function ensureMedia() {
  if (process.env.NODE_ENV==='production'&&!config.bannerMediaDir) throw new HttpError(503,'Cần BANNER_MEDIA_DIR bền vững ngoài repo trước khi lưu ảnh banner.');
  if (config.bannerMediaDir&&!isAbsolute(config.bannerMediaDir)) throw new HttpError(503,'BANNER_MEDIA_DIR phải là đường dẫn tuyệt đối.');
  await mkdir(bannerMediaDir,{recursive:true,mode:0o700});
  const folder=await realpath(bannerMediaDir), repository=await realpath(root);
  const rel=relative(repository,folder);
  if (!rel||(!rel.startsWith('../')&&rel!=='..'&&!isAbsolute(rel))) throw new HttpError(503,'Kho ảnh banner phải nằm ngoài thư mục mã nguồn.');
  return folder;
}

export async function storeBannerImage(buffer,placement,{allowCrop=false,sourceURL=null}={}) {
  const slot=typeof placement==='string'&&Object.hasOwn(bannerSlots,placement)?bannerSlots[placement]:null;
  if (!slot||!Buffer.isBuffer(buffer)||!buffer.length||buffer.length>maxBytes) throw new HttpError(400,'Ảnh banner trống hoặc quá 8 MB.');
  let image,metadata;
  try {
    image=sharp(buffer,{limitInputPixels:16777216,failOn:'warning'});
    metadata=await image.metadata();
  } catch { throw new HttpError(400,'Ảnh bị hỏng hoặc vượt giới hạn giải mã.'); }
  if (!['png','jpeg','webp','avif'].includes(metadata.format)||metadata.pages>1) throw new HttpError(400,'Chỉ nhận ảnh tĩnh PNG, JPEG, WebP hoặc AVIF.');
  const swapped=[5,6,7,8].includes(metadata.orientation);
  const width=swapped?metadata.height:metadata.width, height=swapped?metadata.width:metadata.height;
  if (width<600||height<200) throw new HttpError(400,'Ảnh banner quá nhỏ: tối thiểu 600px chiều rộng và 200px chiều cao.');
  const cropped=Math.abs(width/height-slot.width/slot.height)/(slot.width/slot.height)>0.04;
  if (cropped&&!allowCrop) throw new HttpError(400,'Tỷ lệ ảnh không đúng khung '+slot.ratio+'. Hãy chọn ảnh đúng tỷ lệ.');
  let output;
  try { output=await image.rotate().resize(slot.width,slot.height,{fit:'cover',position:'centre'}).webp({quality:85}).timeout({seconds:10}).toBuffer(); }
  catch { throw new HttpError(400,'Không giải mã được toàn bộ ảnh banner.'); }
  const hash=createHash('sha256').update(output).digest('hex'), filename=hash+'.webp';
  const folder=await ensureMedia(), temp=join(folder,randomUUID()+'.tmp');
  try { await writeFile(temp,output,{mode:0o600}); await rename(temp,join(folder,filename)); }
  finally { await rm(temp,{force:true}); }
  return {image_url:'/media/banners/'+filename,image_width:slot.width,image_height:slot.height,
    source_image_url:sourceURL,image_text_status:'needs_review',crop_applied:cropped};
}

export async function importBannerImage(value,placement) {
  const match=typeof value==='string'&&value.match(localImage);
  if (match) {
    await verifyStoredBannerImage(value,placement);
    const slot=bannerSlots[placement];
    return {image_url:value,image_width:slot.width,image_height:slot.height,source_image_url:null,image_text_status:'needs_review'};
  }
  if (typeof value!=='string') throw new HttpError(400,'Cần URL ảnh banner.');
  return storeBannerImage(await downloadBannerImage(value),placement,{sourceURL:value});
}

export async function fallbackBannerImage(placement) {
  const slot=bannerSlots[placement];
  const html=await readFile(new URL('../../public/index.html',import.meta.url),'utf8');
  const encoded=html.match(/hero:'data:image\/webp;base64,([^']+)'/)?.[1];
  const image=encoded?Buffer.from(encoded,'base64'):await sharp({create:{width:slot.width,height:slot.height,channels:3,background:'#f3eae0'}}).webp().toBuffer();
  return storeBannerImage(image,placement,{allowCrop:true});
}

export async function readBannerImage(value) {
  const match=typeof value==='string'&&value.match(localImage);
  if (!match) throw new HttpError(400,'Đường dẫn ảnh banner không hợp lệ.');
  return readFile(join(bannerMediaDir,match[1]));
}

export async function verifyStoredBannerImage(value,placement) {
  const match=typeof value==='string'&&value.match(localImage),slot=typeof placement==='string'&&Object.hasOwn(bannerSlots,placement)?bannerSlots[placement]:null;
  if (!match||!slot) throw new HttpError(400,'Ảnh không đúng vị trí banner.');
  let data,metadata;
  try {
    data=await readBannerImage(value);
    if (createHash('sha256').update(data).digest('hex')+'.webp'!==match[1]) throw new Error('checksum');
    const image=sharp(data,{limitInputPixels:16777216,failOn:'warning'});
    metadata=await image.metadata();
    await image.stats();
  } catch { throw new HttpError(400,'Ảnh banner đã mất hoặc bị lỗi. Cần chọn/sinh lại ảnh.'); }
  if (metadata.format!=='webp'||metadata.width!==slot.width||metadata.height!==slot.height) throw new HttpError(400,'Ảnh không đúng tỷ lệ khung banner.');
  return {image_url:value,image_width:slot.width,image_height:slot.height};
}

export function bannerImageFilename(value) { return typeof value==='string'&&/^[a-f0-9]{64}\.webp$/.test(value)?value:null; }
