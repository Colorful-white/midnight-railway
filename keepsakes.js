const Keepsakes = (() => {
  const modal = document.getElementById('memories');
  const get = id => modal.querySelector('#'+id);
  // Keep existing local entries readable. The old title doubles as the salutation.
  const prefix = 'midnight-railway.diary.';
  const title = e => e.title.trim() || e.body.trim().split('\n')[0].slice(0,24) || '无题';
  const pad = n => String(n).padStart(2,'0');
  function dateNow() {
    const d=new Date();
    return d.getFullYear()+'.'+pad(d.getMonth()+1)+'.'+pad(d.getDate())+'  '+pad(d.getHours())+':'+pad(d.getMinutes());
  }
  function shell(name,content) {
    modal.innerHTML = '<header><h2 id="memory-title"></h2><button id="memory-close" aria-label="回到车窗">×</button></header>'+content;
    get('memory-title').textContent=name;
    get('memory-close').onclick=close;
  }
  let dirty=false, active=null;
  function ask(message,action,accept){
    const prompt=document.createElement('dialog');
    prompt.className='note-confirm';
    prompt.setAttribute('aria-label',message);
    prompt.innerHTML='<p></p><footer><button>取消</button><button></button></footer>';
    prompt.querySelector('p').textContent=message;
    const [cancel,proceed]=prompt.querySelectorAll('button');
    proceed.textContent=action;
    cancel.onclick=()=>prompt.close();
    proceed.onclick=()=>{prompt.close();accept()};
    prompt.onclose=()=>prompt.remove();
    modal.append(prompt);
    prompt.showModal();
  }
  function close() {
    if(!dirty)modal.close();
    else ask('还有修改没有保存。要放弃这些修改吗？','放弃修改',()=>modal.close());
  }
  modal.oncancel=e=>{e.preventDefault();close()};
  modal.onclose=()=>{modal.classList.remove('postal');modal.onclick=null;modal.replaceChildren();active=null;dirty=false;modal.onkeydown=null};
  function allNotes(owner){
    const entries=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const note=JSON.parse(localStorage.getItem(key));
      if(note && (!note.owner||note.owner===owner) && key===prefix+note.id && typeof note.body==='string' && typeof note.title==='string')entries.push(note);
    }
    return entries.sort((a,b)=>b.created-a.created);
  }
  function backup(notes){
    const lines=notes.map(n=>[n.date,n.title,'',n.body,'',n.signature||''].join('\n'));
    const url=URL.createObjectURL(new Blob(['\uFEFF'+lines.join('\n\n────────────\n\n')],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download='旅途书信-'+dateNow().slice(0,10)+'.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  function letters(owner=null,seat=null,resume=null){
    active=null;dirty=false;
    shell('旅途书信',`
      <div class="dawn-tabs"><button id="to-mail">‹ 书信邮局</button><strong>本机草稿</strong></div>
      <div class="journal">
        <aside><button id="new-note">＋ 写信</button>
          <nav id="notes" aria-label="书信目录"></nav>
          <button id="backup">导出草稿 TXT</button>
        </aside>
        <section id="paper">
          <div class="note-meta"><button id="directory">‹ 目录</button><time></time><span id="saved" role="status"></span></div>
          <input id="subject" aria-label="称呼" placeholder="称呼（可选）" maxlength="100">
          <textarea id="story" aria-label="书信正文" placeholder="写下想说的话……"></textarea>
          <input id="signature" aria-label="落款" placeholder="落款（可选）" maxlength="80">
          <footer><button id="erase">删除</button><button id="done">保存并阅读</button><button id="dispatch">封缄寄出</button></footer>
        </section>
      </div>`);
    const signature=get('signature'),subject=get('subject'),story=get('story'),saved=get('saved'),notes=get('notes');
    const journal=modal.querySelector('.journal');
    let entries=[], editing=false;
    function refresh(){
      notes.replaceChildren();
      try{ entries=allNotes(owner) }
      catch{notes.textContent='无法读取本机书信，请检查浏览器存储设置。';get('backup').disabled=true;return}
      get('backup').disabled=!entries.length;
      if(!entries.length)notes.textContent='还没有书信';
      for(const item of entries){
        const button=document.createElement('button');
        const label=document.createElement('strong'), date=document.createElement('small');
        label.textContent=title(item);date.textContent=item.date;
        button.append(label,date);
        button.setAttribute('aria-current',String(item.id===active?.id));
        button.onclick=()=>{if(!dirty)show(active?.id===item.id?active:item,false)};
        notes.append(button);
      }
    }
    function show(item,edit){
      active=item || {id:Date.now()+'-'+Math.random().toString(36).slice(2),created:Date.now(),date:dateNow(),title:'',body:''};
      editing=edit;
      dirty=false;
      journal.classList.remove('directory');
      modal.querySelector('time').textContent=active.date;
      signature.value=active.signature||(!item&&seat?passengers[seat-1]:'');
      signature.hidden=!edit&&!signature.value;
      subject.value=active.title||(!item&&seat?passengers[2-seat]+'：':'');story.value=active.body;story.scrollTop=0;
      story.placeholder=edit?'写下想说的话……':'';
      signature.readOnly=subject.readOnly=story.readOnly=!edit;
      subject.hidden=!edit&&!active.title;
      get('done').textContent=edit?'保存并阅读':'编辑';
      get('erase').hidden=!item;
      saved.textContent='';
      refresh();
    }
    function save(){
      if(!editing)return true;
      if(!active.version&&!story.value.trim()&&seat&&subject.value===passengers[2-seat]+'：'&&signature.value===passengers[seat-1]){saved.textContent='请先写下正文';return false}
      const note={...active,owner,title:subject.value,body:story.value,signature:signature.value};
      dirty=true;
      if(!note.title.trim()&&!note.body.trim()&&!note.signature.trim()){
        dirty=Boolean(active.title||active.body||active.signature);
        saved.textContent=dirty?'清空请用删除':'写点内容再保存';
        return false;
      }
      try{
        const key=prefix+active.id;
        if(active.version && JSON.parse(localStorage.getItem(key))?.version!==active.version){
          note.id=Date.now()+'-copy';
          note.created=Date.now();
        }
        note.version=Date.now()+'-'+Math.random();
        localStorage.setItem(prefix+note.id,JSON.stringify(note));
      }catch{
        saved.textContent='保存失败，请复制留存';
        return false;
      }
      dirty=false;active=note;
      saved.textContent='';
      get('erase').hidden=false;
      return true;
    }
    signature.oninput=subject.oninput=story.oninput=()=>{
      if(!save())return;
      const current=notes.querySelector('[aria-current=true] strong');
      if(current && entries.some(item=>item.id===active.id))current.textContent=title(active);
      else refresh();
    };
    get('new-note').onclick=()=>{if(!dirty){show(null,true);subject.focus()}};
    get('directory').onclick=()=>{if(!dirty){refresh();journal.classList.add('directory')}};
    get('done').onclick=()=>{
      if(!editing){show(active,true);story.focus()}
      else if(save())show(active,false);
    };
    get('erase').onclick=()=>ask('从此浏览器删除这封信？删除后无法撤销。','确认删除',()=>{
      try{
        const key=prefix+active.id;
        if(JSON.parse(localStorage.getItem(key))?.version!==active.version){saved.textContent='内容已变化，请重新打开';return}
        localStorage.removeItem(key);
      }catch{saved.textContent='删除失败';return}
      dirty=false;refresh();show(entries[0],!entries.length);
    });
    get('backup').onclick=()=>{refresh();if(entries.length)backup(entries)};
    get('to-mail').onclick=()=>{if(!dirty)mailbox()};
    get('dispatch').onclick=async()=>{
      if(!story.value.trim()){saved.textContent='请先写下正文';story.focus();return}
      if(story.value.length>50000){saved.textContent='正文请控制在五万字以内';return}
      if(!save())return;
      const original=active;
      const send=get('dispatch');
      send.disabled=true;saved.textContent='核对车票…';
      try{
        const current=RailCloud&&await RailCloud.session();
        if(!send.isConnected||active!==original)return;
        if(!current){
          if(send.isConnected)ask('请先登录。草稿已保留在本机。','去登录',()=>mailbox('draft',original.id));
          return;
        }
        if(owner&&current!==owner){saved.textContent='账号已切换，请重新打开信箱';return}
        const state=await RailCloud.morning('status');
        if(seat&&state.seat!==seat){saved.textContent='车票已变，请重新打开信箱';return}
        if(!send.isConnected||original!==active)return;
        if(state.used){saved.textContent='今天已寄过一封';return}
        saved.textContent='';
        const recipient=passengers[2-state.seat];
        ask('以'+passengers[state.seat-1]+'的身份寄给'+recipient+'？北京时间 '+beijing(state.arrival)+' 送达。寄出后不能撤回或修改。','确认寄出',async()=>{
          if(original!==active||!send.isConnected)return;
          const {title,body,signature=''}=original;
          saved.textContent='正在封缄…';
          journal.inert=true;get('to-mail').disabled=true;
          try{
            const result=await RailCloud.morning('send',{seat:state.seat,day:state.day,title,body,signature});
            if(!send.isConnected)return;
            let kept=true;
            try{
              const key=prefix+original.id;
              if(JSON.parse(localStorage.getItem(key))?.version===original.version){
                localStorage.removeItem(key);kept=false;
              }
            }catch{/* Keep any unsynced local copy. */}
            active=null;
            shell('晨间来信','<section class="letter-desk sealed-desk"><div class="wax-envelope" aria-hidden="true"><b>邮</b></div><h3>信已交给午夜列车</h3><p id="arrival"></p><button class="dawn-primary" id="track">查看在途信件</button></section>');
            get('arrival').textContent='北京时间 '+beijing(result.arrival)+'，它会抵达'+recipient+'的窗前。'+(kept?' 本机保留了草稿副本。':'');
            get('track').onclick=()=>mailbox('transit');
          }catch(err){
            if(!send.isConnected)return;
            journal.inert=false;get('to-mail').disabled=false;
            saved.textContent=err.code==='23505'?'今天已寄过一封':err.message==='reconfirm_delivery'?'日期或账号已变，请重新确认':'未确认寄出，请先查看在途信件';
          }
        });
      }catch{if(send.isConnected)saved.textContent='未能连接邮局，草稿已保留'}
      finally{send.disabled=false;if(saved.textContent==='核对车票…')saved.textContent=''}
    };
    refresh();
    const draft=resume&&entries.find(item=>item.id===resume);
    if(draft){show(draft,true);story.focus()}
    else show(entries[0],!entries.length);
  }
  const passengers=['果儿','泉儿'];
  const beijing=stamp=>new Date(Date.parse(stamp)+8*3600000).toISOString().slice(0,16).replace('T',' ');
  function mailShell(html){
    active=null;dirty=false;
    shell('晨间来信','<section class="letter-desk" id="desk">'+html+'</section>');
    return get('desk');
  }
  function localButtons(owner,seat){
    get('drafts').onclick=()=>{letters(owner,seat);get('directory').click()};
    get('compose').onclick=()=>{letters(owner,seat);get('new-note').click();if(seat)get('story').focus()};
  }
  const draftLinks='<button id="drafts">本机草稿</button><button class="dawn-primary" id="compose">＋ 写信</button>';
  // Count calendar dates in Beijing, independently of the sightseeing clock.
  const firstDay='2026-10-08';
  function openPass(){
    shell('双人车票',`<section id="pass-sheet">
      <div class="pass-main">
        <div class="pass-route"><span>果儿</span><div aria-hidden="true">
          <svg viewBox="0 0 120 34" fill="currentColor">
            <path d="M2 8h25v16H2zm29 0h25v16H31zm29 0h16v16H60zm19 1h13v5h15v10H79zm21-5h7v12h-7zm-3-2h13v4H97zM78 6h15v4H78zm29 13 9 6h-9z"/>
            <path stroke="var(--paper)" stroke-width="5" stroke-dasharray="5 3" d="M5 14h21m8 0h21m8 0h13m6-1h7"/>
            <path stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-dasharray=".1 14.2" d="M8 27h103"/>
          </svg></div><span>泉儿</span></div>
        <div class="pass-days">同行第 <strong id="pass-days">—</strong> 天</div>
        <div class="pass-date">相识于 <time datetime="${firstDay}">${firstDay.replaceAll("-"," · ")}</time></div>
        <div class="pass-scenery" aria-hidden="true"><svg viewBox="0 0 600 94" preserveAspectRatio="none">
          <circle cx="475" cy="35" r="23" fill="#d99261"/>
          <path fill="#c4bea0" d="M0 21 36 30 74 12 162 47 192 38 265 67 312 52 339 58 407 24 468 53 555 16 600 26V94H0Z"/>
          <path fill="#8b9f89" d="M0 54 124 26 218 67 304 76 379 51 433 62 542 31 600 48V94H0Z"/>
          <path fill="#426963" d="M0 28Q99 52 140 74T300 90Q445 83 600 35V94H0Z"/>
          <path stroke="#32514b" stroke-width="5" d="M133 69H478m-305 0v22m33-22v22m33-22v24m33-24v24m33-24v24m33-24v24m33-24v24m33-24v21m33-21v21"/>
          <path fill="#854c37" d="M238 56h103v10H238zm106-3h12v5h9v8h-21z"/>
          <path stroke="#ffdf9d" stroke-width="4" stroke-dasharray="6 4" d="M242 61h98"/>
        </svg></div>
      </div>
      <div class="pass-stub">
        <div class="pass-mark">永久有效</div>
        <table aria-label="两位乘客寄出数量"><thead><tr><th>寄出</th><th>明信片</th><th>书信</th></tr></thead>
          <tbody><tr><th>果儿</th><td>—</td><td>—</td></tr><tr><th>泉儿</th><td>—</td><td>—</td></tr></tbody>
        </table>
        <button id="pass-action" hidden></button>
        <div class="pass-code" aria-hidden="true"></div>
      </div>
    </section>`);
    const sheet=get('pass-sheet'),days=get('pass-days'),action=get('pass-action');
    let timer,seq=0;
    function updateDay(now){
      const today=beijing(new Date(now).toISOString()).slice(0,10);
      days.textContent=today>=firstDay?1+(Date.parse(today)-Date.parse(firstDay))/86400000:'—';
    }
    function offer(text,fn){
      action.hidden=false;action.textContent=text;action.onclick=fn;
    }
    async function refresh(){
      if(!sheet.isConnected)return;
      const current=++seq;
      clearTimeout(timer);
      updateDay(Date.now());
      timer=setTimeout(refresh,86400000-(Date.now()+8*3600000)%86400000+500);
      action.hidden=true;
      try{
        const stats=await RailCloud.passStats();
        if(!sheet.isConnected||seq!==current)return;
        if(!stats){
          offer('登录查看寄件',()=>signIn('pass'));
          return;
        }
        const now=Date.parse(stats.server);
        updateDay(now);
        const values=stats.counts.flat();
        sheet.querySelectorAll('td').forEach((cell,i)=>cell.textContent=values[i]);
        const local=(now+8*3600000)%86400000;
        clearTimeout(timer);
        timer=setTimeout(refresh,(local<21600000?21600000:86400000)-local+500);
      }catch{
        if(!sheet.isConnected||seq!==current)return;
        sheet.querySelectorAll('td').forEach(cell=>cell.textContent='—');
        offer('重新加载',refresh);
      }
    }
    const resume=()=>{if(!document.hidden)refresh()};
    document.addEventListener('visibilitychange',resume);
    window.addEventListener('online',resume);
    modal.addEventListener('close',()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',resume);
      window.removeEventListener('online',resume);
    },{once:true});
    refresh();
  }

  function signIn(folder,resume){
    const desk=mailShell(`<form class="morning-auth">
      <h3>用午夜邮局的车票登录</h3>
      <label>乘客邮箱<input type="email" id="morning-email" required autocomplete="username"></label>
      <label>乘车密码<input type="password" id="morning-pass" required autocomplete="current-password"></label>
      <p id="login-error" role="alert"></p>
      <button id="enter" class="dawn-primary">检票登车</button>
      </form><div class="local-access">${draftLinks}</div>`);
    if(folder==='pass'){
      desk.querySelector('.local-access').remove();
      get('memory-title').textContent='双人车票';
    }else localButtons();
    desk.querySelector('form').onsubmit=async e=>{
      e.preventDefault();
      const btn=get('enter');btn.disabled=true;
      try{
        await RailCloud.login(get('morning-email').value.trim(),get('morning-pass').value);
        if(!desk.isConnected)return;
        RailCloud.check();
        if(folder==='pass')openPass();else mailbox(folder,resume);
      }catch{
        if(desk.isConnected){get('login-error').textContent='检票失败，请核对账号和网络';btn.disabled=false}
      }
    };
  }
  async function mailbox(folder='inbox',resume=null){
    let id;
    const desk=mailShell('<p>正在整理信件…</p>');
    try{
      if(!RailCloud)throw Error('offline');
      id=await RailCloud.session();
      if(!desk.isConnected)return;
      if(!id)return signIn(folder,resume);
      const state=await RailCloud.morning('list');
      if(!desk.isConnected)return;
      RailCloud.checkMorning();
      if(folder==='draft')return letters(id,state.seat,resume);
      const me=passengers[state.seat-1],peer=passengers[2-state.seat];
      desk.innerHTML=`<div class="mail-heading"><div><h3>№ 00${state.seat}　${me}的信箱</h3></div><button id="mail-out">退出登录</button></div>
        <nav class="dawn-tabs" aria-label="书信分类"><button id="inbox">收件箱</button><button id="transit">在途</button>
        <button id="sent">已寄出</button><button id="drafts">本机草稿</button></nav>
        <div id="mail-list"></div><footer class="compose-row">
        <button class="dawn-primary" id="compose">＋ 写信</button></footer>`;
      localButtons(id,state.seat);
      get('mail-out').onclick=()=>ask('退出午夜邮局？本机草稿会保留，明信片缓存会清除。','退出',async()=>{
        try{await RailCloud.logout();if(desk.isConnected)signIn('inbox')}
        catch{if(desk.isConnected)get('mail-out').textContent='退出失败，请重试'}
      });
      const list=get('mail-list');
      for(const tab of ['inbox','transit','sent']){
        get(tab).onclick=()=>mailbox(tab);
        get(tab).setAttribute('aria-current',String(folder===tab));
      }
      const visible=state.items.filter(x=>x.folder===folder);
      if(!visible.length){
        list.innerHTML='<div class="empty-mail"><div class="wax-envelope" aria-hidden="true"><b>邮</b></div><p></p></div>';
        list.querySelector('p').textContent={inbox:'还没有来信。',transit:'没有在途的信。',sent:'还没有送达的信。'}[folder];
      }
      for(const item of visible){
        const row=document.createElement('button');
        row.className='mail-row';
        row.innerHTML='<span class="mail-icon" aria-hidden="true"></span><span><strong></strong><small></small></span><em></em>';
        row.querySelector('strong').textContent=item.title.trim()||(folder==='inbox'?peer+'的来信':'致'+peer);
        row.querySelector('small').textContent=(folder==='inbox'?'来自 '+peer:'寄给 '+peer)+'　·　'+beijing(item.arrival)+(folder==='transit'?' 将送达':' 送达');
        row.querySelector('em').textContent=item.new?'拆信':'展开';
        row.classList.toggle('unopened',item.new);
        row.onclick=async()=>{
          row.disabled=true;
          try{
            const letter=await RailCloud.morning('open',{id:item.id});
            RailCloud.checkMorning();
            if(!desk.isConnected)return;
            const page=mailShell(`<div class="mail-heading"><button id="back-list">‹ 返回信箱</button>
              <small>${beijing(item.sent)} 寄出</small></div>
              <article class="unfold"><h3></h3><div></div><p></p></article>
              <footer><small>${folder==='inbox'?'来自 '+peer:'寄给 '+peer}　·　${beijing(item.arrival)} ${folder==='transit'?'将送达':'送达'}</small>
              ${folder==='inbox'?'<button class="dawn-primary" id="answer">回信</button>':''}</footer>`);
            page.querySelector('h3').textContent=letter.title;
            page.querySelector('article div').textContent=letter.body;
            page.querySelector('article p').textContent=letter.signature;
            get('back-list').onclick=()=>mailbox(folder);
            if(get('answer'))get('answer').onclick=()=>{letters(id,state.seat);get('new-note').click();get('story').focus()};
          }catch{row.disabled=false;row.querySelector('em').textContent='重试'}
        };
        list.append(row);
      }
    }catch(err){
      if(!desk.isConnected)return;
      if(err.code==='PGRST202'){
        letters(id);
        get('dispatch').hidden=true;
        return;
      }
      desk.innerHTML='<p>暂时无法连接信箱，仍可在本机写信。</p><button id="reconnect">重新连接</button><div class="local-access">'+draftLinks+'</div>';
      localButtons(id);get('reconnect').onclick=()=>mailbox(folder);
    }
  }
  window.addEventListener('rail-morning-change',()=>{
    if(get('mail-list')&&!modal.querySelector('.note-confirm'))mailbox(modal.querySelector('.dawn-tabs [aria-current=true]').id);
  });
  window.addEventListener('rail-signout',()=>{if(get('desk')||get('dispatch')||get('pass-sheet'))close()});

  return {open(kind){
    if(modal.open)return;
    if(kind==='postcard')PostOffice.open({modal,get,shell,ask,close,dirty:v=>dirty=v});
    else if(kind==='pass')openPass();
    else if(kind==='letter'||kind==='envelope')mailbox();
    else return;
    modal.showModal();
  }};
})();
if(location.hostname==='127.0.0.1' && ['?post-preview','?pass-preview'].includes(location.search)){
  const cover=document.getElementById('welcome');
  const observer=new MutationObserver(()=>{
    if(!cover.hidden)return;
    observer.disconnect();
    Keepsakes.open(location.search==='?pass-preview'?'pass':'postcard');
  });
  observer.observe(cover,{attributes:true,attributeFilter:['hidden']});
}
