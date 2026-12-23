const RailCloud = (() => {
  if(!RailConfig.url&&!RailConfig.key)return null;
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(RailConfig.url)||!RailConfig.key.startsWith('sb_publishable_'))
    throw Error('Invalid public post configuration');
  const api=supabase.createClient(RailConfig.url,RailConfig.key,{
    auth:{detectSessionInUrl:false,storageKey:'midnight-post-'+new URL(RailConfig.url).hostname}
  });
  const bucket=api.storage.from('rail-post');
  const unwrap=({data,error})=>{if(error)throw error;return data};
  const session=async()=>unwrap(await api.auth.getSession()).session?.user.id;
  const notify=flag=>window.dispatchEvent(new CustomEvent('rail-mail',{detail:flag}));
  let revision=0,alarm,morningRevision=0;
  const flagLetter=waiting=>window.dispatchEvent(new CustomEvent('rail-letter',{detail:waiting}));
  async function morning(op,payload={}){
    return unwrap(await api.rpc('rail_morning_mail',{op,payload}));
  }
  let lastBoundary;
  async function checkMorning(){
    const seq=++morningRevision;
    try{
      const state=await morning('status');
      if(seq!==morningRevision)return;
      flagLetter(state.waiting);
      const now=Date.parse(state.server);
      const six=Date.parse(state.arrival)-86400000;
      const boundary=six>now?six:six+18*3600000;
      if(lastBoundary&&now>=lastBoundary)window.dispatchEvent(new Event('rail-morning-change'));
      lastBoundary=boundary;
      clearTimeout(alarm);
      alarm=setTimeout(()=>{
        if(!document.hidden)check();
      },Math.max(1000,boundary-now+500));
    }catch{/* Retry on the next visit, foreground or online event. */}
  }
  async function check(){
    const seq=++revision;
    try{
      if(!await session()){flagLetter(false);return notify(false)}
      checkMorning();
      const rows=unwrap(await api.from('rail_unread').select('event_id').limit(1));
      if(seq===revision)notify(!!rows.length);
    }catch{/* Keep the previous signal during outages. */}
  }
  api.auth.onAuthStateChange(event=>{
    if(event==='SIGNED_OUT'){
      revision++;morningRevision++;lastBoundary=null;clearTimeout(alarm);flagLetter(false);notify(false);
      window.dispatchEvent(new Event('rail-signout'));
    }
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()});
  window.addEventListener('online',check);
  window.addEventListener('load',check);
  async function login(email,password){
    unwrap(await api.auth.signInWithPassword({email,password}));
  }
  async function logout(){const uid=await session();unwrap(await api.auth.signOut({scope:'local'}));await caches.delete(cacheName(uid))}
  async function rows(table){
    const result=[];
    for(let start=0;;start+=200){
      const page=unwrap(await api.from(table).select('*').order('created_at',{ascending:false})
        .order('id').range(start,start+199));
      result.push(...page);
      if(page.length<200)return result;
    }
  }
  async function inbox(uid,names){
    const ticket=unwrap(await api.from('rail_passengers').select('seat').eq('id',uid).maybeSingle());
    if(!ticket)throw Error('no-ticket');
    const me=ticket.seat-1;
    const author=id=>names[id===uid?me:1-me];
    const [cards,notes]=await Promise.all([rows('rail_cards'),rows('rail_notes')]);
    const byCard=new Map();
    for(const n of notes.reverse()){
      if(!byCard.has(n.card_id))byCard.set(n.card_id,[]);
      byCard.get(n.card_id).push({id:n.id,from:author(n.sender),body:n.body,date:new Date(n.created_at).toLocaleDateString('zh-CN')});
    }
    const list=cards.map(c=>({
      id:c.id,from:author(c.sender),to:names[c.sender===uid?1-me:me],date:c.photo_date,
      path:c.sender+'/'+c.id+'.jpg',place:c.place,body:c.body,caption:c.caption,notes:byCard.get(c.id)||[]
    }));
    if(await session()!==uid)throw Error('session');
    const unread=unwrap(await api.from('rail_unread').select('card_id,event_id').order('created_at',{ascending:false}));
    notify(!!unread.length);
    return {me,list,unread};
  }
  async function read(card_id,event_id){
    const {error}=await api.from('rail_reads').insert({card_id,event_id});
    if(error&&error.code!=='23505')throw error;
    await check();
  }
  async function send(uid,item,reply){
    if(await session()!==uid)throw Error('session');
    if(reply){
      unwrap(await api.from('rail_notes').insert({id:item.id,body:item.body,card_id:reply.id}));
    }else{
      const blob=await (await fetch(item.image)).blob();
      const upload=await bucket.upload(uid+'/'+item.id+'.jpg',blob,{contentType:'image/jpeg'});
      if(upload.error&&Number(upload.error.statusCode)!==409)throw upload.error;
      unwrap(await api.from('rail_cards').insert({id:item.id,body:item.body,caption:item.caption,place:item.place,photo_date:item.date}));
    }
  }
  const cacheName=uid=>'rail-personal-'+new URL(RailConfig.url).hostname+'-'+uid;
  const indexKey=new URL('./private-post/inbox',location.href).href;
  async function snapshot(uid,data){
    const cache=await caches.open(cacheName(uid));
    if(data)return cache.put(indexKey,Response.json(data));
    return (await cache.match(indexKey))?.json();
  }
  async function picture(path,uid,offline){
    const cache=await caches.open(cacheName(uid));
    const key=new URL('./private-post/'+path,location.href).href;
    const saved=await cache.match(key);
    if(saved)return saved.blob();
    if(offline)throw Error("offline");
    const blob=unwrap(await bucket.download(path));
    if(blob.type!=='image/jpeg')throw Error('format');
    await cache.put(key,new Response(blob)).catch(()=>{});
    return blob;
  }
  async function passStats(){
    const uid=await session();
    if(!uid)return null;
    const countCards=async own=>{
      const query=api.from('rail_cards').select('id',{head:true,count:'exact'});
      const {count,error}=await (own?query.eq('sender',uid):query.neq('sender',uid));
      if(error||count==null)throw error||Error('count unavailable');
      return count;
    };
    const [state,own,peer]=await Promise.all([morning('list'),countCards(true),countCards(false)]);
    if(uid!==await session())throw Error('session changed');
    const received=state.items.filter(item=>item.folder==='inbox').length;
    const counts=[[own,state.items.length-received],[peer,received]];
    return {counts:state.seat===1?counts:counts.reverse(),server:state.server};
  }
  return {passStats,morning,checkMorning,snapshot,session,check,login,logout,inbox,read,send,picture};
})();
