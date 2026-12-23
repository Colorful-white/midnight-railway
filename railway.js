(() => {
  const W = RailwayWorld;
  const Seasons = RailwaySeasons;
  const Valley = DreamValley;
  const byId = id => document.getElementById(id);
  const root = byId('journey');
  const canvas = byId('world');
  const menu = byId('feature-menu');
  const menuToggle = byId('menu-toggle');
  const experiencePanel = byId('experience-panel');
  const experienceToggle = byId('experience-toggle');
  const cameraPanel = byId('camera-panel');
  const cameraToggle = byId('camera-toggle');
  const installPanel = byId('install-panel');
  const installToggle = byId('install-toggle');
  const cameraOptions = [...cameraPanel.querySelectorAll('input[type="radio"]')];
  const cameraPreference = 'midnight-railway.camera';
  const cabinPanel = byId('cabin-panel');
  const cabinToggle = byId('cabin-toggle');
  const cabinPreference = 'midnight-railway.cabin';
  const cabinSlots = Object.entries(CabinScene.options);
  const cabinSelection = savedCabinSelection();
  let cabinRevision = 0;
  const keepsake = byId('keepsake');
  let pendingMail=false,pendingLetter=false,preferSelection=false;
  const visibleItem=()=>preferSelection?cabinSelection.item:pendingLetter?'envelope':pendingMail?'postcard':cabinSelection.item;
  function refreshSignal(){
    preferSelection=false;
    keepsake.classList.toggle('awaiting',pendingLetter||pendingMail);
    cabinRevision++;
  }
  window.addEventListener('rail-letter',e=>{
    if(pendingLetter===e.detail)return;
    pendingLetter=e.detail;
    refreshSignal();
  });
  window.addEventListener('rail-mail',e=>{
    if(pendingMail===e.detail)return;
    pendingMail=e.detail;
    refreshSignal();
  });
  keepsake.addEventListener('click', () => {
    showPanel(cabinToggle,cabinPanel,false);
    Keepsakes.open(visibleItem());
  });
  // Project the generated item vertices through the level cabin camera once per layout.
  function locateItem(scene, data, choice) {
    keepsake.hidden = !['letter','envelope','postcard','pass'].includes(choice);
    if (keepsake.hidden) return;
    const focal=.5/Math.tan(scene.fov*Math.PI/360);
    let left=1, right=0, top=1, bottom=0;
    for(let i=0;i<data.length;i+=10){
      const k=focal/(scene.eye[2]-data[i+2]);
      const x=.5+k*data[i]/scene.aspect, y=.5+k*(scene.eye[1]-data[i+1]);
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    Object.assign(keepsake.style,{left:50*(left+right)+'%',top:50*(top+bottom)+'%',
      width:100*(right-left)+'%',height:100*(bottom-top)+'%'});
    keepsake.setAttribute('aria-label',({pass:'查看双人车票',envelope:'拆开晨间来信',letter:'打开书信',postcard:'打开午夜邮局'})[choice]);
  }
  const returnLive = byId('return-live');
  const scrub = byId('scrub');
  const freeze = byId('freeze');
  const ticketToggle = byId('ticket-toggle');
  const departures = byId('departures');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const routeBounds = W.railSections.reduce((bounds, section) => ({
    left: Math.min(bounds.left, section.left), right: Math.max(bounds.right, section.right),
    north: Math.min(bounds.north, section.north), south: Math.max(bounds.south, section.south)
  }), { left: Infinity, right: -Infinity, north: Infinity, south: -Infinity });
  let view = 'aerial';
  let overheadMode = savedCameraMode();
  let freeFrame = null;
  let drag = null;
  let paused = reducedMotion.matches;
  let experience = null;
  let frozenDate = new Date();
  let frozenMinute = localMinute(frozenDate);
  let gl;

  function savedCameraMode() {
    try {
      const saved = localStorage.getItem(cameraPreference);
      if (cameraOptions.some(option => option.value === saved)) return saved;
    } catch {
      // A local-file browser session can disallow storage.
    }
    return 'section';
  }
  function savedCabinSelection() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(cabinPreference));
    } catch {
      // Ignore malformed or unavailable preferences.
    }
    return Object.fromEntries(cabinSlots.map(([slot,{choices}]) => {
      const ids = Object.keys(choices);
      const value = slot==='drink' && saved?.drink==='strawberry' ? 'strawberry-cake' : saved?.[slot];
      if (slot==='item' && value==='photo') return [slot,'postcard'];
      return [slot,ids.includes(value) ? value : ids[0]];
    }));
  }
  for (const [slot,{label,choices}] of cabinSlots) {
    const group = document.createElement('fieldset');
    group.className = 'cabin-choices';
    const legend = document.createElement('legend');
    legend.textContent = label;
    const choicesList = document.createElement('div');
    for (const [value,name] of Object.entries(choices)) {
      const option = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'cabin-'+slot;
      input.value = value;
      input.checked = value===cabinSelection[slot];
      const text = document.createElement('span');
      text.textContent = name;
      option.append(input,text);
      choicesList.append(option);
      // Allow selecting the saved prop again while a new envelope covers it.
      if(slot==='item')input.addEventListener('click',()=>{
        if(cabinSelection.item!==value||visibleItem()===value)return;
        preferSelection=true;
        keepsake.classList.remove('awaiting');
        cabinRevision++;
      });
      input.addEventListener('change', () => {
        if(slot==='item'){
          preferSelection=true;
          keepsake.classList.remove('awaiting');
        }
        cabinSelection[slot] = value;
        cabinRevision++;
        try {
          localStorage.setItem(cabinPreference,JSON.stringify(cabinSelection));
        } catch {
          // Keep the active selection in memory when storage is unavailable.
        }
      });
    }
    group.append(legend,choicesList);
    byId('cabin-options').append(group);
  }
  function planetMap() {
    const track = byId('planet-track');
    const train = byId('planet-train');
    const centerX = (routeBounds.left + routeBounds.right) / 2;
    const centerZ = (routeBounds.north + routeBounds.south) / 2;
    const radius = Math.hypot(routeBounds.right - centerX, routeBounds.south - centerZ);
    function coordinates([x,,z]) {
      const u = (x - centerX) / radius;
      const v = (z - centerZ) / radius;
      const arc = Math.hypot(u, v);
      const scale = arc ? 44 * Math.sin(arc * 1.1) / arc : 44 * 1.1;
      return [(50 + u * scale).toFixed(3), (50 + v * scale).toFixed(3)].join(' ');
    }
    const count = Math.ceil(W.total / 34);
    const path = Array.from({ length: count }, (_, i) => coordinates(W.position(i * W.total / count)));
    track.setAttribute('d', 'M' + path.join('L') + 'Z');
    train.removeAttribute('visibility');
    let lastPoint = '';
    return distance => {
      const point = coordinates(W.position(distance));
      if (point === lastPoint) return;
      train.setAttribute('transform', 'translate(' + point + ')');
      lastPoint = point;
    };
  }
  const showPlanetPosition = planetMap();

  function localMinute(now = new Date()) {
    return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60 + now.getMilliseconds() / 60000;
  }
  function activeMinute(now = performance.now(), date) {
    if (!experience) return paused ? frozenMinute : localMinute(date);
    const elapsed = paused ? 0 : Math.max(0, now - experience.started) / 60000;
    return W.wrap(experience.minute + elapsed, W.DAY);
  }
  function clock(minute) {
    const total = Math.floor(W.wrap(minute, W.DAY));
    const two = n => String(n).padStart(2, '0');
    return two(Math.floor(total / 60)) + ':' + two(total % 60);
  }
  function remaining(minutes) {
    const rounded = Math.ceil(minutes);
    const hours = Math.floor(rounded / 60);
    const rest = rounded % 60;
    return '还有 ' + (hours ? hours + ' 小时' + (rest ? ' ' : '') : '') + (rest || !hours ? rest + ' 分钟' : '');
  }

  const ui = {
    chapterIndex: byId('chapter-index'), chapterSeason: byId('chapter-season'), chapterName: byId('chapter-name'),
    label: byId('ticket-label'), name: byId('ticket-name'), time: byId('ticket-time'),
    countdown: byId('ticket-countdown'), experienceClock: byId('experience-clock')
  };
  function syncExperienceClock(minute) {
    ui.experienceClock.value = clock(minute);
    if (!scrub.matches(':active')) scrub.value = Math.floor(minute);
  }
  let lastUi = '';
  function updateUi(minute, chapter, season) {
    const current = W.stops.find(stop => W.wrap(minute - stop.minute, W.DAY) < stop.duration);
    const next = current || W.stops.find(stop => stop.minute > minute) || W.stops[0];
    const key = [Math.floor(minute), chapter.index, season.id, next.minute, Boolean(current)].join();
    if (lastUi === key) return;
    lastUi = key;
    ui.chapterIndex.textContent = String(chapter.index + 1).padStart(2, '0') + ' / ' + String(W.chapters.length).padStart(2, '0');
    ui.chapterSeason.textContent = season.name;
    ui.chapterName.textContent = chapter.name;
    ui.label.textContent = current ? '正在经过' : '下一站';
    ui.name.textContent = next.name;
    ui.time.textContent = clock(next.minute);
    ui.time.dateTime = clock(next.minute);
    ui.countdown.textContent = current ? '观景路段' : remaining(W.wrap(next.minute - minute, W.DAY));
    if (!menu.hidden && !experiencePanel.hidden) syncExperienceClock(minute);
  }

  for (const stop of W.stops) {
    const time = document.createElement('time');
    time.dateTime = clock(stop.minute);
    time.textContent = clock(stop.minute);
    const item = document.createElement('li');
    item.append(stop.name, time);
    departures.append(item);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = stop.name;
    button.addEventListener('click', () => chooseTime(stop.minute));
    byId('experience-stops').append(button);
  }

  function setView(next) {
    view = next;
    root.classList.toggle('is-cabin', next === 'cabin');
    cabinToggle.hidden = next !== 'cabin';
    if (cabinToggle.hidden) showPanel(cabinToggle,cabinPanel,false);
    const free = isFreeView();
    root.classList.toggle('is-free', free);
    if (free) canvas.tabIndex = 0;
    else {
      canvas.removeAttribute('tabindex');
      stopDrag();
    }
    byId('aerial').setAttribute('aria-pressed', String(next === 'aerial'));
    byId('window').setAttribute('aria-pressed', String(next === 'cabin'));
  }
  function isFreeView() {
    return view === 'aerial' && overheadMode === 'free';
  }
  function selectCamera(mode) {
    if (mode === 'free' && overheadMode !== 'free') {
      const aspect = root.clientWidth / Math.max(1, root.clientHeight);
      const d=W.distanceAt(activeMinute());
      const previous=NoonKitchen.active(d)
        ? {...NoonKitchen.camera(d,aspect,'aerial',overheadMode),kitchen:true}
        : overheadCamera(d,aspect,overheadMode);
      freeFrame = { kitchen: previous.kitchen, target: previous.target, offset: W.sub(previous.eye, previous.target) };
    }
    overheadMode = mode;
    try {
      localStorage.setItem(cameraPreference, mode);
    } catch {
      // The selected camera is still usable for this session.
    }
    syncCameraChoice();
    setView('aerial');
  }
  function syncCameraChoice() {
    for (const option of cameraOptions) option.checked = option.value === overheadMode;
  }
  for (const option of cameraOptions) {
    option.addEventListener('change', () => selectCamera(option.value));
  }
  syncCameraChoice();
  setView(view);
  byId('aerial').addEventListener('click', () => setView('aerial'));
  byId('window').addEventListener('click', () => setView('cabin'));
  function moveFreeCamera(deltaX, deltaY) {
    if (!freeFrame) return;
    const { target, offset } = freeFrame;
    const aspect = root.clientWidth / Math.max(1, root.clientHeight);
    const scale = 2 * Math.hypot(...offset) * Math.tan(overheadFov(aspect) * Math.PI / 360) / Math.max(1, canvas.clientHeight);
    const back = W.unit(offset);
    const right = W.unit(W.cross([0, 1, 0], back));
    const up = W.cross(back, right);
    const forward = W.unit([offset[0], 0, offset[2]]);
    const translated = W.add(target, W.add(W.mul(right, -deltaX * scale), W.mul(forward, deltaY * scale / W.dot(forward, up))));
    if (freeFrame.kitchen) {
      freeFrame.target = NoonKitchen.limit(translated);
      return;
    }
    const margin = 380;
    freeFrame.target = [
      W.clamp(translated[0], routeBounds.left - margin, routeBounds.right + margin),
      target[1],
      W.clamp(translated[2], routeBounds.north - margin, routeBounds.south + margin)
    ];
  }
  function stopDrag() {
    if (!drag) return;
    const id = drag.id;
    drag = null;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    root.classList.remove('is-panning');
  }
  canvas.addEventListener('pointerdown', event => {
    if (!isFreeView() || drag || (event.pointerType !== 'touch' && event.button !== 2)) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    root.classList.add('is-panning');
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && !(event.buttons & 2)) {
      stopDrag();
      return;
    }
    moveFreeCamera(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, event => {
      if (drag?.id === event.pointerId) stopDrag();
    });
  }
  canvas.addEventListener('contextmenu', event => {
    if (isFreeView()) event.preventDefault();
  });
  canvas.addEventListener('keydown', event => {
    const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[event.key];
    if (!isFreeView() || !step) return;
    event.preventDefault();
    moveFreeCamera(...step);
  });
  function setDepartures(open) {
    departures.hidden = !open;
    ticketToggle.setAttribute('aria-expanded', String(open));
  }
  function setMenu(open) {
    if (open) {
      setDepartures(false);
      showPanel(cabinToggle,cabinPanel,false);
    }
    menu.hidden = !open;
    root.classList.toggle('is-menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    if (open && !experiencePanel.hidden) syncExperienceClock(activeMinute());
  }
  menuToggle.addEventListener('click', () => setMenu(menu.hidden));
  ticketToggle.addEventListener('click', () => {
    const open = departures.hidden;
    if (open) {
      setMenu(false);
      showPanel(cabinToggle,cabinPanel,false);
    }
    setDepartures(open);
  });
  function showPanel(button, panel, open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
  function closeCabinPanel() {
    showPanel(cabinToggle,cabinPanel,false);
    cabinToggle.focus();
  }
  cabinToggle.addEventListener('click', () => {
    const open = cabinPanel.hidden;
    if (open) setDepartures(false);
    showPanel(cabinToggle,cabinPanel,open);
    if (open) cabinPanel.querySelector('input:checked').focus({preventScroll:true});
  });
  byId('cabin-close').addEventListener('click',closeCabinPanel);
  document.addEventListener('pointerdown', event => {
    if (!cabinPanel.hidden && !cabinPanel.contains(event.target) && !cabinToggle.contains(event.target)) {
      showPanel(cabinToggle,cabinPanel,false);
    }
  });
  experienceToggle.addEventListener('click', () => {
    const open = experiencePanel.hidden;
    showPanel(experienceToggle, experiencePanel, open);
    if (open) {
      showPanel(cameraToggle, cameraPanel, false);
      showPanel(installToggle, installPanel, false);
      syncExperienceClock(activeMinute());
    }
  });
  cameraToggle.addEventListener('click', () => {
    const open = cameraPanel.hidden;
    showPanel(cameraToggle, cameraPanel, open);
    if (open) {
      showPanel(experienceToggle, experiencePanel, false);
      showPanel(installToggle, installPanel, false);
    }
  });
  installToggle.addEventListener('click', () => {
    const open = installPanel.hidden;
    showPanel(installToggle, installPanel, open);
    if (open) {
      showPanel(experienceToggle, experiencePanel, false);
      showPanel(cameraToggle, cameraPanel, false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!menu.hidden) {
      setMenu(false);
      menuToggle.focus();
    } else if (!departures.hidden) {
      setDepartures(false);
      ticketToggle.focus();
    } else if (!cabinPanel.hidden) {
      closeCabinPanel();
    }
  });
  function showExperienceState() {
    root.classList.toggle('is-experience', Boolean(experience));
    returnLive.hidden = !experience;
    menuToggle.setAttribute('aria-label', experience ? '功能菜单，正在体验选定时段' : '功能菜单');
  }
  function chooseTime(minute) {
    setPaused(false);
    experience = { minute: W.wrap(minute, W.DAY), started: performance.now() };
    freeFrame = null;
    showExperienceState();
    syncExperienceClock(experience.minute);
    lastUi = '';
  }
  returnLive.addEventListener('click', () => {
    experience = null;
    frozenDate = new Date();
    frozenMinute = localMinute(frozenDate);
    freeFrame = null;
    showExperienceState();
    syncExperienceClock(frozenMinute);
    experienceToggle.focus();
    lastUi = '';
  });
  if(location.hostname==='127.0.0.1'){
    const preview=new URLSearchParams(location.search).get('kitchen');
    if(preview!==null && Number(preview)>=0 && Number(preview)<W.kitchen.duration){
      chooseTime(W.kitchen.minute+Number(preview));
      setView(location.hash==='#aerial'?'aerial':'cabin');
    }
  }
  scrub.addEventListener('input', () => chooseTime(Number(scrub.value)));
  function setPaused(next) {
    if (experience) {
      const now = performance.now();
      experience.minute = activeMinute(now);
      experience.started = now;
    }
    paused = next;
    if (paused) {
      frozenDate = new Date();
      frozenMinute = localMinute(frozenDate);
    }
    freeze.setAttribute('aria-pressed', String(paused));
    freeze.setAttribute('aria-label', paused ? '继续播放' : '暂停画面');
    freeze.title = paused ? '继续播放' : '暂停画面';
    byId('freeze-label').textContent = paused ? '继续' : '暂停';
    byId('freeze-icon').setAttribute('d', paused ? 'm8 5 11 7-11 7V5Z' : 'M9 5v14m6-14v14');
  }
  setPaused(paused);
  reducedMotion.addEventListener('change', event => setPaused(event.matches));
  freeze.addEventListener('click', () => setPaused(!paused));
  const fullscreen = byId('fullscreen');
  fullscreen.hidden = !document.fullscreenEnabled;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      fullscreen.title = '浏览器全屏快捷键 F11';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const label = document.fullscreenElement ? '退出全屏' : '全屏';
    fullscreen.setAttribute('aria-label', label);
    fullscreen.title = label;
    byId('fullscreen-label').textContent = label;
  });

  const lightCycle = [
    { time: 0, top: [16,28,44], horizon: [62,83,96], light: [.46,.55,.73], night: 1 },
    { time: 300, top: [33,47,70], horizon: [93,103,122], light: [.53,.62,.75], night: .82 },
    { time: 390, top: [96,139,149], horizon: [231,184,139], light: [.97,.83,.73], night: .30 },
    { time: 520, top: [95,145,151], horizon: [194,209,176], light: [1.02,1.04,.94], night: 0 },
    { time: 960, top: [102,149,156], horizon: [198,213,182], light: [1.05,1.04,.95], night: 0 },
    { time: 1122, top: [96,109,139], horizon: [240,181,129], light: [1.01,.85,.76], night: .42 },
    { time: 1200, top: [28,43,71], horizon: [91,102,127], light: [.63,.66,.82], night: .85 },
    { time: 1440, top: [16,28,44], horizon: [62,83,96], light: [.46,.55,.73], night: 1 }
  ];
  const blend = (a, b, t) => a.map((value, i) => W.mix(value, b[i], t));
  function lighting(minute) {
    const next = lightCycle.findIndex(key => key.time > minute);
    const [a, b] = [lightCycle[next - 1], lightCycle[next]];
    const t = W.smooth((minute - a.time) / (b.time - a.time));
    const top = blend(a.top, b.top, t);
    const horizon = blend(a.horizon, b.horizon, t);
    return { top, horizon, light: blend(a.light,b.light,t), night: W.mix(a.night,b.night,t) };
  }

  function viewMatrix(eye, target) {
    const z = W.unit(W.sub(eye, target));
    const x = W.unit(W.cross([0, 1, 0], z));
    const y = W.cross(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0,
      -W.dot(x,eye),-W.dot(y,eye),-W.dot(z,eye),1];
  }
  function projection(fov, aspect, near = .15, far = 650) {
    const f = 1 / Math.tan(fov * Math.PI / 360);
    return [f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0];
  }
  function camera(distance, aspect) {
    const current = W.chapters.findLastIndex(chapter => chapter.distance <= distance);
    const index = Math.max(0, current);
    const chapter = W.chapters[index];
    const kitchen = NoonKitchen.active(distance);
    if (freeFrame && Boolean(freeFrame.kitchen)!==kitchen) freeFrame = null;
    if (kitchen) {
      const shot = NoonKitchen.camera(distance,aspect,view,overheadMode,freeFrame);
      if (isFreeView() && !freeFrame) freeFrame={kitchen:true,target:shot.target,offset:W.sub(shot.eye,shot.target)};
      return {...shot,chapter,kitchen,aspect};
    }
    if (view === 'cabin') {
      const d = distance - 3.8;
      const at = W.position(d);
      const forward = W.heading(d);
      const side = [-forward[2], 0, forward[0]];
      const eye = W.add(W.add(at, [0, 1.28, 0]), W.mul(side, .63));
      const target = W.add(W.add(eye, W.mul(side, 20)), W.mul(forward, 3.4));
      return { eye, target, chapter, fov: aspect < 1 ? 79 : 56 };
    }
    if (overheadMode === 'free' && !freeFrame) {
      const initial = overheadCamera(distance, aspect, 'section');
      freeFrame = { target: initial.target, offset: W.sub(initial.eye, initial.target) };
    }
    return { ...overheadCamera(distance, aspect, overheadMode), chapter };
  }
  function overheadFov(aspect) {
    return W.mix(43, 54, W.clamp((1 - aspect) * 1.5, 0, 1));
  }
  function overheadOffset(radius) {
    return [radius * .61, radius * .99, radius * .77];
  }
  function overheadCamera(distance, aspect, mode) {
    const fov = overheadFov(aspect);
    if (mode === 'free') {
      const { target, offset } = freeFrame;
      return { eye: W.add(target, offset), target, fov };
    }
    if (mode === 'follow') {
      const target = W.add(W.position(distance), [0, .9, 0]);
      return { eye: W.add(target, overheadOffset(61)), target, fov };
    }
    const shots = Math.ceil(W.total / 72);
    const shotLength = W.total / shots;
    const shotIndex = Math.floor(distance / shotLength);
    const alongShot = distance - shotIndex * shotLength;
    const pan = W.smooth(W.clamp((alongShot - shotLength + 25) / 25, 0, 1));
    let target = blend(W.position((shotIndex + .5) * shotLength), W.position((shotIndex + 1.5) * shotLength), pan);
    let radius = 67;
    for (const shot of W.featureShots) {
      const edge = 22;
      const fromStart = W.wrap(distance - shot.start + edge, W.total) - edge;
      const blendAmount = W.smooth(W.clamp(Math.min(fromStart + edge, shot.end - shot.start + edge - fromStart) / edge, 0, 1));
      if (blendAmount === 0) continue;
      target = blend(target, shot.aim, blendAmount);
      radius = W.mix(radius, shot.radius, blendAmount);
    }
    const valleyShot = Valley.overhead(distance);
    if (valleyShot) {
      target = blend(target,valleyShot.target,valleyShot.strength);
      radius = W.mix(radius,valleyShot.radius,valleyShot.strength);
    }
    const eyeOffset = overheadOffset(radius);
    const horizontal = W.unit([.77, 0, -.61]);
    const groundForward = W.unit([.61, 0, .77]);
    const away = W.unit(eyeOffset);
    const up = W.cross(away, horizontal);
    const train = W.sub(W.position(distance - 5.7), target);
    const depth = Math.hypot(...eyeOffset) - W.dot(train, away);
    const scale = Math.tan(fov * Math.PI / 360);
    // The shot holds while the train is inside the central area of the frame.
    const x = W.dot(train, horizontal);
    const y = W.dot(train, up);
    const vertical = scale * .64;
    const limitY = depth * vertical;
    const yDirection = Math.sign(y);
    const toward = W.dot(groundForward, away);
    const shiftY = (y - W.clamp(y, -limitY, limitY)) / (W.dot(groundForward, up) + yDirection * vertical * toward);
    const limitX = scale * (depth + shiftY * toward) * aspect * (aspect < 1 ? .53 : .65);
    const shiftX = x - W.clamp(x, -limitX, limitX);
    const framed = W.add(target, W.add(W.mul(horizontal, shiftX), W.mul(groundForward, shiftY)));
    return { eye: W.add(framed, eyeOffset), target: framed, fov };
  }

  // East viaduct • the sky is behind the transparent WebGL canvas.
  const heavens=document.createElement('canvas');
  heavens.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  heavens.setAttribute('aria-hidden','true');
  canvas.before(heavens);
  let lastField='';
  function paintSky(cam){
    const w=canvas.width,h=canvas.height;
    const angle=Math.atan2(cam.target[0]-cam.eye[0],cam.eye[2]-cam.target[2]);
    const key=[w,h,angle.toFixed(3)].join();
    if(key===lastField)return;
    lastField=key; heavens.width=w;heavens.height=h;
    const c=heavens.getContext('2d'), f=h*.5/Math.tan(cam.fov*Math.PI/360);
    const grad=c.createLinearGradient(0,0,0,h*.52);
    ['#080f2c','#152752','#354d83','#736fa0','#edab9b'].forEach((v,i)=>grad.addColorStop(i/4,v));
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    let seed=183;
    const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
    function bloom(x,y,r,col){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,col);g.addColorStop(1,'rgba(255,209,160,0)');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    for(let i=0;i<1850;i++){
      const a=rnd()*6.283-angle, alt=rnd()*.76,k=rnd()**6;
      if(Math.cos(a)<=0)continue;
      const x=w*.5+Math.tan(a)*f,y=h*.5-f*alt/Math.cos(a);
      if(x<0||x>w||y<0||y>h*.43)continue;
      const r=(.00065+k*.0015)*h;
      c.globalAlpha=(.45+.55*k)*Math.min(1,alt*5);
      if(k>.78)bloom(x,y,6*r,'#ffddb988');
      c.fillStyle=k>.5?'#fff0c5':'#d2e8ff';c.beginPath();c.arc(x,y,r,0,7);c.fill();
      if(k>.94){c.fillRect(x-3*r,y-.3*r,r*6,.6*r);c.fillRect(x-.3*r,y-3*r,r*.6,6*r)}
    }
    c.globalAlpha=1;
    const a=-.335-angle,x=w*.5+f*Math.tan(a),y=h*.5-f*.244/Math.cos(a),r=f*.034;
    if(Math.cos(a)>0){
      bloom(x,y,r*7,'#ffcca052');bloom(x,y,r*2.6,'#ffdeab77');
      c.fillStyle='#fff2ca';c.beginPath();c.arc(x,y,r,0,7);c.fill();
      for(let i=0;i<26;i++){
        const t=rnd()*6.28,d=rnd()*.78*r;
        c.fillStyle='#e29e5915';c.beginPath();c.arc(x+d*Math.cos(t),y+d*Math.sin(t),rnd()*.21*r,0,7);c.fill()
      }
    }
  }
  function moonHills(){
    const m=new W.Mesh();
    let seed=67;
    const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let j=0;j<2;j++){
      const ridge=x=>[x,(j?26:46)+Math.sin(x*.033+j)*8+Math.cos(x*.071)*4+rnd()*4, j?365:246];
      let p=ridge(11600);
      for(let x=11612;x<12800;x+=12){
        const q=ridge(x);
        m.quad(p,q,[x,-14,q[2]+74],[x-12,-14,p[2]+74],j?[.22,.30,.44]:[.50,.45,.66]);
        p=q;
      }
    }
    for(let i=0;i<130;i++){
      const cx=11900+600*rnd(),cz=475+150*rnd();
      for(let k=0;k<6;k++){
        const x=cx+18*rnd(),z=cz+13*rnd(),y=W.groundHeight(x,z);
        if(W.nearRail(x,z,21))continue;
        const h=2+rnd()**2*8;
        m.box(x,y-.24,z,.22,h*.5,.22,[.22,.16,.16]);
        for(let l=0;l<4;l++)m.cone(x,y+h*(.12+l*.166),z,h*(.23-l*.037),0,h*.42,[.095,.22+l*.025,.23+l*.03],7);
      }
    }
    return m.data;
  }
  const vertexSource = `
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec3 color;
    attribute float glow;
    uniform mat4 projection, camera;
    uniform vec3 offset, sun;
    uniform vec4 trackLamp;
    varying vec2 lampRelative;
    uniform vec2 heading;
    uniform float modelScale;
    uniform vec4 seasonGround, seasonGrass, seasonTrees;
    uniform float snowCover;
    uniform mediump float pointScale, valleyCloud;
    uniform vec3 bankSize;
    uniform float bankLean;
    varying vec3 shade;
    varying vec3 location, seaPosition, bankPosition, valleyLocal;
    varying float depth, emission;
    vec3 rotate(vec3 p) {
      return vec3(heading.x*p.x-heading.y*p.z,p.y,heading.y*p.x+heading.x*p.z);
    }
    void main() {
      vec3 world = rotate(position * modelScale) + offset;
      if (valleyCloud > 0.0) {
        world = position * bankSize + offset;
        world.y += position.x * bankLean;
      }
      vec4 point = camera * vec4(world, 1.0);
      float diffuse = max(dot(rotate(normal), sun), 0.0);
      vec3 materialColor = color;
      if (glow <= ${W.seasonalMaterial.ground.toFixed(2)} && glow > -.5) {
        float retention = clamp((${W.seasonalMaterial.ground.toFixed(2)} - glow) / .18,0.0,1.0);
        float coverage = mix(1.0,retention,snowCover);
        vec3 seasonalColor = seasonGround.rgb * (.65 + .35 * dot(color,vec3(.3,.55,.15)));
        if (snowCover > .5) seasonalColor = seasonGround.rgb;
        materialColor = mix(color,seasonalColor,seasonGround.a*coverage);
      } else if (abs(glow - (${W.seasonalMaterial.grass.toFixed(2)})) < .025) {
        materialColor = mix(color,seasonGrass.rgb,seasonGrass.a);
      } else if (abs(glow - (${W.seasonalMaterial.evergreen.toFixed(2)})) < .025) {
        materialColor = mix(color,seasonTrees.rgb,seasonTrees.a);
      }
      shade = materialColor * (0.64 + 0.49 * diffuse);
      emission = glow;
      depth = length(point.xyz);
      location = world;
      // Subtract in vertex precision before interpolating at large map coordinates.
      vec2 lampDelta=world.xz-trackLamp.xy;
      lampRelative=vec2(dot(lampDelta,trackLamp.zw),dot(lampDelta,vec2(-trackLamp.w,trackLamp.z)));
      seaPosition = world - vec3(${W.sea.x.toFixed(1)},0.0,${W.sea.z.toFixed(1)});
      bankPosition = position;
      valleyLocal = world - vec3(${W.dream.basin[0].toFixed(1)},0.0,${W.dream.basin[1].toFixed(1)});
      // The valley sky triangle sits at the back of the depth buffer.
      gl_Position = glow < -8.0 ? vec4(position.xy,.99999,1.0) : projection * point;
      gl_PointSize = clamp(normal.x * pointScale / max(.1, -point.z), 1.0, 40.0);
    }`;
  const fragmentSource = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 lampRelative;
    uniform float eastLight;
    uniform vec3 light, mist, pointTint;
    uniform float kitchenLight, noonGlow;
    uniform float night, fogStart, fogRange, rippleTime, aquarium;
    uniform vec4 seaPhase;
    uniform vec2 seaShine;
    uniform vec3 seaAngles;
    uniform vec2 valleyPhase;
    uniform vec2 bankTexture;
    uniform vec3 bankEye, bankTint;
    uniform vec3 valleyEye, floorDrift;
    uniform float valleyAir;
    uniform mediump float pointScale, valleyCloud;
    varying vec3 shade;
    varying vec3 location, seaPosition, bankPosition, valleyLocal;
    varying float depth, emission;
    uniform sampler2D atmosphere;
    uniform vec4 skyFrame;
    uniform float moonAir;
    float weather(vec2 uv) { return texture2D(atmosphere,uv).r; }
    vec3 valleySky(vec2 screen) {
      // Camera faces horizontally. Project onto a cylinder to keep stars fixed on bends.
      vec2 ray=screen*skyFrame.xy;
      vec2 uv=vec2(atan(ray.x)+skyFrame.z,ray.y*inversesqrt(1.0+ray.x*ray.x));
      float high=smoothstep(.01,.46,uv.y);
      vec3 sky=mix(vec3(.46,.48,.64),vec3(.036,.075,.17),pow(high,.53));
      sky+=vec3(.06,.016,.045)*exp(-abs(uv.y-.13)*9.);
      vec3 stars=texture2D(atmosphere,uv*1.21).rgb;
      sky+=(stars.g*vec3(.74,.80,.92)+stars.b*vec3(.32,.39,.55))*smoothstep(.07,.24,uv.y);
      vec2 lunar=(uv-vec2(-.197,.304))/.024;
      float radius=length(lunar);
      sky+=vec3(.21,.265,.34)*exp(-radius*.28)+vec3(.32,.29,.20)*exp(-radius*1.12);
      float maria=weather(lunar*.24+.14);
      vec3 disk=vec3(1.,.968,.857)*(.90+.22*maria-.086*radius+.053*lunar.x);
      sky=mix(sky,disk,1.-smoothstep(.94,1.025,radius));
      // Two winds at separate altitudes, phases wrap exactly at the tile boundary.
      vec2 p=uv*vec2(.52,2.15);
      float veil=weather(p+vec2(skyFrame.w,0.));
      float wisps=weather(p*vec2(1.84,2.7)+vec2(skyFrame.w*2.,veil*.28));
      float cloud=smoothstep(.45,.75,veil*.72+wisps*.28)*.49;
      vec3 silver=vec3(.39,.47,.65)+vec3(.52,.5,.42)*exp(-radius*.17);
      return mix(sky,silver,cloud*(1.-.68*smoothstep(.22,.49,uv.y)));
    }
    float fogDensity(vec3 p) {
      vec3 q = p * vec3(3.1,2.5,3.3) + vec3(bankTexture.x,0.0,bankTexture.y);
      float winding = sin(q.x + 1.45*sin(q.z*.91+valleyPhase.x)+q.y*.75);
      float curls = cos(q.z*1.85-q.x*.74+.92*sin(q.y*1.88+valleyPhase.y));
      float grain = sin(q.x*2.21+q.z*1.53+q.y*1.85);
      float folds = smoothstep(-.80,.80,.55*winding+.31*curls+.14*grain);
      vec2 uv = q.xy*vec2(.17,.21)+q.z*vec2(.064,.038)+valleyPhase*.052;
      uv.y+=.18*(weather(vec2(uv.x*.85,q.z*.07)+valleyPhase*.08)-.5);
      float erosion = weather(uv)+.35*weather(uv*2.8+valleyPhase.yx*.062);
      float roll=weather(vec2(uv.x*1.52,bankTexture.y+q.z*.055)+valleyPhase*.094);
      p.y+=.68*(roll-.52);
      float core = max(0.,1.-dot(p,p));
      return core*mix(.08,1.53,smoothstep(.42,.98,erosion*.84+folds*.21));
    }
    float bedThickness(vec3 center,vec3 size) {
      // Limit the cloud integral to the opaque surface receiving the fog.
      vec3 eye = (valleyEye-center) / size;
      vec3 span = (valleyLocal-valleyEye) / size;
      float range = length(span);
      vec3 ray = span/max(.001,range);
      float mid = -dot(eye,ray);
      vec3 closest = eye+ray*mid;
      float radius = max(0.0,1.0-dot(closest,closest));
      float chord = sqrt(radius);
      float a = max(0.0,mid-chord)-mid;
      float b = min(range,mid+chord)-mid;
      if (b <= a) return 0.0;
      vec3 centerSample = closest+ray*(a+b)*.5;
      float creases = .75+.25*sin(centerSample.x*4.7+sin(centerSample.z*3.1+valleyPhase.x)*1.63+valleyPhase.y);
      vec2 uv=centerSample.xz*vec2(.71,.54)+valleyPhase*.052;
      float swell = weather(uv)*.72+weather(uv*2.7-valleyPhase*.067)*.28;
      return max(0.0,(b-a)*(radius-(b*b+a*b+a*a)/3.0))*creases*
        mix(.48,1.72,smoothstep(.31,.76,swell));
    }
    void main() {
      if (emission < -8.0) {
        gl_FragColor = vec4(valleySky(bankPosition.xy)*moonAir,moonAir);
        return;
      }
      if (pointScale > 0.0) {
        float edge = 1.0 - smoothstep(.10, .49, distance(gl_PointCoord, vec2(.5)));
        gl_FragColor = vec4(mix(pointTint, mist, night * .52), edge * emission * (1.0-noonGlow));
        return;
      }
      if (valleyCloud > 0.0) {
        // Integrate along the chord through the fog, so the rim has vanishing thickness.
        vec3 ray = normalize(bankPosition-bankEye);
        float nearest = -dot(bankEye,ray);
        vec3 middle = bankEye+ray*nearest;
        float halfChord = sqrt(max(0.0,1.0-dot(middle,middle)));
        float enter = max(0.0,nearest-halfChord);
        float leave = nearest+halfChord;
        if (leave-enter < .003) discard;
        vec3 p0 = bankEye+ray*mix(enter,leave,.20);
        vec3 p1 = bankEye+ray*mix(enter,leave,.50);
        vec3 p2 = bankEye+ray*mix(enter,leave,.80);
        float thickness = (leave-enter)*(.29*fogDensity(p0)+.42*fogDensity(p1)+.29*fogDensity(p2));
        float distanceFade = 1.0-smoothstep(370.0,620.0,depth);
        float alpha = (1.0-exp(-thickness*1.94*valleyCloud))*distanceFade;
        vec3 bankLight = bankTint*mix(.68,.95,smoothstep(-.67,.68,p1.y));
        // Break up long banks in world space rather than stretching detail with their width.
        vec2 driftUV=valleyLocal.xz*.009+valleyPhase*.061;
        float eddies=weather(driftUV)*.66+weather(driftUV*2.36-valleyPhase*.08)*.34;
        alpha*=mix(.46,1.15,smoothstep(.27,.69,eddies))*smoothstep(.0,.46,halfChord);
        float silver = smoothstep(-.46,.67,p1.y+.38*thickness+.74*(eddies-.48));
        bankLight = mix(bankLight*.71,bankTint*1.10,silver);
        gl_FragColor = vec4(mix(bankLight,mist,.18),alpha);
        return;
      }
      if (emission < -1.5) {
        float alpha = clamp(-emission - 2.0, 0.0, 1.0);
        if(eastLight<0.0 && abs(location.y-.003)<.0001) alpha*=1.0-.45*eastLight;
        vec3 transparentColor = shade * light;
        if (alpha>.13 && alpha<.15 && abs(seaPosition.y-${W.sea.surface.toFixed(1)})<.03 && abs(seaPosition.x)<190.0 && abs(seaPosition.z)<140.0) {
          float pattern = seaPosition.x*.35+sin(seaPosition.z*.22);
          #ifdef GL_FRAGMENT_PRECISION_HIGH
          float shimmer = sin(pattern+seaAngles.z);
          #else
          float shimmer = sin(pattern)*seaShine.y+cos(pattern)*seaShine.x;
          #endif
          float shine = smoothstep(.91,1.0,shimmer);
          transparentColor += vec3(.10,.14,.13)*shine;
          alpha += shine*.035;
        }
        gl_FragColor = vec4(transparentColor, alpha*(1.0-noonGlow));
        return;
      }
      vec3 lamp = vec3(1.0, .76, .41);
      vec3 color = shade * light + lamp * max(emission,0.0) * (.13 + night * .43);
      if (emission < -.5) {
        float ripple = sin(location.z * 2.6 + sin(location.x * .4) * .6 - rippleTime);
        float lightPath = pow(max(0.0, 1.0 - abs(location.x - 97.0) * .032), 2.0);
        float glint = smoothstep(.67, 1.0, ripple) * (.028 + .14 * lightPath);
        color += mix(vec3(.34,.66,.61), lamp, night) * glint;
      }
      if (abs(location.z - 73.55) < 7.0 && abs(location.x + 55.0) < 18.5) {
        float x = location.x + 66.0;
        float across = location.z - 73.55;
        float lampX = min(min(abs(x), abs(x - 8.0)), min(abs(x - 16.0), abs(x - 23.0)));
        float spill = max(0.0, 1.0 - length(vec2(lampX, across)) * .16);
        color += lamp * spill * spill * (.06 + night * .28);
      }
      if (aquarium > .05 && seaPosition.y < -6.8) {
        vec2 uv = seaPosition.xz * .42;
        float a = uv.x + sin(uv.y * 1.4);
        float b = uv.y + sin(uv.x * 1.3);
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        float wave = sin(a+seaAngles.x)*sin(b+seaAngles.y);
        #else
        float wave = (sin(a)*seaPhase.y+cos(a)*seaPhase.x) * (sin(b)*seaPhase.w+cos(b)*seaPhase.z);
        #endif
        float band = 1.0-smoothstep(0.0,.20,abs(wave));
        float caustic = band*band;
        color += vec3(.13,.17,.12) * caustic * aquarium;
      }
      if(eastLight>0.0){
        vec3 baseColor=color;
        float along=lampRelative.x;
        float across=abs(lampRelative.y);
        float beam=smoothstep(1.,2.,along)*(1.-smoothstep(2.,15.,along))*(1.-smoothstep(0.,1.+max(0.,along)*.28,across));
        float spill=(1.-smoothstep(5.,8.,abs(along+5.6)))*(1.-smoothstep(.5,4.2,across));
        color+=lamp*(beam*.65+spill*.23+max(emission,0.)*.72);
        color+=vec3(.035,.06,.12)*shade.g;
        if(emission<-.27)color*=.92+.08*sin(valleyLocal.x*.55+sin(valleyLocal.z*.83));
        float veil=smoothstep(12.,205.,depth)*.56;
        color=mix(color,vec3(.36,.44,.70),veil);
        color=mix(baseColor,color,eastLight);
      }else if(eastLight<0.0){
        color-=eastLight*(vec3(.32,.19,.10)*shade.r+vec3(.036,.028,.042));
      }
      float air = smoothstep(fogStart, fogStart + fogRange, depth) * .72;
      air = mix(air,smoothstep(fogStart,fogStart+fogRange,depth)*.999,aquarium);
      air *= mix(clamp(1.05 - location.y * .009, .74, 1.1),1.0,aquarium);
      color = mix(color,mist,air);
      if (valleyAir > 0.0) {
        float basin = 1.0-smoothstep(.55,1.17,length(valleyLocal.xz/vec2(251.0,133.0)));
        float low = 1.0-smoothstep(-43.0,11.0,valleyLocal.y);
        float haze = valleyAir*basin*low*smoothstep(50.0,160.0,depth)*.27;
        color = mix(color,mix(mist,vec3(.42,.43,.55),.52),haze);
        float deepBed = bedThickness(vec3(4.0,-21.0,12.0)+floorDrift,vec3(194.0,29.0,89.0));
        float shallows = bedThickness(vec3(-58.0,-12.0,43.0)+floorDrift*.64,vec3(135.0,17.0,57.0));
        float coverage = 1.0-exp(-(deepBed*.49+shallows*.41)*valleyAir);
        float distanceVeil=smoothstep(55.,340.,depth);
        float crest=smoothstep(18.,106.,valleyLocal.y);
        vec3 moonlight=vec3(.115,.158,.247)*(.32+.68*crest);
        color+=moonAir*distanceVeil*moonlight;
        vec3 vapor=mix(vec3(.33,.405,.56),vec3(.72,.79,.91),smoothstep(.1,1.,coverage));
        color=mix(color,vapor,coverage);
      }
      if (kitchenLight > .5) {
        vec2 p = location.xz;
        if (abs(location.y)<.01) {
          float grain = p.y*8.+sin(p.x*.17+p.y*.33)*.85+sin(p.x*.34+p.y)*.28;
          color *= 1.+.024*sin(grain)+.014*sin(grain*3.);
        }
        float beam = location.x+.51*location.z-.25*location.y;
        float pane = abs(mod(beam,12.)-6.);
        float sunlit = smoothstep(.25,1.2,pane)*smoothstep(-.6,.2,sin(beam*.13));
        color *= vec3(1.,.955,.92)+vec3(.106,.101,.081)*sunlit;
        color += vec3(.034,.028,.022)+vec3(.04,.031,.016)*sunlit;
      }
      gl_FragColor = vec4(mix(color,vec3(1.,.914,.716),noonGlow),1.0);
    }`;

  function makeRenderer() {
    gl = canvas.getContext('webgl', { alpha: true, antialias: true });
    if (!gl) throw new Error('当前浏览器无法启用 WebGL。可用开启硬件加速的 Chrome 或 Edge 打开。');
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const uniforms = Object.fromEntries(['noonGlow','kitchenLight','skyFrame','moonAir','eastLight','trackLamp','projection','camera','offset','sun','heading','modelScale','light','mist','night','fogStart','fogRange','aquarium','rippleTime','seaPhase','seaShine','seaAngles','pointScale','pointTint','seasonGround','seasonGrass','seasonTrees','snowCover','valleyCloud','valleyPhase','bankSize','bankLean','bankEye','bankTint','bankTexture','valleyAir','valleyEye','floorDrift']
      .map(name => [name, gl.getUniformLocation(program,name)]));
    const attributes = ['position','normal','color','glow'].map(name => gl.getAttribLocation(program,name));
    for (const location of attributes) gl.enableVertexAttribArray(location);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    function buffer(data, usage = gl.STATIC_DRAW) {
      const handle = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, handle);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), usage);
      return { handle, count: data.length / 10 };
    }
    // WebGL 1 requires a complete sampler even when outside the valley.
    const cloudMap=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,cloudMap);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const ground = buffer(W.terrain);
    const scenery = buffer(W.scenery);
    const engine = buffer(W.engine);
    const coach = buffer(W.coach);
    const tiles = new Map();
    const tracks = new Map();
    let visible = [];
    let visibleKey = '';
    function cachedMesh(cache, key, create) {
      const mesh = cache.get(key) || buffer(create());
      cache.delete(key);
      cache.set(key, mesh);
      return mesh;
    }
    function trimCache(cache, limit) {
      while (cache.size > limit) {
        const key = cache.keys().next().value;
        gl.deleteBuffer(cache.get(key).handle);
        cache.delete(key);
      }
    }
    function localScenery([x,,z],lookIntoValley) {
      const size = W.tileSize;
      const column = Math.floor(x / size);
      const row = Math.floor(z / size);
      const radius = view === 'aerial' ? 2 : 3;
      const northernRow = row-radius-(lookIntoValley ? 2 : 0);
      const key = [column, row, radius, northernRow].join();
      if (key === visibleKey) return visible;
      visibleKey = key;
      visible = [];
      const left = (column - radius) * size;
      const right = (column + radius + 1) * size;
      const north = northernRow*size;
      const south = (row + radius + 1) * size;
      const overlaps = area => area.left <= right && area.right >= left && area.north <= south && area.south >= north;
      if (overlaps(W.core)) visible.push(ground, scenery);
      for (let j = northernRow; j <= row+radius; j++) {
        for (let i = column - radius; i <= column + radius; i++) {
          const tile = cachedMesh(tiles, i + ',' + j, () => W.countryMesh(i, j));
          if (tile.count) visible.push(tile);
        }
      }
      for (const section of W.railSections) {
        if (overlaps(section)) visible.push(cachedMesh(tracks, section.start, () => W.railMesh(section)));
      }
      trimCache(tiles, 64);
      trimCache(tracks, 48);
      return visible;
    }
    const vaporData = new Float32Array(12 * 10);
    const vapor = buffer(vaporData, gl.DYNAMIC_DRAW);
    const snowData = new Float32Array(Seasons.flakeCount * 10);
    const snow = buffer(snowData, gl.DYNAMIC_DRAW);
    let springFlowers = null;
    function draw(mesh, offset = [0,0,0], heading = [1,0,0], mode = gl.TRIANGLES, scale = 1) {
      gl.uniform3fv(uniforms.offset, offset);
      gl.uniform2f(uniforms.heading, heading[0], heading[2]);
      gl.uniform1f(uniforms.modelScale,scale);
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.handle);
      attributes.forEach((attribute, i) => gl.vertexAttribPointer(attribute, i === 3 ? 1 : 3, gl.FLOAT, false, 40, i * 12));
      gl.drawArrays(mode, 0, mesh.count);
    }
    function drawVapor(minute, seconds, fov) {
      const lifetime = 3.6;
      for (let i = 0; i < vapor.count; i++) {
        const age = W.wrap(seconds + i * lifetime / vapor.count, lifetime);
        const past = W.distanceAt(minute - age / 60);
        // Each puff starts at the chimney's earlier position, then drifts upward.
        const source = W.position(past);
        const heading = W.heading(past);
        const fade = Math.min(age * 4, 1) * (1 - age / lifetime) ** 1.25;
        vaporData.set([
          source[0] + heading[0] * 1.05 + age * .24,
          source[1] + 2.07 + age * .62,
          source[2] + heading[2] * 1.05 - age * .17 + Math.sin(i * 2.1) * age * .10,
          .40 + age * .54, 0, 0, 0, 0, 0, fade * .38
        ], i * 10);
      }
      drawPoints(vapor,vaporData,fov,[.88,.87,.80]);
    }
    function drawPoints(mesh, data, fov, tint) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.handle);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.uniform1f(uniforms.pointScale, canvas.height / (2 * Math.tan(fov * Math.PI / 360)));
      gl.uniform3fv(uniforms.pointTint,tint);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      draw(mesh, undefined, undefined, gl.POINTS);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.uniform1f(uniforms.pointScale, 0);
    }
    let cabin = null;
    const steamBuffer = buffer([],gl.DYNAMIC_DRAW);
    let steamCapacity = 0;
    function drawTransparent(mesh, offset, heading, scale = 1) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      draw(mesh,offset,heading,gl.TRIANGLES,scale);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    function releaseCabinProp(prop) {
      for (const mesh of [prop.objects,prop.shadows,prop.glass]) {
        if (mesh) gl.deleteBuffer(mesh.handle);
      }
    }
    function prepareCabin(aspect) {
      if (cabin?.aspect !== aspect) {
        if (cabin) {
          gl.deleteBuffer(cabin.sill.handle);
          gl.deleteBuffer(cabin.glass.handle);
          for (const prop of Object.values(cabin.props)) releaseCabinProp(prop);
        }
        const scene = CabinScene.create(aspect);
        cabin = {...scene,aspect,sill:buffer(scene.sill),glass:buffer(scene.glass),props:{},revision:-1};
      }
      if (cabin.revision===cabinRevision) return;
      for (const [slot] of cabinSlots) {
        const choice = slot==="item"?visibleItem():cabinSelection[slot], previous = cabin.props[slot];
        if (previous?.choice===choice) continue;
        const scene = CabinScene.prop(cabin.slots[slot],slot,choice);
        if(slot==='item') locateItem(cabin,scene.objects,choice);
        cabin.props[slot] = {
          choice, steamOrigin:scene.steamOrigin, objects:scene.objects.length ? buffer(scene.objects) : null,
          shadows:scene.shadows.length ? buffer(scene.shadows) : null, glass:scene.glass.length ? buffer(scene.glass) : null
        };
        if (previous) releaseCabinProp(previous);
      }
      cabin.drawList = Object.values(cabin.props);
      cabin.revision = cabinRevision;
    }
    function drawCabin(aspect, sky, seconds) {
      prepareCabin(aspect);
      gl.uniform1f(uniforms.noonGlow,0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      // The foreground has its own depth pass: reserve precision for thin petals and leaf veins.
      gl.uniformMatrix4fv(uniforms.projection,false,projection(cabin.fov,aspect,2,20));
      gl.uniformMatrix4fv(uniforms.camera,false,viewMatrix(cabin.eye,cabin.target));
      gl.uniform3fv(uniforms.light,sky.light.map((value,i) => W.mix([.95,.89,.78][i],value,.28)));
      gl.uniform1f(uniforms.fogStart,1000);
      gl.uniform1f(uniforms.aquarium,0);
      gl.uniform1f(uniforms.valleyAir,0);
      drawTransparent(cabin.glass);
      draw(cabin.sill);
      for (const prop of cabin.drawList) if (prop.shadows) drawTransparent(prop.shadows);
      for (const prop of cabin.drawList) if (prop.objects) draw(prop.objects);
      for (const prop of cabin.drawList) if (prop.glass) drawTransparent(prop.glass);
      const {steamOrigin} = cabin.props.drink;
      if (!steamOrigin) return;
      const steam = CabinScene.steam(reducedMotion.matches ? 0 : seconds,steamOrigin);
      gl.bindBuffer(gl.ARRAY_BUFFER,steamBuffer.handle);
      if (steamCapacity !== steam.byteLength) {
        gl.bufferData(gl.ARRAY_BUFFER,steam.byteLength,gl.DYNAMIC_DRAW);
        steamCapacity = steam.byteLength;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER,0,steam);
      steamBuffer.count = steam.length / 10;
      drawTransparent(steamBuffer);
    }
    let sea = null;
    let dreamValley = null;
    const rayBuffer = buffer([],gl.DYNAMIC_DRAW);
    let rayCapacity = 0;
    function prepareSea() {
      if (sea) return;
      const model = MintSea.create();
      sea = Object.fromEntries(['reef','frames','glass','water','light','jelly','bubble'].map(key=>[key,buffer(model[key])]));
      sea.fish = model.fish.map(fish=>({body:buffer(fish.body),tail:buffer(fish.tail)}));
    }
    function prepareValley() {
      if (dreamValley) return;
      const {size,pixels}=Valley.nightAtlas();
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      dreamValley = Object.fromEntries(Object.entries(Valley.create()).map(([name,data]) => [name,buffer(data)]));
    }
    const skyTriangle=buffer([[-1,-1],[3,-1],[-1,3]].flatMap(([x,y]) =>
      [x,y,0, 0,0,1, 0,0,0,-9]));
    function drawValleyClouds(amount,eye,seconds) {
      const ordered = Valley.cloudVolumes(seconds).map(volume => {
        const delta = W.sub(eye,volume.center);
        return { ...volume, delta, depth:W.dot(delta,delta) };
      }).sort((a,b) => b.depth-a.depth);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.enable(gl.CULL_FACE);
      for (const {center,size,tint,density,lean,delta} of ordered) {
        const x = delta[0]/size[0];
        const bankEye = [x,(delta[1]-x*lean)/size[1],delta[2]/size[2]];
        gl.cullFace(W.dot(bankEye,bankEye)<1 ? gl.FRONT : gl.BACK);
        gl.uniform3fv(uniforms.bankSize,size);
        gl.uniform1f(uniforms.bankLean,lean);
        gl.uniform3fv(uniforms.bankEye,bankEye);
        gl.uniform3fv(uniforms.bankTint,tint);
        gl.uniform2f(uniforms.bankTexture,(center[0]-W.dream.x)*.029,(center[2]-W.dream.z)*.037);
        gl.uniform1f(uniforms.valleyCloud,amount*density);
        draw(dreamValley.cloud,center);
      }
      gl.uniform1f(uniforms.valleyCloud,0);
      gl.cullFace(gl.BACK);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
    function drawSeaAnimals(seconds) {
      for (const fish of MintSea.fish(seconds)) {
        const model=sea.fish[fish.kind];
        draw(model.body,fish.position,fish.heading,gl.TRIANGLES,fish.size);
        const pivot=W.add(fish.position,W.mul(fish.heading,-.75*fish.size));
        const a=Math.atan2(fish.heading[2],fish.heading[0])+fish.tail;
        draw(model.tail,pivot,[Math.cos(a),0,Math.sin(a)],gl.TRIANGLES,fish.size);
      }
      const ray=MintSea.ray(seconds);
      gl.bindBuffer(gl.ARRAY_BUFFER,rayBuffer.handle);
      if(rayCapacity!==ray.data.byteLength) {
        gl.bufferData(gl.ARRAY_BUFFER,ray.data.byteLength,gl.DYNAMIC_DRAW);
        rayCapacity=ray.data.byteLength;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER,0,ray.data);
      rayBuffer.count=ray.data.length/10;
      draw(rayBuffer,ray.position,ray.heading);
    }
    function drawSeaGlass(seconds) {
      drawTransparent(sea.glass);
      drawTransparent(sea.light);
      for(const [index,[x,z,y]] of [[58,-58,-1.7],[-15,-55,-1.2],[-91,76,-2.0]].entries()) {
        const pulse=1+.055*Math.sin(seconds*.78+index*2);
        drawTransparent(sea.jelly,[W.sea.x+x,y+Math.sin(seconds*.25+index)*.35,W.sea.z+z],undefined,pulse);
      }
      for(let i=0;i<18;i++) {
        const t=W.wrap(seconds*.075+i*.173,1),group=i%2;
        drawTransparent(sea.bubble,[W.sea.x+(group ? -57 : 78)+Math.sin(t*6+i)*.5,
          -9.2+t*11,W.sea.z+(group ? 66 : -39)+Math.cos(t*7+i)*.3],undefined,.045+(i%3)*.025);
      }
      drawTransparent(sea.water);
    }
    const kitchen = NoonKitchen.renderer({buffer,draw,drawPoints,drawTransparent,
      release:mesh=>gl.deleteBuffer(mesh.handle),dynamic:gl.DYNAMIC_DRAW});
    let hills;
    let lastSky = '';
    let lastSeason = null;
    return function render(minute, distance, cam, aspect, seconds, season) {
      const boundary=Math.min(Math.abs(minute-W.kitchen.minute),Math.abs(minute-W.kitchen.minute-W.kitchen.duration));
      // Ease the change of scale during continuous travel. Direct previews start clear.
      const glow=experience && experience.minute>=W.kitchen.minute && minute>=W.kitchen.minute && minute<W.kitchen.minute+1 ? 0 : W.smooth(W.clamp(1-boundary*20,0,1));
      gl.uniform1f(uniforms.noonGlow,glow);
      const ordinarySky = lighting(minute);
      if (!cam.kitchen) kitchen.clear();
      const seaAmount = MintSea.influence(cam.target);
      const valleyAmount = Valley.influence(cam.target);
      // Keep the moon above the valley only, including the approach and departure.
      const moonAir = valleyAmount * W.smooth(W.clamp(
        Math.min(minute-W.dream.minute+1,W.dream.minute+W.dream.duration+1-minute),0,1));
      const underwater = view==='cabin' ? seaAmount*W.smooth(W.clamp((W.sea.surface-cam.eye[1])/3.2,0,1)) : 0;
      const horizonShift = 1-seaAmount*.82;
      const springMist = season.id==='spring' ? Seasons.springMist(minute,cam.eye[1])*(1-seaAmount) : 0;
      const afterglow = season.id==='summer' ? Seasons.summerAfterglow(minute)*horizonShift : 0;
      let landHorizon = W.add(W.add(ordinarySky.horizon,W.mul(season.horizon,horizonShift)),W.mul([12,5,-13],afterglow));
      let landTop = W.add(ordinarySky.top,W.mul(season.top,horizonShift));
      if (valleyAmount>0) {
        const warmth = Valley.warmth(cam.target);
        landTop = blend(landTop,blend([15,20,39],[27,26,42],warmth),valleyAmount*.82);
        landHorizon = blend(landHorizon,blend([48,52,76],[74,62,78],warmth),valleyAmount*.82);
      }
      const sky = { top:blend(landTop,[49,119,142],underwater),
        horizon:blend(landHorizon,[124,188,186],underwater),
        light:blend(W.add(ordinarySky.light,W.mul(season.light,horizonShift)),[.94,1.02,.99],seaAmount*.94),
        night:W.mix(ordinarySky.night,.24,seaAmount) };
      const nearSea = Math.hypot(cam.target[0]-W.sea.x,cam.target[2]-W.sea.z)<430;
      const rgb = values => values.map(Math.round).join(',');
      // Fade over the first and last minute. Keep the original clock and camera.
      const east = W.smooth(W.clamp(Math.min(minute-1327,1334-minute),0,1));
      heavens.hidden = !east || view!=='cabin';
      if (!heavens.hidden) {
        heavens.style.opacity = east;
        paintSky(cam);
      }
      root.classList.toggle('warm',east>0);
      gl.uniform1f(uniforms.eastLight,east);
      if (east) {
        const pos=W.position(distance), dir=W.heading(distance);
        gl.uniform4f(uniforms.trackLamp,pos[0],pos[2],dir[0],dir[2]);
        sky.light=blend(sky.light,[.26,.46,.83],east);
        sky.horizon=blend(sky.horizon,[135,127,177],east);
      }
      if(cam.kitchen){
        sky.top=[135,195,196]; sky.horizon=[255,235,193];
        sky.light=[1.01,1.01,.98];
      }
      if(glow){
        sky.top=blend(sky.top,[255,233,183],glow);
        sky.horizon=blend(sky.horizon,[255,233,183],glow);
      }
      const backdrop = 'linear-gradient(rgb(' + rgb(sky.top) + '),rgb(' + rgb(sky.horizon) + ') 69%)';
      if (lastSky !== backdrop) {
        root.style.background = backdrop;
        lastSky = backdrop;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(uniforms.projection, false, projection(cam.fov, aspect));
      gl.uniformMatrix4fv(uniforms.camera, false, viewMatrix(cam.eye, cam.target));
      gl.uniform3fv(uniforms.sun, W.unit([-.61, .80, -.34]));
      gl.uniform3fv(uniforms.light, sky.light);
      gl.uniform3fv(uniforms.mist, sky.horizon.map(v => v / 255));
      gl.uniform1f(uniforms.night, sky.night);
      gl.uniform1f(uniforms.fogStart, underwater>.1 ? 12 : view === 'aerial' ? 86-springMist*26 : 25-springMist*8);
      const airRange = season.id==='summer' ? 244 : 220-springMist*89;
      gl.uniform1f(uniforms.fogRange,W.mix(W.mix(airRange,365,valleyAmount),60,underwater));
      gl.uniform1f(uniforms.aquarium,underwater);
      gl.uniform1f(uniforms.valleyAir,valleyAmount);
      gl.uniform1f(uniforms.moonAir,moonAir);
      if (season!==lastSeason) {
        gl.uniform4fv(uniforms.seasonGround,season.ground);
        gl.uniform4fv(uniforms.seasonGrass,season.grass);
        gl.uniform4fv(uniforms.seasonTrees,season.trees);
        gl.uniform1f(uniforms.snowCover,season.id==='winter' ? 1 : 0);
        lastSeason = season;
      }
      gl.uniform1f(uniforms.rippleTime, minute * .47);
      // Bounded angles on highp GPUs; unit rotors on mediump GPUs avoid rounded, frozen time.
      const seaSeconds=reducedMotion.matches ? 0 : seconds;
      if (valleyAmount>0) {
        prepareValley();
        if (moonAir && view==='cabin') {
          const tilt=Math.tan(cam.fov*Math.PI/360);
          const yaw=Math.atan2(cam.target[0]-cam.eye[0],cam.eye[2]-cam.target[2]);
          gl.uniform4f(uniforms.skyFrame,tilt*aspect,tilt,yaw,(seaSeconds/850)%1);
          gl.depthMask(false);
          draw(skyTriangle);
          gl.depthMask(true);
        }
        const phase = seaSeconds*.034;
        gl.uniform2f(uniforms.valleyPhase,Math.sin(phase),Math.cos(phase));
        gl.uniform3fv(uniforms.valleyEye,W.sub(cam.eye,[W.dream.basin[0],0,W.dream.basin[1]]));
        gl.uniform3fv(uniforms.floorDrift,Valley.floorDrift(seaSeconds));
      }
      if(cam.kitchen){
        gl.uniform1f(uniforms.kitchenLight,1);
        gl.uniform3fv(uniforms.sun,W.unit([-.53,.82,-.48]));
        gl.uniform1f(uniforms.fogStart,view==='cabin'?29:77);
        gl.uniform1f(uniforms.fogRange,view==='cabin'?83:110);
        kitchen.paint(cam,seaSeconds,distance,view==='aerial',engine,coach);
        gl.uniform1f(uniforms.kitchenLight,0);
        if(view==='cabin')drawCabin(aspect,sky,seconds);
        return;
      }
      const phaseA=seaSeconds*.15,phaseB=1.7-seaSeconds*.125,shinePhase=seaSeconds*.025-.2;
      gl.uniform4f(uniforms.seaPhase,Math.sin(phaseA),Math.cos(phaseA),Math.sin(phaseB),Math.cos(phaseB));
      gl.uniform2f(uniforms.seaShine,Math.sin(shinePhase),Math.cos(shinePhase));
      const angle=p=>W.wrap(p+Math.PI,Math.PI*2)-Math.PI;
      gl.uniform3f(uniforms.seaAngles,angle(phaseA),angle(phaseB),angle(shinePhase));
      // Keep the ridges and trees in place until outside the far clip plane.
      if (Math.abs(cam.eye[0]-12200)<1255 && Math.abs(cam.eye[2]-440)<855) {
        hills ||= buffer(moonHills());
        draw(hills);
      } else if (hills) {
        gl.deleteBuffer(hills.handle);
        hills=null;
      }
      for (const mesh of localScenery(cam.target,valleyAmount>0)) draw(mesh);
      if (season.id==='spring' && Seasons.nearFlowers(cam.target)) {
        springFlowers ||= buffer(Seasons.springFlowers());
        draw(springFlowers);
      }
      if (nearSea) {
        prepareSea();
        draw(sea.reef);draw(sea.frames);
        drawSeaAnimals(reducedMotion.matches ? 0 : seconds);
      }
      if (valleyAmount>0) {
        draw(dreamValley.objects);
      }
      if (view === 'aerial') {
        for (let i = 0; i < 4; i++) {
          const d = distance - i * 3.8;
          draw(i ? coach : engine, W.position(d), W.heading(d));
        }
        drawVapor(minute, seconds, cam.fov);
      }
      if (nearSea) drawSeaGlass(reducedMotion.matches ? 0 : seconds);
      if (valleyAmount>0) {
        drawTransparent(dreamValley.halos);
        drawValleyClouds(valleyAmount,cam.eye,seaSeconds);
      }
      const flurry = season.id==='winter' && !reducedMotion.matches ? Seasons.snowStrength(minute,cam.target[0],cam.target[2]) : 0;
      if (flurry>0) {
        Seasons.snow(seconds,flurry,snowData);
        drawPoints(snow,snowData,cam.fov,[.93,.96,1]);
      }
      if(east && view==='cabin'){
        gl.uniform1f(uniforms.eastLight,-east);
        gl.uniform3fv(uniforms.sun,W.unit(blend([-.61,.80,-.34],[.32,.91,.48],east)));
        sky.light=blend(sky.light,[1.35,1.16,1.04],east);
      }
      if (view==='cabin') drawCabin(aspect,sky,seconds);
    };
  }

  try {
    const render = makeRenderer();
    window.RailwayLaunch?.advance(90);
    let lastFrame = performance.now();
    let lastRender = '';
    let motionSeconds = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      if (now - lastFrame < 30) return;
      const elapsed = Math.min((now - lastFrame) / 1000, .15);
      lastFrame = now;
      if (!paused) motionSeconds += elapsed;
      const date = paused ? frozenDate : new Date();
      const minute = activeMinute(now,date);
      const season = Seasons.onDate(date);
      const distance = W.distanceAt(minute);
      const resolution = Math.min(devicePixelRatio || 1, 1.6);
      const width = Math.max(1, Math.round(root.clientWidth * resolution));
      const height = Math.max(1, Math.round(root.clientHeight * resolution));
      const renderKey = [minute, season.id, width, height, view, overheadMode, isFreeView() && freeFrame?.target.join(),
        motionSeconds, view==='cabin' && cabinRevision].join();
      if (renderKey === lastRender) return;
      lastRender = renderKey;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const cam = camera(distance, width / height);
      showPlanetPosition(distance);
      updateUi(minute, cam.chapter, season);
      render(minute, distance, cam, width / height, motionSeconds, season);
      window.RailwayLaunch?.ready();
    }
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      byId('failure').textContent = '观景画面暂时中断，刷新页面即可继续。';
      byId('failure').hidden = false;
      window.RailwayLaunch?.fail('观景画面暂时中断，请重新打开。');
    });
    requestAnimationFrame(frame);
  } catch (error) {
    console.error(error);
    byId('failure').textContent = gl ? '观景画面初始化失败，请刷新页面或换一个浏览器打开。' : error.message;
    byId('failure').hidden = false;
    window.RailwayLaunch?.fail('观景画面初始化失败，请重新打开或换一个浏览器。');
  }
})();
