const PostOffice = (() => {
  const names=['果儿','泉儿'];
  const welcome={
    id:0,from:'列车长',place:'零点小站',caption:'第一张车票，第一封问候',date:'',
    body:'亲爱的果儿、泉儿：\n\n欢迎乘坐午夜铁路。\n从今天起，这趟列车将替你们保管沿途的风景，以及那些想要分享给彼此的瞬间。\n\n无论相隔多远，邮局始终营业。',
    notes:[]
  };
  let database;
  function db(){
    return database ||= new Promise((resolve,reject)=>{
      const req=indexedDB.open('midnight.post.preview',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('cards',{keyPath:'id'});
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>resolve(req.result);
    });
  }
  async function cards(change){
    const tx=(await db()).transaction('cards',change?'readwrite':'readonly');
    const store=tx.objectStore('cards');
    return new Promise((resolve,reject)=>{
      if(change)change(store);
      const all=store.getAll();
      tx.onabort=()=>reject(tx.error);
      tx.oncomplete=()=>resolve([...all.result.reverse(),welcome]);
    });
  }
  async function photo(file){
    const src=await createImageBitmap(file);
    const scale=Math.min(1,1920/Math.max(src.width,src.height));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(src.width*scale));
    c.height=Math.max(1,Math.round(src.height*scale));
    c.getContext('2d').drawImage(src,0,0,c.width,c.height);
    src.close();
    return c.toDataURL('image/jpeg',.87);
  }
  function open({modal,get,shell,dirty,ask,close}){
    shell('午夜邮局','<main id="post"></main>');
    modal.classList.add('postal');
    const stage=get('post');
    const cloud=RailCloud;
    let uid,offline=false,unread=[],url;
    const release=()=>{if(url)URL.revokeObjectURL(url);url=null};
    const signedOut=()=>{if(stage.isConnected)modal.close()};
    modal.addEventListener('close',()=>{release();window.removeEventListener('rail-signout',signedOut)},{once:true});
    if(cloud)window.addEventListener('rail-signout',signedOut);
    let me=0,filter='',list=[],index=0,back=false,note=-1;
    const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
    const put=(id,s)=>{get(id).textContent=s};
    const button=(id,fn)=>{get(id).onclick=fn};
    const guard=fn=>()=>ask('要放弃这次填写的内容吗？','放弃',fn);
    const move=d=>{index=(index+d+list.length)%list.length;back=false;note=-1;show()};
    modal.onclick=e=>{
      const r=modal.getBoundingClientRect();
      if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))close();
    };
    function login(){
      stage.innerHTML='<form class="paper draft"><div class="pmark">双人乘车票 · 午夜邮局</div><p>№ 001　果儿　　 № 002　泉儿</p><label>乘客邮箱<input id="email" autocomplete="username" type="email" required></label><label>乘车密码<input id="pass" autocomplete="current-password" type="password" required></label><div id="error" role="alert"></div><button class="mail" id="board">检票登车</button></form>';
      stage.querySelector('form').onsubmit=async e=>{
        e.preventDefault();get('board').disabled=true;
        try{
          await cloud.login(get('email').value.trim(),get('pass').value);
          if(stage.isConnected)load(-1);
        }catch{
          if(!stage.isConnected)return;
          put('error','检票失败，请检查网络、邮箱和密码。');get('board').disabled=false;
        }
      };
    }
    async function load(id=0,latest=false){
      if(get('post-refresh'))get('post-refresh').hidden=true;
      modal.onkeydown=null;
      release();
      stage.textContent='正在整理明信片…';
      try{
        let data;
        if(!cloud)data=await cards();
        else{
          uid=await cloud.session();
          if(!stage.isConnected)return;
          if(!uid)return login();
          let result;
          try{
            result=await cloud.inbox(uid,names);
            offline=false;
            cloud.snapshot(uid,result).catch(()=>{});
          }catch(err){
            if(err.message==='no-ticket'||err.code==='42501')throw err;
            result=await cloud.snapshot(uid);
            if(!result)throw err;
            offline=true;
          }
          me=result.me;unread=result.unread;
          data=[...result.list,welcome];
          if(id===-1&&unread.length)id=unread[0].card_id;
        }
        if(!stage.isConnected)return;
        list=data.filter(c=>!filter||c.from===filter);
        index=Math.max(0,list.findIndex(c=>c.id===id));
        back=latest;note=latest?list[index].notes.length-1:-1;
        show();
      }catch(err){
        if(!stage.isConnected)return;
        if(!cloud){stage.textContent='无法打开本机邮局，请检查浏览器的存储权限。';return}
        stage.innerHTML='<p id="problem"></p><button id="retry">重试</button><button id="leave">退出登录</button>';
        put('problem',err.message==='no-ticket'?'此账号尚未绑定车票。':'暂时无法连接邮局，原有明信片仍保存在云端。');
        button('retry',()=>load(-1));button('leave',logout);
      }
    }
    async function logout(){
      try{await cloud.logout()}catch{if(stage.isConnected)stage.textContent='退出失败，请联网重试。'}
    }
    function mark(card,event){
      if(!cloud||offline||!event||!unread.some(u=>u.event_id===event))return;
      cloud.read(card.id,event).then(()=>{unread=unread.filter(u=>u.event_id!==event)}).catch(()=>{});
    }
    async function display(card,img){
      try{
        const blob=await cloud.picture(card.path,uid,offline);
        if(!img.isConnected)return;
        url=URL.createObjectURL(blob);img.src=url;
      }catch{if(img.isConnected)img.alt='照片尚未加载，请联网后刷新。'}
    }
    function show(flip=false){
      release();dirty(false);
      const card=list[index];
      const n=card?.notes[note];
      stage.innerHTML=`
        <div class="pbar"><button id="postTicket" title="切换模拟乘客">№ 00${me+1}　${names[me]} ⇄</button>
        <select id="sender" aria-label="按寄件人筛选"><option value="">全部寄件人</option><option>果儿</option><option>泉儿</option></select></div>
        <div class="deck">
        ${!card?'<p>这位乘客还没有寄过明信片。</p>':`
          <article class="paper ${back?'reverse':''}" id="paper">
          ${back?`
            <div class="seal">午夜铁路<br><small id="postdate"></small><br><span id="sign"></span></div>
            <div class="hand" id="message"></div>
            <div class="address">寄给<br><strong id="recipient"></strong><br><span id="origin"></span></div>
            ${n?`<aside class="slip"><small id="author"></small><div class="hand" id="reply"></div></aside>`:''}
          `:`<img id="scene" draggable="false" alt="明信片正面"><div class="caption"><strong id="cap"></strong><small id="place"></small></div>`}
          </article>`}
        </div>
        <div class="pbar controls-post">
          <button id="prev" aria-label="上一张">‹</button><span>${list.length?index+1:0} / ${list.length}</span><button id="next" aria-label="下一张">›</button>
          ${card?`<button id="flip">${back?'看正面':'翻到背面'}</button>`:''}
          <button class="mail" id="write">寄明信片</button>
        </div>
        ${card?.id&&back?`<div class="pbar notesbar"><button id="older">‹</button><span>${note<0?'原文':'便签 '+(note+1)} · 共 ${card.notes.length} 张</span><button id="newer">›</button><button id="add">＋ 贴便签</button></div>`:''}`;
      if(cloud){
        const postTicket=get('postTicket');
        postTicket.title='退出当前账号';postTicket.textContent='№ 00'+(me+1)+'　'+names[me]+' · 退出';
        postTicket.onclick=()=>ask('退出后会清除这台设备上的邮局缓存。','退出',logout);
        let refresh=get('post-refresh');
        if(!refresh){
          refresh=document.createElement('button');
          refresh.id='post-refresh';
          get('memory-close').before(refresh);
        }
        refresh.hidden=false;
        refresh.textContent=offline?'重新连接':'刷新';
        refresh.onclick=()=>{filter='';load(-1)};
        get('write').disabled=offline;
        if(get('add'))get('add').disabled=offline;
        if(card&&back)mark(card,n?.id||card.id);
        if(card&&unread.some(u=>u.card_id===card.id)){
          if(!back)get('flip').textContent='新来信';
          else if(!n&&card.notes.length)get('newer').textContent='便签 ›';
        }
      }else button('postTicket',()=>{me=1-me;show()});
      get('sender').value=filter;
      get('sender').onchange=e=>{filter=e.target.value;load()};
      button('write',()=>edit());
      button('prev',()=>move(-1));button('next',()=>move(1));
      get('prev').disabled=get('next').disabled=list.length<2;
      modal.onkeydown=e=>{
        if(e.target.tagName==='SELECT'||modal.querySelector('.note-confirm')||list.length<2)return;
        if(['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowLeft'?-1:1);
      };
      if(!card)return;
      const paper=get('paper');
      if(flip&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        paper.animate([{transform:'perspective(900px) rotateY(87deg)'},{transform:'perspective(900px) rotateY(0)'}],{duration:290,easing:'ease-out'});
      if(!back){
        if(card.path)display(card,get('scene'));else get('scene').src=card.image||'rail-post.svg';
        put('cap',card.caption||card.place||card.from);
        put('place',[card.caption&&card.place,card.date.replaceAll('-','.'),card.from].filter(Boolean).join(' · '));
      }else{
        put('postdate',card.date||'0001');put('sign',card.from);
        put('message',card.body||'');put('origin',card.place);
        put('recipient',card.to||'果儿和泉儿');
        if(card.id){
          button('older',()=>{note--;show()});button('newer',()=>{note++;show()});
          get('older').disabled=note<0;get('newer').disabled=note>=card.notes.length-1;
          button('add',()=>edit(card));
          if(n){put('author',n.from+'　·　'+n.date);put('reply',n.body)}
        }
      }
      const turn=()=>{back=!back;note=-1;show(true)};
      button('flip',turn);
      let start,swiped=false;
      paper.ontouchstart=e=>{start=e.touches[0];swiped=false};
      paper.ontouchend=e=>{
        const t=e.changedTouches[0],dx=t.clientX-start.clientX;
        if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(t.clientY-start.clientY)&&list.length>1){
          swiped=true;move(dx<0?1:-1);
        }
      };
      paper.onclick=()=>{if(!swiped&&!window.getSelection().toString())turn()};
    }
    function edit(card){
      if(get('post-refresh'))get('post-refresh').hidden=true;
      modal.onkeydown=null;
      stage.innerHTML=`<form class="paper draft">
        <div class="pmark">${card?'手写便签 · '+names[me]:'寄给 '+names[1-me]+'　 /　 '+names[me]+' 寄'}</div>
        ${card?'':`<label class="pick"><span id="picktext">＋ 选择一张照片</span><img id="sample" hidden><input id="file" type="file" accept="image/*"></label>
          <div class="fields"><input id="location" maxlength="32" placeholder="地点" aria-label="地点"><input type="date" id="date" required value="${today()}" aria-label="照片日期"></div>
          <input id="headline" placeholder="正面的一句话" aria-label="正面的一句话" maxlength="36">`}
        <textarea class="hand" id="body" placeholder="${card?'写下想回复的话…':'写在明信片背面…'}" maxlength="${card?160:600}" ${card?'required':''}></textarea>
        <div role="status" id="error"></div>
        <div class="pbar"><button type="button" id="cancel">返回</button><button class="mail" id="send">${card?'贴上便签':'本机试寄'}</button></div>
        </form>`;
      const form=stage.querySelector('form');
      if(cloud&&!card)put('send','寄给'+names[1-me]);
      let image,changed=false;
      form.oninput=()=>{changed=true;dirty(true)};
      button('cancel',()=>changed?guard(()=>show())():show());
      if(!card)get('file').onchange=async e=>{
        const input=e.target,file=input.files[0];
        if(!file)return;
        input.disabled=get('send').disabled=true;
        try{
          image=await photo(file);
          if(!form.isConnected)return;
          get('sample').src=image;get('sample').hidden=false;
          put('picktext','更换照片');put('error','');
        }catch{if(form.isConnected)put('error','无法读取这张照片，请试试 JPG 或 PNG。')}
        finally{if(form.isConnected)input.disabled=get('send').disabled=false}
      };
      form.onsubmit=async e=>{
        e.preventDefault();
        if(get('send').disabled)return;
        const body=get('body').value.trim(),from=names[me];
        if(card&&!body)return put('error','请写一点内容。');
        if(!card&&!image)return put('error','请先选择照片。');
        const id=card?.id||(cloud?crypto.randomUUID():Date.now());
        get('send').disabled=true;
        try{
          if(cloud){
            const item=card?{id:crypto.randomUUID(),body}:{id,body,image,place:get('location').value.trim(),date:get('date').value,caption:get('headline').value.trim()};
            await cloud.send(uid,item,card);
          }else if(card){
            await cards(store=>{
              const req=store.get(id);
              req.onsuccess=()=>{
                const item=req.result;
                item.notes.push({from,body,date:today()});
                store.put(item);
              };
            });
          }else{
            const item={id,from,to:names[1-me],body,image,notes:[],place:get('location').value.trim(),date:get('date').value,caption:get('headline').value.trim()};
            await cards(store=>store.add(item));
          }
          if(!form.isConnected)return;
          dirty(false);filter='';load(id,!!card);
        }catch{if(form.isConnected){put('error',cloud?'未确认送达，请检查网络并刷新核对。':'未能保存，请检查本机可用空间后重试。');get('send').disabled=false}}
      };
    }
    load(-1);
  }
  return {open};
})();
