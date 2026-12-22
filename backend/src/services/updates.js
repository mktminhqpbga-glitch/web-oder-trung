import { HttpError } from './httpError.js';

const repo = 'mktminhqpbga-glitch/web-oder-trung';
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const terminal = new Set(['live','deactivated','build_failed','update_failed','pre_deploy_failed','canceled']);

export function updater(env, request = fetch) {
  const branch = env.MOOZ_BRANCH || 'main';
  const current = env.RENDER_GIT_COMMIT || env.MOOZ_COMMIT;
  const service = env.RENDER_SERVICE_ID;
  const enabled = Boolean(env.MOOZ_UPDATES === 'render' && env.MOOZ_RENDER_KEY &&
    /^srv-[a-z0-9]+$/.test(service) && sha(current) && env.DATABASE_URL);
  const deploys = 'https://api.render.com/v1/services/' + service + '/deploys';
  const info = {branch, current:sha(current) ? current : null, enabled, repo};
  let busy = false;
  let nextAttempt = 0;

  async function call(url, key, body) {
    try {
      const response = await request(url, {
        headers:{Accept:'application/json', ...(key && {Authorization:'Bearer ' + key}),
          ...(body && {'Content-Type':'application/json'})},
        method:body ? 'POST' : 'GET', body:body && JSON.stringify(body),
        redirect:'error', signal:AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
      return await response.json();
    } catch {
      throw new HttpError(502, body ? 'Chưa xác nhận được yêu cầu. Kiểm tra lịch sử Render trước khi thử lại.' :
        'Không đọc được ' + new URL(url).hostname + '. Kiểm tra quyền, nhánh và giới hạn API.');
    }
  }

  async function check() {
    const commit = await call('https://api.github.com/repos/' + repo + '/commits/' + encodeURIComponent(branch),env.MOOZ_GITHUB_READ_TOKEN);
    if (!sha(commit?.sha)) throw new HttpError(502,'GitHub chưa trả mã phiên bản hợp lệ.');
    const result = {...info, latest:commit.sha, message:String(commit.commit?.message ?? '').slice(0,300),
      download:'https://github.com/' + repo + '/archive/' + commit.sha + '.zip', history:[]};
    if (!enabled) return result;
    const rows = await call(deploys + '?limit=20',env.MOOZ_RENDER_KEY);
    if (!Array.isArray(rows)) throw new HttpError(502,'Không đọc được lịch sử Render.');
    result.history = rows.map(({deploy:d}) => ({commit:d?.commit?.id,status:d?.status,created:d?.createdAt}));
    const live = result.history.find(d => d.status === 'live');
    result.ready = live?.commit === current && result.history.every(d => terminal.has(d.status));
    result.previous = result.history.find(d => d.status === 'deactivated' && sha(d.commit) && d.commit !== current)?.commit;
    return result;
  }

  async function apply({action,target,from} = {}) {
    if (!enabled) throw new HttpError(409,'Chưa bật cập nhật trên hosting.');
    if (!sha(target) || !['install','rollback'].includes(action) || from !== current || target === current)
      throw new HttpError(400,'Phiên bản hoặc thao tác không hợp lệ.');
    if (busy || Date.now() < nextAttempt) throw new HttpError(409,'Đang xử lý. Vui lòng kiểm tra lại sau một phút.');
    busy = true;
    try {
      const state = await check();
      if (!state.ready || target !== (action === 'install' ? state.latest : state.previous))
        throw new HttpError(409,'Phiên bản đã thay đổi hoặc hosting đang bận. Hãy kiểm tra lại.');
      nextAttempt = Date.now() + 60000;
      const receipt = await call(deploys,env.MOOZ_RENDER_KEY,{commitId:target,clearCache:'do_not_clear'});
      if (!receipt?.id || receipt.commit?.id !== target)
        throw new HttpError(502,'Cần kiểm tra mã bản triển khai trong Render.');
      return {id:receipt.id,target};
    } finally {
      busy = false;
    }
  }
  return {info,check,apply};
}
