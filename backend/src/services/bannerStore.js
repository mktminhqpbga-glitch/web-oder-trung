const bannerColumns = ['topic_id','title','label','description','cta_text','placement','sort_order','status','action_type','action_value',
  'starts_at','ends_at','allow_auto_update','image_url','source_image_url','image_width','image_height','image_text_status',
  'image_fit','image_focus','theme','reviewed_at','version','updated_at'];
const topicColumns = ['request_id','name','style','placement','aspect_ratio','image_count','status','attempt_count','max_attempts',
  'target_banner_id','target_banner_version','auto_apply','images_json','applications_json','fallback_used','last_error',
  'last_error_code','lease_token','lease_expires_at','next_attempt_at','created_by','updated_at'];

export function postgresBanners(client) {
  const one = async (sql, params=[]) => (await client.query(sql, params)).rows[0];
  const many = async (sql, params=[]) => (await client.query(sql, params)).rows;
  const save = (table, columns, row, create) => create
    ? one(`INSERT INTO ${table} SELECT * FROM jsonb_populate_record(NULL::${table},$1::jsonb) RETURNING *`, [JSON.stringify(row)])
    : one(`UPDATE ${table} SET (${columns.join(',')})=(SELECT ${columns.join(',')} FROM jsonb_populate_record(NULL::${table},$1::jsonb))
       WHERE id=$2 ${table==='banners' ? 'AND version=$3' : ''} RETURNING *`,
      table==='banners' ? [JSON.stringify(row),row.id,row.version-1] : [JSON.stringify(row),row.id]);
  return {
    lockBanners: () => client.query("SELECT pg_advisory_xact_lock(hashtextextended('mooz:banners',0))"),
    bannerNow: async () => (await one('SELECT clock_timestamp() AS now')).now,
    listBanners: () => many('SELECT * FROM banners ORDER BY sort_order,id LIMIT 101'),
    getBanner: (id) => one('SELECT * FROM banners WHERE id=$1',[id]),
    saveBanner: (row, create=false) => save('banners',bannerColumns,row,create),
    deleteBanner: (id) => one('DELETE FROM banners WHERE id=$1 RETURNING id',[id]),
    getBannerTopic: (id) => one('SELECT * FROM banner_topics WHERE id=$1',[id]),
    topicByRequest: (id) => one('SELECT * FROM banner_topics WHERE request_id=$1',[id]),
    listBannerTopics: (offset=0) => many('SELECT * FROM banner_topics ORDER BY created_at DESC,id DESC LIMIT 51 OFFSET $1',[offset]),
    saveBannerTopic: (row, create=false) => save('banner_topics',topicColumns,row,create),
    async bannerQueueCounts(now) {
      return one(`SELECT count(*) FILTER (WHERE created_at>=$1::timestamptz-interval '24 hours')::int AS daily,
        count(*) FILTER (WHERE status IN ('queued','processing','retry_queued'))::int AS pending FROM banner_topics`,[now]);
    },
    claimableBannerTopic: (now) => one(`SELECT * FROM banner_topics WHERE
      (status IN ('queued','retry_queued') AND next_attempt_at<=$1) OR
      (status='processing' AND lease_expires_at<=$1)
      ORDER BY created_at,id FOR UPDATE SKIP LOCKED LIMIT 1`,[now]),
  };
}

export function memoryBanners({ banners, bannerTopics }) {
  return {
    lockBanners() {},
    bannerNow: () => new Date(),
    listBanners: () => [...banners.values()].sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id)),
    getBanner: (id) => banners.get(id),
    saveBanner(row,create=false) {
      if (create ? banners.has(row.id) : banners.get(row.id)?.version!==row.version-1) return undefined;
      banners.set(row.id,structuredClone(row)); return row;
    },
    deleteBanner(id) { if (!banners.has(id)) return undefined; banners.delete(id); return {id}; },
    getBannerTopic: (id) => bannerTopics.get(id),
    topicByRequest: (id) => [...bannerTopics.values()].find(row=>row.request_id===id),
    listBannerTopics: (offset=0) => [...bannerTopics.values()].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)||b.id.localeCompare(a.id)).slice(offset,offset+51),
    saveBannerTopic(row) { bannerTopics.set(row.id,structuredClone(row)); return row; },
    bannerQueueCounts: (now) => ({daily:[...bannerTopics.values()].filter(row=>new Date(row.created_at)>=now-86400000).length,
      pending:[...bannerTopics.values()].filter(row=>['queued','processing','retry_queued'].includes(row.status)).length}),
    claimableBannerTopic: (now) => [...bannerTopics.values()].filter(row=>
      (['queued','retry_queued'].includes(row.status)&&new Date(row.next_attempt_at)<=now)||
      (row.status==='processing'&&new Date(row.lease_expires_at)<=now))
      .sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)||a.id.localeCompare(b.id))[0],
  };
}
