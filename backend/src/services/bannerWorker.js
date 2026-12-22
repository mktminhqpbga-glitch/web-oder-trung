import { claimBannerTopic, finishBannerTopic } from './bannerService.js';
import { generateBannerImages } from './bannerGenerationService.js';

let timer=null,running=null,abort=null;
function tick() {
  if (!timer||running) return;
  running=(async()=>{
    const job=await claimBannerTopic(); if (!job) return;
    try { await finishBannerTopic(job,await generateBannerImages(job,abort.signal)); }
    catch {
      await finishBannerTopic(job,null,new Error(abort.signal.aborted?'Tác vụ tạm dừng khi website khởi động lại.':'Không tạo/kiểm tra được bộ ảnh. Kiểm tra gateway, dữ liệu ảnh hoặc thời hạn kết nối.'));
    }
  })().catch(error=>console.error('Banner worker:',error.code??error.name)).finally(()=>{running=null;});
}
export function wakeBannerWorker() { setImmediate(tick); }
export function startBannerWorker() {
  if (timer) return stopBannerWorker;
  abort=new AbortController();
  timer=setInterval(tick,3000); timer.unref(); wakeBannerWorker();
  return stopBannerWorker;
}
async function stopBannerWorker() {
  clearInterval(timer); timer=null; abort?.abort(); await running;
}
