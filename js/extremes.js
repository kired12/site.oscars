(() => {
  'use strict';
  const $=id=>document.getElementById(id), NS='http://www.w3.org/2000/svg';
  const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)), mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}, phase=(p,a,b)=>smooth((p-a)/(b-a));
  const ru=new Intl.NumberFormat('ru-RU');
  const counts=[23642,280068,176861,12199,734,17], total=496506;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const section=$('distance-sequence'), pin=$('distance-pin'), chart=$('distance-chart'), plot=$('distance-plot');
  const num=$('distance-number'), message=$('distance-message'), cast=$('distance-cast'), row=$('distance-row'), hub=cast.querySelector('.distance-hub'), lines=$('distance-lines'), discovery=$('distance-discovery'), note=$('distance-note'), roma=$('distance-roma');
  // Keep the same scene coordinates for direct links, the scrollbar and gestures.
  const keyframes = [0, .23, .425, .60, .765, 1];
  const countScene = 2;

  function distanceProgress(raw) {
    const step = clamp(raw) * (keyframes.length - 1);
    const index = Math.min(Math.floor(step), keyframes.length - 2);
    return mix(keyframes[index], keyframes[index + 1], step - index);
  }

  function installDistanceNavigation() {
    const duration = 850;
    const paceRamp = 90;
    const scenePause = 100;
    const wheelPause = 160;
    const gestureWindow = 2000;
    const lastScene = keyframes.length - 1;
    const staticLayout = matchMedia("(prefers-reduced-motion: reduce), (max-height: 399px)");
    const editable = "input, textarea, select, [contenteditable], [role='slider']";
    let animation;
    let pause;
    let queuedDirection = 0;
    let recent = [];
    let wheelTime = -Infinity;
    let wheelGesture;
    let touch;

    function clearNavigation() {
      if (animation) cancelAnimationFrame(animation.frame);
      if (pause) clearTimeout(pause.timer);
      animation = undefined;
      pause = undefined;
      queuedDirection = 0;
      recent = [];
      wheelGesture = undefined;
      touch = undefined;
    }

    function geometry() {
      if (staticLayout.matches || document.body.classList.contains("story-locked")) return null;
      const travel = section.offsetHeight - pin.offsetHeight;
      if (travel < 1) return null;
      const start = scrollY + section.getBoundingClientRect().top;
      return {start, travel, end: start + travel};
    }

    function timeAt(transition, now) {
      const {elapsed, at, from, to} = transition.clock;
      const since = Math.max(0, now - at);
      const progress = clamp(since / paceRamp);
      // Integrate smoothstep so changing the pace keeps both position and speed continuous.
      const gain = progress ** 3 - progress ** 4 / 2;
      return {
        elapsed: elapsed + from * Math.min(since, paceRamp) +
          (to - from) * paceRamp * gain + to * Math.max(0, since - paceRamp),
        pace: mix(from, to, smooth(progress)),
      };
    }

    function changePace(transition, to) {
      if (transition.clock.to === to) return;
      const at = performance.now();
      const {elapsed, pace} = timeAt(transition, at);
      transition.clock = {elapsed, at, from: pace, to};
    }

    function stepToScene(scene, target, direction, reversing = false) {
      if (target < 0 || target > lastScene) {
        const edge = direction > 0 ? Math.max(scrollY, scene.end) : Math.min(scrollY, scene.start);
        clearNavigation();
        scrollTo({top: edge + direction * innerHeight * .15, behavior: "instant"});
        return;
      }

      const start = scrollY;
      const destination = Math.round(scene.start + target / lastScene * scene.travel);
      if (Math.abs(destination - start) <= 1) return;
      const position = (start - scene.start) / scene.travel * lastScene;
      const betweenChartAndCount = Math.min(position, target) >= countScene - 1.01 &&
        Math.max(position, target) <= countScene + .01;
      const fullDuration = betweenChartAndCount ? 2900 : duration;
      const stepDuration = reversing
        ? Math.max(180, fullDuration * clamp(Math.abs(destination - start) / (scene.travel / lastScene)))
        : fullDuration;
      const transition = {
        expected: start, frame: 0, direction, target, turn: 0,
        clock: {elapsed: 0, at: performance.now(), from: 1, to: 1},
      };
      animation = transition;

      function advance(now) {
        const current = geometry();
        if (Math.abs(scrollY - transition.expected) > 2 || !current) {
          clearNavigation();
          return;
        }
        const {elapsed, pace} = timeAt(transition, now);
        const fraction = clamp(elapsed / stepDuration);
        scrollTo({top: mix(start, destination, smooth(fraction)), behavior: "instant"});
        transition.expected = scrollY;

        if (transition.turn && (pace === 0 || fraction === 1)) {
          animation = undefined;
          stepToScene(current, target + transition.turn, transition.turn, true);
        } else if (fraction < 1) {
          transition.frame = requestAnimationFrame(advance);
        } else {
          animation = undefined;
          if (queuedDirection) pauseAtScene(target, direction);
        }
      }

      transition.frame = requestAnimationFrame(advance);
    }

    function pauseAtScene(target, direction) {
      const expected = scrollY;
      const timer = setTimeout(() => {
        const scene = geometry();
        if (!scene || Math.abs(scrollY - expected) > 2) {
          clearNavigation();
          return;
        }
        const next = queuedDirection;
        pause = undefined;
        queuedDirection = 0;
        stepToScene(scene, target + next, next);
      }, scenePause);
      pause = {timer, target, direction};
    }

    function navigate(delta, source) {
      const scene = geometry();
      if (!scene) return false;

      const {start, travel, end} = scene;
      const direction = Math.sign(delta);
      const y = scrollY;
      const crossingStart = y < start - 1 && direction > 0 && y + delta >= start - 1;
      const crossingEnd = y > end + 1 && direction < 0 && y + delta <= end + 1;
      const inside = y >= start - 1 && y <= end + 1;
      if (!animation && !pause && !inside && !crossingStart && !crossingEnd) return false;

      if (!animation && !pause && inside && (direction > 0 ? y >= end - 1 : y <= start + 1)) {
        recent = [];
        return false;
      }

      if (source === "wheel" || source === "touch") {
        const now = performance.now();
        recent = recent.filter(gesture =>
          gesture.at >= now - gestureWindow && gesture.direction === direction && gesture.source === source
        );
        recent.push({at: now, direction, source});
        if (recent.length >= 3) {
          clearNavigation();
          scrollTo({top: direction > 0 ? end + 2 : start - 2, behavior: "instant"});
          return "skip";
        }
      } else if (source === "key") {
        recent = [];
      }

      if (animation) {
        if (direction === animation.direction) {
          animation.turn = 0;
          queuedDirection = direction;
          changePace(animation, 2);
        } else if (animation.turn === direction) {
          queuedDirection = direction;
        } else {
          queuedDirection = 0;
          animation.turn = direction;
          changePace(animation, 0);
        }
        return true;
      }

      if (pause) {
        if (direction !== pause.direction) {
          const target = pause.target + direction;
          clearTimeout(pause.timer);
          pause = undefined;
          queuedDirection = 0;
          stepToScene(scene, target, direction);
        }
        return true;
      }

      const position = clamp((y - start) / travel) * lastScene;
      const nearest = Math.round(position);
      const atStop = Math.abs(y - (start + nearest / lastScene * travel)) <= 1;
      let target;
      if (crossingStart || crossingEnd) target = crossingStart ? 0 : lastScene;
      else if (atStop) target = nearest + direction;
      else target = direction > 0 ? Math.ceil(position) : Math.floor(position);

      stepToScene(scene, target, direction);
      return true;
    }

    function continuedWheel(gesture, now, distance) {
      // Compare two short windows to distinguish sustained input from fading inertia.
      gesture.samples.push({at: now, distance});
      gesture.samples = gesture.samples.filter(sample => now - sample.at <= 360);
      const age = now - gesture.began;
      if (animation || pause || age < 950) return false;

      let earlier = 0, latest = 0;
      let earlierCount = 0, latestCount = 0;
      for (const sample of gesture.samples) {
        if (now - sample.at > 180) {
          earlier += sample.distance;
          earlierCount++;
        } else {
          latest += sample.distance;
          latestCount++;
        }
      }
      const minimumDistance = age < 1700 ? 32 : 12;
      // The windows can contain different numbers of wheel events.
      return earlierCount > 0 && latest >= minimumDistance &&
        latest / latestCount >= .92 * earlier / earlierCount;
    }

    addEventListener("wheel", event => {
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey || !event.cancelable ||
          Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const now = event.timeStamp;
      if (now - wheelTime >= wheelPause) wheelGesture = undefined;
      wheelTime = now;

      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
      const delta = event.deltaY * unit;
      const direction = Math.sign(delta);
      const distance = Math.abs(delta);
      let source = "wheel";

      if (wheelGesture) {
        if (wheelGesture.direction !== direction) {
          wheelGesture.reverseDistance += distance;
          if (wheelGesture.reverseDistance < 12) {
            event.preventDefault();
            return;
          }
        } else {
          wheelGesture.reverseDistance = 0;
          if (!continuedWheel(wheelGesture, now, distance)) {
            event.preventDefault();
            return;
          }
          // Continuous scrolling can advance again without counting toward the three-gesture exit.
          source = "wheel-held";
        }
        wheelGesture = undefined;
      }

      const result = navigate(delta, source);
      if (result) {
        if (result !== "skip") {
          wheelGesture = {direction, began: now, reverseDistance: 0, samples: [{at: now, distance}]};
        }
        event.preventDefault();
      }
    }, {passive: false});

    const keys = new Map([
      ["ArrowDown", 40], ["ArrowUp", -40], ["PageDown", .875], ["PageUp", -.875], [" ", .875],
    ]);
    addEventListener("keydown", event => {
      if (event.key === "Home" || event.key === "End") {
        clearNavigation();
        return;
      }
      if (!keys.has(event.key) || event.defaultPrevented || event.ctrlKey || event.metaKey ||
          event.altKey || event.target.closest?.(editable) ||
          (event.key === " " && event.target.closest?.("button, a, [role='button']"))) return;

      let delta = keys.get(event.key);
      if (Math.abs(delta) < 1) delta *= innerHeight;
      if (event.key === " " && event.shiftKey) delta = -delta;
      if (event.repeat) {
        const scene = geometry();
        if (scene && scrollY >= scene.start - 1 && scrollY <= scene.end + 1) event.preventDefault();
      } else if (navigate(delta, "key")) {
        event.preventDefault();
      }
    });

    addEventListener("touchstart", event => {
      if (event.touches.length !== 1) {
        clearNavigation();
        return;
      }
      const {clientX, clientY} = event.touches[0];
      touch = {x: clientX, y: clientY, claimed: false};
    }, {passive: true});
    addEventListener("touchmove", event => {
      if (!touch || event.touches.length !== 1 || !event.cancelable) return;
      if (touch.claimed) {
        event.preventDefault();
        return;
      }
      const {clientX, clientY} = event.touches[0];
      const delta = touch.y - clientY;
      if (Math.abs(delta) < 6 || Math.abs(delta) <= Math.abs(touch.x - clientX)) return;

      const gesture = touch;
      const result = navigate(delta, "touch");
      if (result) {
        gesture.claimed = true;
        touch = gesture;
        event.preventDefault();
      }
    }, {passive: false});
    function releaseTouch() { touch = undefined; }
    addEventListener("touchend", releaseTouch, {passive: true});
    addEventListener("touchcancel", releaseTouch, {passive: true});
    addEventListener("pointerdown", event => {
      if (event.pointerType !== "touch") clearNavigation();
    });
    addEventListener("resize", clearNavigation);
    staticLayout.addEventListener("change", clearNavigation);
  }

  installDistanceNavigation();
  const romaAnchor=roma.querySelector('.distance-roma-anchor');
  let finalHub=null;
  function measureFinalHub(){
    const a=romaAnchor.getBoundingClientRect(), b=pin.getBoundingClientRect();
    return {x:a.left-b.left+a.width/2,y:a.top-b.top+a.height/2,w:a.width};
  }
  const make=(tag,attrs={},text)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e};
  const attr=(e,attrs)=>{for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v)};
  const show=(el,o)=>{el.style.opacity=clamp(o);el.style.visibility=o>.005?'visible':'hidden';el.style.pointerEvents=o>.95?'auto':'none';};
  const defs=make('defs');
  const clip=make('clipPath',{id:'distance-clip'}), clipRect=make('rect');clip.append(clipRect);defs.append(clip);plot.append(defs);
  const grid=make('g'), bars=make('g',{'clip-path':'url(#distance-clip)'}), labels=make('g');plot.append(grid,bars,labels);
  const ticks=Array.from({length:5},()=>{const l=make('line',{stroke:'#d6d1c6','stroke-width':.8,'stroke-dasharray':'3 5'}), t=make('text',{'text-anchor':'end',fill:'#625d52'});grid.append(l,t);return {l,t}});
  const axisX=make('line',{stroke:'#918a7c','stroke-width':1}),axisY=make('line',{stroke:'#918a7c','stroke-width':1});labels.append(axisX,axisY);
  const xTitle=make('text',{'text-anchor':'middle',fill:'#625d52'},'Количество фильмов'), yTitle=make('text',{'text-anchor':'middle',fill:'#625d52'},'Доля всех пар');labels.append(xTitle,yTitle);
  const strip=counts.map((v,i)=>{const g=make('g'), r=make('rect',{fill:i===5?'#8f763f':'#b29a60'}), perf=make('path',{fill:'var(--paper)'}), value=make('text',{'text-anchor':'middle',class:'distance-value'}), lab=make('text',{'text-anchor':'middle',class:'distance-axis-label'},String(i+1));g.append(r,perf,value);bars.append(g);labels.append(lab);return {g,r,perf,value,lab}});
  const links=Array.from({length:17},()=>{const a=make('path',{fill:'none',stroke:'#af985f','stroke-width':'1.1',pathLength:1}), b=make('path',{fill:'none',stroke:'#af985f','stroke-width':'1.1',pathLength:1});lines.append(a,b);return {a,b}});
  const percentages = counts.map((count, index) => (100 * count / total).toLocaleString("ru-RU", {
    maximumFractionDigits: index === counts.length - 1 ? 4 : 2,
    minimumFractionDigits: index === counts.length - 1 ? 4 : 0,
  }) + "%");
  let W=0,H=0,frame=0,lastD=-1,lastE=-1,numberFont=0;
  function chartRender(p, revealCount = 0){
    const w=chart.clientWidth||Math.min(W,1000), h=chart.clientHeight||Math.min(H*.72,540), mobile=w<520;
    attr(plot,{viewBox:`0 0 ${w} ${h}`,width:w,height:h});
    const l=mobile?62:86,r=w-12,top=38,base=h-65,ph=base-top,pw=r-l;
    const z1=phase(p,0,.23),z2=phase(p,.25,.348), domain=300000*Math.exp(Math.log(12500/300000)*z1+Math.log(22/12500)*z2), left=3*z1+2*z2,span=6-3*z1-2*z2;
    attr(clipRect,{x:l,y:top-23,width:pw,height:ph+23});
    const unit=domain/total*100;for(let i=0;i<5;i++){const y=base-i/4*ph;const t=ticks[i];attr(t.l,{x1:l,x2:r,y1:y,y2:y});attr(t.t,{x:l-9,y:y+4,'font-size':mobile?9:12});t.t.textContent=(unit*i/4).toLocaleString('ru-RU',{maximumFractionDigits:z2>.7?4:z1>.5?2:1})+'%';}
    attr(axisX,{x1:l,x2:r,y1:base,y2:base});attr(axisY,{x1:l,x2:l,y1:top,y2:base});attr(xTitle,{x:(l+r)/2,y:h-7,'font-size':mobile?11:14});attr(yTitle,{transform:`translate(${mobile?12:17} ${(base+top)/2}) rotate(-90)`,'font-size':mobile?11:14});
    const labelSize = mobile ? 11 : 18;
    const xLabelSize = mobile ? 15 : 19;
    const focusOnLast = phase(p, .245, .318);
    let lastX = 0, lastY = 0;
    strip.forEach((column, index) => {
      const last = index === strip.length - 1;
      const x = l + (index + .5 - left) / span * pw;
      const width = Math.min(pw / span * .58, mobile ? 104 : 170);
      const height = counts[index] / domain * ph;
      const y = base - height;
      const opacity = last ? 1 : 1 - focusOnLast;
      attr(column.g, {opacity});
      attr(column.r, {x: x - width / 2, y, width, height});
      const hole = Math.max(2, width * .075), step = hole * 2.7;
      let perforations = "";
      for (let j = base - hole * 1.6; j > Math.max(top - 24, y + hole * .6); j -= step) {
        perforations += `M${x-width/2+hole*.8} ${j}h${hole}v${hole}h-${hole}z M${x+width/2-hole*1.8} ${j}h${hole}v${hole}h-${hole}z `;
      }
      attr(column.perf, {d: perforations});
      const baseline = y - 9;
      attr(column.value, {
        x, y: baseline - (last ? revealCount * 6 : 0), "font-size": labelSize,
        opacity: last ? 1 - revealCount : 1,
      });
      column.value.textContent = percentages[index];
      attr(column.lab, {x, y: base + 26, "font-size": xLabelSize, opacity: x > l && x < r ? opacity : 0});
      if (last) {
        lastX = x;
        lastY = baseline - labelSize * .35;
      }
    });
    return {x: (W - w) / 2 + lastX, y: (H - h) / 2 + lastY, labelSize};
  }
  function renderDistance(p){
    const sizeChanged=W!==pin.clientWidth||H!==pin.clientHeight; W=pin.clientWidth;H=pin.clientHeight;if(!W||!H)return;
    const mobile=W<700, staticMode=reduced.matches||window.innerHeight<400;
    if(staticMode){chartRender(0);return;}
    if(sizeChanged||!finalHub)finalHub=measureFinalHub();
    if(sizeChanged||!numberFont)numberFont=parseFloat(getComputedStyle(num).fontSize);

    // Replace the percentage above the last bar, then carry that same count to the center.
    const revealCount = phase(p, .282, .315);
    const lift = phase(p, .338, .419);
    const pos = chartRender(p, revealCount);
    const split=phase(p,.425,.55), pan=phase(p,.51,.64), converge=phase(p,.64,.765), clear=phase(p,.765,.85), story=phase(p,.85,1);
    show(chart, 1 - phase(p, .348, .421));
    const ny = mix(pos.y, mix(H*.39,H*.14,split), lift), nx = mix(pos.x, W*.5, lift);
    const scale = mix(pos.labelSize / numberFont, 1, lift);
    num.style.transform = `translate(${nx}px,${ny}px) scale(${scale}) translate(-50%,-50%)`;
    show(num, revealCount * (1 - phase(p, .69, .745)));
    show(message,phase(p,.39,.425)*(1-phase(p,.48,.54)));message.style.top=`${mix(53,25,split)}%`;
    const cardW=mobile?70:Math.min(100,(W-32)/17*.82), gap=mobile?10:Math.max(3,((W-24)-cardW*17)/16), rw=cardW*17+gap*16;
    const rowY=H*.37, cardH=cardW*1.25, rowScale=mobile?mix(1,Math.min(1,(W-12)/rw),phase(p,.60,.66)):1;
    const panX=mobile?mix(6,W-rw-6,pan): (W-rw)/2, rowX=mix(panX,(W-rw*rowScale)/2,phase(p,.60,.66));
    row.style.width=`${rw}px`;row.style.gridTemplateColumns=`repeat(17,${cardW}px)`;row.style.gap=`${gap}px`;row.style.transform=`translate(${rowX}px,${rowY}px) scale(${rowScale})`;show(row,split*(1-clear));
    attr(lines,{viewBox:`0 0 ${W} ${H}`});show(lines,split*(1-clear));
    const hubY=mix(mix(H*(mobile?.75:.71),H*.44,clear),finalHub.y,story),hubX=mix(W*.5,finalHub.x,story),hw=mix(mobile?W*.34:Math.min(260,W*.21),finalHub.w,story);
    hub.style.width=`${hw}px`;hub.style.setProperty("--roma-progress",story);hub.style.transform=`translate(${hubX}px,${hubY}px) translate(-50%,-50%)`;show(hub,phase(p,.69,.76));
    links.forEach(({a,b},i)=>{const x=rowX+(i*(cardW+gap)+cardW/2)*rowScale, fromY=rowY, toY=rowY+(cardH+44)*rowScale;const d1=`M${nx} ${ny+35} C${nx} ${ny+72} ${x} ${fromY-40} ${x} ${fromY}`;const endY=hubY-hw*.625;const d2=`M${x} ${toY} C${x} ${toY+45} ${W*.5} ${endY-40} ${W*.5} ${endY}`;attr(a,{d:d1,'stroke-dasharray':1,'stroke-dashoffset':1-split,opacity:1-converge*.8});attr(b,{d:d2,'stroke-dasharray':1,'stroke-dashoffset':1-converge});});
    show(discovery,phase(p,.745,.765)*(1-phase(p,.85,.94)));show(note,phase(p,.62,.68)*(1-phase(p,.78,.83)));
    roma.style.setProperty("--roma-enter",`${(1-story)*Math.min(85,W*.15)}px`);show(roma,story);
  }
  const ex=$('exception-sequence'), ep=$('exception-pin'), cards=[...ex.querySelectorAll('.exception-entry')], manual=cards.map(()=>false), lateManual=cards.map(()=>null);let epProgress=0;
  const flipButtons=cards.map(c=>c.querySelector('.exception-flip'));
  function setCard(i,p){const c=cards[i],button=flipButtons[i],old=c.dataset.side,side=p>=.5?'film':'bio';c.style.setProperty('--turn',`${p*180}deg`);c.style.setProperty('--front',1-phase(p,.22,.52));c.style.setProperty('--back',phase(p,.48,.78));if(old!==side){c.dataset.side=side;button.setAttribute('aria-pressed',String(side==='film'));c.querySelector('.flip-bio').setAttribute('aria-hidden',String(side!=='bio'));c.querySelector('.flip-film').setAttribute('aria-hidden',String(side!=='film'));}}
  function renderExceptions(p){if(p<.79&&epProgress>=.79)lateManual.fill(null);epProgress=p;const bg=phase(p,.25,.85),auto=phase(p,.33,.79);ep.style.setProperty('--scene-progress',bg);ep.style.backgroundColor=`rgb(${[23,23,23].map(x=>Math.round(mix(x,247,bg))).join(',')})`;ep.style.color=bg<.43?'#f7f7f7':'#111111';ep.style.setProperty('--scene-gold',bg<.43?'#c8b17a':'#806632');cards.forEach((c,i)=>setCard(i,p>=.79&&lateManual[i]!==null?Number(lateManual[i]):manual[i]?1:auto));}
  flipButtons.forEach((btn,i)=>btn.addEventListener('click',()=>{if(epProgress>=.79)lateManual[i]=cards[i].dataset.side!=="film";else manual[i]=!manual[i];cards[i].classList.add('manual-turn');renderExceptions(epProgress);setTimeout(()=>cards[i].classList.remove('manual-turn'),650);}));
  function progress(el,stage){const rect=el.getBoundingClientRect();return clamp(-rect.top/Math.max(1,el.offsetHeight-stage.offsetHeight));}
  function update(){frame=0;const r=section.getBoundingClientRect(), e=ex.getBoundingClientRect();if(section.offsetHeight&&r.top<innerHeight*1.2&&r.bottom>-innerHeight*.2){const p=distanceProgress(progress(section,pin));if(p!==lastD||W!==pin.clientWidth||H!==pin.clientHeight){renderDistance(p);lastD=p;}}if(ex.offsetHeight&&e.top<innerHeight*1.2&&e.bottom>-innerHeight*.2){const p=progress(ex,ep);if(p!==lastE){if(p<.02&&lastE>.8){manual.fill(false);lateManual.fill(null);}renderExceptions(p);lastE=p;}}}
  function schedule(){if(!frame)frame=requestAnimationFrame(update)}
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',()=>{finalHub=null;lastD=lastE=-1;schedule()});reduced.addEventListener('change',()=>{lastD=lastE=-1;schedule()});
  // The main story is initially display:none. ResizeObserver starts the scene when unlocked.
  if('ResizeObserver' in window)new ResizeObserver(()=>{finalHub=null;lastD=lastE=-1;schedule()}).observe(pin);
  if(document.fonts?.ready)document.fonts.ready.then(()=>{finalHub=null;lastD=-1;schedule()});
  renderExceptions(0);schedule();
  for(const im of document.querySelectorAll('[data-optional-image]')){const fail=()=>{if(im.dataset.fallbackSrc){const fallback=im.dataset.fallbackSrc;delete im.dataset.fallbackSrc;im.src=fallback;im.addEventListener('error',()=>{im.hidden=true},{once:true});}else im.hidden=true;};im.addEventListener('error',fail,{once:true});if(im.complete&&!im.naturalWidth)fail();}
  // Network artwork in the introduction uses authentic co-credit pairs from the source graph.
  window.addOpeningConstellation=function(graph){const root=$('opening-statement');if(root.querySelector('svg'))return;const ns='http://www.w3.org/2000/svg';const make=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};const svg=make('svg',{viewBox:'0 0 1200 800',preserveAspectRatio:'xMidYMid slice',class:'opening-constellation','aria-hidden':'true'});let pos=0;const slots=[[75,130],[950,130],[90,570],[980,580]];for(const [x,y] of slots){const f=graph.films.find((f,i)=>i>pos&&f.cast.length>=4);if(!f)continue;pos=graph.films.indexOf(f)+19;const pts=f.cast.slice(0,5).map((id,j)=>({x:x+j*36,y:y+(j%2?34:-14)+(j%3)*9,id}));for(let j=1;j<pts.length;j++)svg.append(make('line',{x1:pts[j-1].x,y1:pts[j-1].y,x2:pts[j].x,y2:pts[j].y,stroke:'#c8b17a','stroke-width':'.9'}));for(const q of pts)svg.append(make('circle',{cx:q.x,cy:q.y,r:2.4,fill:'#c8b17a'}));}root.prepend(svg);};
  // Postpone external posters until the visitor approaches them.
  const posters=[...document.querySelectorAll('[data-extra-poster]')];const load=e=>{if(e.dataset.loaded)return;e.dataset.loaded='1';ActorMedia.poster(e,e.dataset.extraPoster)};if('IntersectionObserver' in window){const obs=new IntersectionObserver(entries=>{for(const r of entries){if(r.isIntersecting){load(r.target);obs.unobserve(r.target)}}},{rootMargin:'500px'});posters.forEach(e=>obs.observe(e));}else posters.forEach(load);
})();
