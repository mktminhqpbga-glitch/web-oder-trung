import { config } from '../config/env.js';
import { bannerSlots, downloadBannerImage, fallbackBannerImage, readBannerImage, storeBannerImage } from './bannerMedia.js';

async function boundedJSON(response,maxBytes) {
  if (!response.ok) throw new Error('AI_GATEWAY_ERROR');
  const reader=response.body.getReader(),chunks=[]; let bytes=0;
  try {
    while (true) {
      const {value,done}=await reader.read(); if (done) break;
      bytes+=value.length; if (bytes>maxBytes) throw new Error('AI_RESPONSE_TOO_LARGE');
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  } finally { await reader.cancel().catch(()=>{}); }
}

async function imageTextStatus(image,signal) {
  if (!config.aiApiUrl||!config.aiApiKey) return 'needs_review';
  try {
    const data=(await readBannerImage(image.image_url)).toString('base64');
    const response=await fetch(config.aiApiUrl,{
      method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.aiApiKey},
      body:JSON.stringify({model:config.aiModel,messages:[
        {role:'system',content:'Inspect the image for ANY visible letters, numbers, logos or writing, including Chinese or malformed writing. Return only JSON {"readable":true,"text":"all visible writing, or empty string if there is absolutely none"}. If uncertain use readable:false. Do not translate or invent text.'},
        {role:'user',content:[{type:'image_url',image_url:{url:'data:image/webp;base64,'+data}},{type:'text',text:'Check this banner illustration. Is there any writing?'}]},
      ]}),
    });
    const body=await boundedJSON(response,65536),content=body.choices?.[0]?.message?.content;
    const result=JSON.parse(content);
    if (result.readable!==true||typeof result.text!=='string') return 'needs_review';
    return /[\p{L}\p{N}]/u.test(result.text)?'contains_text':'clear';
  } catch { return 'needs_review'; }
}

export async function generateBannerImages(topic,signal) {
  if (!config.imageApiUrl||!config.imageApiKey) {
    const image=await fallbackBannerImage(topic.placement);
    return {fallback_used:true,images:Array.from({length:topic.image_count},(_,index)=>({
      ...image,index,image_text_status:'needs_review',fallback_reason:'AI_IMAGE_NOT_CONFIGURED',
    }))};
  }
  const slot=bannerSlots[topic.placement];
  const prompt='Create a clean premium ecommerce background/illustration for MooZ. Theme: '+topic.name+
    '. Art direction: '+topic.style+'. Warm neutral and burgundy palette, professional product photography. '+
    'NO TEXT, NO LETTERS, NO NUMBERS, NO LOGOS, NO WATERMARKS. All advertising copy will be separate HTML. '+
    (topic.placement==='promo_strip'?'Keep all subjects within the central horizontal 4:1 strip; leave calm space around them.':'Landscape 3:2 composition, uncluttered products and generous negative space.')+
    ' Final display ratio '+slot.ratio+'.';
  const response=await fetch(config.imageApiUrl,{
    method:'POST',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(60000)]),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.imageApiKey},
    body:JSON.stringify({model:config.imageModel,prompt,n:topic.image_count,size:'1536x1024'}),
  });
  const result=await boundedJSON(response,48*1024*1024);
  if (!Array.isArray(result.data)||result.data.length!==topic.image_count) throw new Error('AI_IMAGE_COUNT_INVALID');
  const images=[];
  for (const [index,item] of result.data.entries()) {
    if (signal.aborted) throw new Error('BANNER_WORKER_STOPPED');
    let bytes;
    if (typeof item.b64_json==='string'&&item.b64_json.length<=12*1024*1024&&/^[A-Za-z0-9+/]+={0,2}$/.test(item.b64_json)) bytes=Buffer.from(item.b64_json,'base64');
    else if (typeof item.url==='string') bytes=await downloadBannerImage(item.url,signal);
    else throw new Error('AI_IMAGE_PAYLOAD_INVALID');
    const image=await storeBannerImage(bytes,topic.placement,{allowCrop:true});
    const status=await imageTextStatus(image,signal);
    images.push({...image,index,image_text_status:status});
  }
  return {images,fallback_used:false};
}
