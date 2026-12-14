const Keepsakes = (() => {
  const modal = document.getElementById('memories');
  const get = id => modal.querySelector('#'+id);
  // Keep existing local entries readable. The old title doubles as the salutation.
  const prefix = 'midnight-railway.diary.';
  // Curated public album. Add each source to build.mjs and sw.js as well.
  const photos = [];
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
  modal.onclose=()=>{modal.replaceChildren();active=null;dirty=false;modal.onkeydown=null};
  function allNotes(){
    const entries=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key?.startsWith(prefix))continue;
      const note=JSON.parse(localStorage.getItem(key));
      if(note && key===prefix+note.id && typeof note.body==='string' && typeof note.title==='string')entries.push(note);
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
  function letters(){
    shell('旅途书信',`
      <div class="journal">
        <aside><button id="new-note">＋ 写信</button>
          <nav id="notes" aria-label="书信目录"></nav>
          <button id="backup">导出全部 TXT</button>
        </aside>
        <section id="paper">
          <div class="note-meta"><button id="directory">‹ 目录</button><time></time><span id="saved" role="status"></span></div>
          <input id="subject" aria-label="称呼" placeholder="称呼（可选）" maxlength="100">
          <textarea id="story" aria-label="书信正文" placeholder="写下想说的话……"></textarea>
          <input id="signature" aria-label="落款" placeholder="落款（可选）" maxlength="80">
          <footer><button id="erase">删除</button><button id="done">保存并阅读</button></footer>
        </section>
      </div>
      <div class="local-note">信件只保存在此浏览器，不会寄出或同步。清除网站数据前请导出。</div>`);
    const signature=get('signature'),subject=get('subject'),story=get('story'),saved=get('saved'),notes=get('notes');
    const journal=modal.querySelector('.journal');
    let entries=[], editing=false;
    function refresh(){
      notes.replaceChildren();
      try{ entries=allNotes() }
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
      signature.value=active.signature||'';
      signature.hidden=!edit&&!signature.value;
      subject.value=active.title;story.value=active.body;story.scrollTop=0;
      story.placeholder=edit?'写下想说的话……':'';
      signature.readOnly=subject.readOnly=story.readOnly=!edit;
      subject.hidden=!edit&&!active.title;
      get('done').textContent=edit?'保存并阅读':'编辑';
      get('erase').hidden=!item;
      saved.textContent=edit?'自动保存':'';
      refresh();
    }
    function save(){
      if(!editing)return true;
      const note={...active,title:subject.value,body:story.value,signature:signature.value};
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
      saved.textContent='已存本机';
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
    refresh();show(entries[0],!entries.length);
  }
  function album(){
    shell('时光相册',`<section class="album-page">
      <figure><img id="print" alt="" hidden>
        <div id="empty-print">
          <svg viewBox="0 0 240 138" aria-hidden="true">
            <circle cx="171" cy="41" r="17" fill="#eed39c" stroke="none"/>
            <path d="M0 101L55 57L96 90L138 68L209 109H0" fill="#92aaa3" stroke="none"/>
            <path d="M0 116L83 83L120 99L190 78L240 102V138H0" fill="#557976" stroke="none"/>
            <path d="M0 114Q86 102 240 119V138H0" fill="#365857" stroke="none"/>
          </svg>
          <p>相册里还没有照片</p>
        </div>
        <figcaption></figcaption>
      </figure>
      <footer hidden><button id="prev">‹ 上一张</button><span id="count"></span><button id="next">下一张 ›</button></footer>
    </section>`);
    if(!photos.length)return;
    const img=get('print'), caption=modal.querySelector('figcaption');
    get('empty-print').hidden=true;img.hidden=false;
    modal.querySelector('footer').hidden=photos.length<2;
    let index=0;
    function move(delta){
      index=(index+delta+photos.length)%photos.length;
      const photo=photos[index];
      img.alt=photo.caption||'旅行照片';
      img.onerror=()=>{caption.textContent='照片暂时无法加载'};
      img.src=photo.src;
      caption.textContent=[photo.date,photo.caption].filter(Boolean).join(' · ');
      get('count').textContent=(index+1)+' / '+photos.length;
    }
    get('prev').onclick=()=>move(-1);get('next').onclick=()=>move(1);
    modal.onkeydown=e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1)};
    let start;
    img.ontouchstart=e=>{start=e.touches[0].clientX};
    img.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>48)move(dx<0?1:-1)};
    move(0);
  }
  return {open(kind){
    if(modal.open)return;
    if(kind==='postcard')album();
    else if(kind==='letter')letters();
    else return;
    modal.showModal();
  }};
})();
