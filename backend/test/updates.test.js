import {test} from 'node:test';
import assert from 'node:assert/strict';
import {updater} from '../src/services/updates.js';
import {adminId,browser,linkProof,startApp} from './helpers/api.js';

const current = 'a'.repeat(40), latest = 'b'.repeat(40), previous = 'c'.repeat(40);
const env = {MOOZ_UPDATES:'render',RENDER_SERVICE_ID:'srv-test',RENDER_GIT_COMMIT:current,
  MOOZ_RENDER_KEY:'fixture',DATABASE_URL:'fixture'};
const install = {action:'install',target:latest,from:current};
function fake(status='live') {
  const posts = [];
  const client = updater(env,async (url,options) => {
    assert.equal(options.redirect,'error');
    if (url.startsWith('https://api.github.com/')) {
      assert.equal(options.headers.Authorization,undefined);
      return Response.json({sha:latest});
    }
    assert.ok(url.startsWith('https://api.render.com/v1/services/srv-test/deploys'));
    if (options.method === 'GET') return Response.json([{deploy:{status,commit:{id:current}}},
      {deploy:{status:'deactivated',commit:{id:previous}}}]);
    posts.push(JSON.parse(options.body).commitId);
    return Response.json({id:'test',commit:{id:posts.at(-1)}});
  });
  return {client,posts};
}
test('updates: guest denied, admin download-only by default, cross-site post denied',async t=>{
  const {base}=await startApp(t,'');
  const user=browser(base);
  const path='/api/admin/updates';
  await user.get(path,403);
  await user.get(path+'/check',403);
  await user.post(path,install,403);
  await user.post('/api/session/link',linkProof((await user.get('/api/session')).link_challenge,undefined,adminId));
  assert.equal((await user.get(path)).enabled,false);
  await user.post(path,install,403);
  await assert.rejects(updater({}).apply(install),{status:409});
});
test('updates: pinned ZIP, reject changed head, duplicate requests and busy service',async()=>{
  const {client,posts}=fake();
  assert.ok((await client.check()).download.endsWith('/'+latest+'.zip'));
  await assert.rejects(client.apply({...install,target:previous}),{status:409});
  await assert.rejects(fake('build_in_progress').client.apply(install),{status:409});
  const first=client.apply(install);
  await assert.rejects(client.apply(install),{status:409});
  await first;
  await assert.rejects(client.apply(install),{status:409});
  assert.deepEqual(posts,[latest]);
});
test('updates: rollback only to previous deactivated deployment, redact provider errors',async()=>{
  const {client,posts}=fake();
  await assert.rejects(client.apply({...install,action:'rollback'}),{status:409});
  await client.apply({...install,action:'rollback',target:previous});
  assert.deepEqual(posts,[previous]);
  await assert.rejects(updater(env,async()=>{throw Error('fixture')}).check(),e=>e.status===502 && !e.message.includes('fixture'));
});
