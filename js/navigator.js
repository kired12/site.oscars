"use strict";

const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat("ru");
const percent = new Intl.NumberFormat("ru", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const normal = value => value.toLocaleLowerCase("ru").replace(/ё/g, "е")
  .normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function ending(n, forms) {
  const last = n % 10, lastTwo = n % 100;
  const form = lastTwo >= 11 && lastTwo <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2;
  return `${number.format(n)} ${forms[form]}`;
}

const stepsText = n => ending(n, ["шаг", "шага", "шагов"]);
const yearsText = n => ending(n, ["год", "года", "лет"]);
const filmsText = n => ending(n, ["фильм", "фильма", "фильмов"]);

const actorLabels = {
  nm0000001: "Фред Астер", nm0000008: "Марлон Брандо", nm0000010: "Джеймс Кэгни",
  nm0000012: "Бетт Дейвис", nm0000020: "Генри Фонда", nm0000022: "Кларк Гейбл",
  nm0000030: "Одри Хепбёрн", nm0000031: "Кэтрин Хепбёрн", nm0000335: "Гленн Клоуз",
  nm0000059: "Лоренс Оливье", nm0000071: "Джеймс Стюарт",
  nm0000072: "Элизабет Тейлор", nm0000078: "Джон Уэйн", nm0000093: "Брэд Питт",
  nm0000110: "Кеннет Брана", nm0000134: "Роберт Де Ниро", nm0000138: "Леонардо Ди Каприо",
  nm0000146: "Рэйф Файнс", nm0000148: "Харрисон Форд", nm0000151: "Морган Фримен",
  nm0000158: "Том Хэнкс", nm0000197: "Джек Николсон", nm0000209: "Тим Роббинс",
  nm0000210: "Джулия Робертс", nm0000243: "Дензел Вашингтон", nm0000257: "Алан Алда",
  nm0000404: "Джейн Фонда", nm0000658: "Мерил Стрип", nm0000701: "Кейт Уинслет",
  nm0000706: "Мишель Йео", nm0000849: "Хавьер Бардем", nm0000949: "Кейт Бланшетт",
  nm0001076: "Джоан Кроуфорд", nm0001590: "Чезз Пальминтери", nm0001627: "Сидни Пуатье",
  nm0001800: "Рип Торн", nm0001804: "Стэнли Туччи", nm0002048: "Мелвин Дуглас",
  nm0004266: "Энн Хэтэуэй", nm0205626: "Виола Дэвис", nm0267812: "Вера Фармига",
  nm0310980: "Джанет Гейнор", nm0364455: "Барбара Харрис", nm0609944: "Вагнер Моура",
  nm0702841: "Ке Хюи Куан", nm0753314: "Марк Райлэнс", nm0790454: "Норма Ширер",
  nm0841797: "Глория Свенсон", nm1289434: "Эмили Блант", nm1297015: "Эмма Стоун",
  nm1469236: "Оливия Колман", nm1519680: "Сирша Ронан", nm1706767: "Джона Хилл",
  nm2225369: "Дженнифер Лоуренс", nm2257207: "Дэниел Калуя", nm3154303: "Тимоти Шаламе",
  nm0000201: "Мишель Пфайффер", nm0000980: "Джим Бродбент",
  nm0330143: "Декстер Гордон", nm0436706: "Ида Каминьска", nm0545376: "Колетт Маршан",
};
const portraits = {
  nm0001076: "crawford-small", nm0004266: "hathaway-small", nm0790454: "shearer",
  nm0002048: "douglas", nm0000658: "streep", nm0000146: "fiennes", nm1519680: "ronan",
  nm0000949: "blanchett", nm0000197: "nicholson", nm0267812: "farmiga",
};

function colorURL(name){
  const key=name.replace(/-small$/, "");
  return window.__LOCAL_COLOR_PORTRAITS__?.[key];
}
function useColor(img, name, slot){
  const url=colorURL(name); if(!url)return;
  const photo=new Image(); photo.referrerPolicy="no-referrer";
  photo.onload=()=>{
    img.closest("picture")?.querySelectorAll("source").forEach(source=>source.remove());
    img.src=url;
    ActorMedia.trackImage(img, slot);
  };
  photo.src=url;
}
for(const img of document.querySelectorAll(".cover-photo img,.reel-portrait-media img,.finale-cast img[data-portrait]")){
  const slot = img.closest(".cover-photo,.reel-portrait-media,.finale-cast figure");
  ActorMedia.trackImage(img, slot);
  const name=img.dataset.portrait || img.getAttribute("src")?.split("/").pop().replace(/\.webp$/,"");
  if(name)useColor(img,name,slot);
}

for (const article of document.querySelectorAll("[data-poster-id]")) {
  ActorMedia.poster(article.querySelector(".poster"), article.dataset.posterId);
}

const releaseFrames = [...document.querySelectorAll("#story > .reel .reel-frame")];
const releaseLinks = [...document.querySelectorAll("#story > .reel .release-ruler a")];
if ("IntersectionObserver" in window) {
  document.documentElement.classList.add("has-route-observer");
  const active = new IntersectionObserver(records => {
    for (const record of records) {
      if (!record.isIntersecting) continue;
      releaseFrames.forEach(frame => frame.classList.toggle("is-current", frame === record.target));
      releaseLinks.forEach(link => {
        if (link.hash === `#${record.target.id}`) link.setAttribute("aria-current", "step");
        else link.removeAttribute("aria-current");
      });
    }
  }, { rootMargin: "-32% 0px -42% 0px" });
  releaseFrames.forEach(frame => active.observe(frame));
}


// A single comparison with the denominator fixed to all directed pairs.
const dots = Array.from({length: 36}, () => el("span", undefined, "reach-dot"));
$("reach-dots").replaceChildren(...dots);
const reachValues = {temporal: 79.12, free: 99.40};
const reachNumber = $("reach-number").firstChild;
const reducedReachMotion = matchMedia("(prefers-reduced-motion: reduce)");
let displayedReach = reachValues.temporal;
let reachTarget = displayedReach;
let reachAnimation;

function drawReach(value) {
  displayedReach = value;
  reachNumber.nodeValue = percent.format(value);
  const filled = value * dots.length / 100;
  dots.forEach((dot, i) => dot.style.setProperty("--fill", 100 * Math.max(0, Math.min(1, filled - i)) + "%"));
}

function updateReach(mode) {
  const target = reachValues[mode];
  reachTarget = target;
  for (const key of Object.keys(reachValues)) {
    $("reach-label-" + key).classList.toggle("reach-label-inactive", key !== mode);
  }
  $("reach-status").textContent = percent.format(target) + "% " + $("reach-label-" + mode).textContent;
  cancelAnimationFrame(reachAnimation);
  const from = displayedReach;
  if (reducedReachMotion.matches || from === target) {
    drawReach(target);
    return;
  }
  const start = performance.now();
  function frame(now) {
    const progress = Math.min(1, (now - start) / 650);
    const eased = progress * progress * (3 - 2 * progress);
    drawReach(progress === 1 ? target : from + (target - from) * eased);
    if (progress < 1) reachAnimation = requestAnimationFrame(frame);
  }
  reachAnimation = requestAnimationFrame(frame);
}
$("reach-mode").addEventListener("change", event => {
  if (event.target.matches('input[type="radio"]:checked')) updateReach(event.target.value);
});
reducedReachMotion.addEventListener("change", () => {
  if (!reducedReachMotion.matches) return;
  cancelAnimationFrame(reachAnimation);
  drawReach(reachTarget);
});
updateReach($("reach-mode").querySelector("input:checked").value);

let personalObserver;
let graph, challenges = [], stories = [], start, target, mode = "free", editing = "start", generation = 0, animationTimer = null, pending = null, searches = 0;
const params = new URLSearchParams(location.search);
let slugs = new Map(), slugById = new Map();
function buildSlugs(){const buckets=new Map();for(const a of graph.actors){let key=a.name.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||a.id;const list=buckets.get(key)||[];list.push(a.id);buckets.set(key,list);}for(const [key,ids] of buckets){for(const id of ids){const slug=ids.length===1?key:key+'-'+id;slugs.set(slug,id);slugById.set(id,slug);}}}
function readRoute(){const parts=location.pathname.split('/').filter(Boolean);if(parts[0]==='route'&&parts.length>=3){const a=slugs.get(parts[1]), b=slugs.get(parts[2]);if(a&&b&&a!==b){params.set('from',a);params.set('to',b);params.set('mode',parts[3]==='chronological'?'temporal':'free');}}}
function lockStory(locked){document.body.classList.toggle('story-locked',locked);for(const node of document.querySelectorAll('main,.finale'))node.inert=locked;if(locked)window.scrollTo(0,0);}
lockStory(true);
function closeSearch(){$("skip-animation").hidden=true;$("search-stage").classList.remove("is-searching");$("chooser").classList.remove("searching");$("search-stage").hidden=true;}
function revealChoice({focus = true} = {}){if(!$('play').classList.contains('intro-pending'))return;$('play').classList.remove('intro-pending');document.body.classList.remove('opening-active');$('opening-statement').setAttribute('aria-hidden','true');$('opening-statement').inert=true;$('chooser').inert=false;$('play').setAttribute('aria-labelledby','scene-title');if(focus)$('find-route').focus({preventScroll:true});}
$("chooser").inert=true;$("intro-continue").onclick=revealChoice;
document.addEventListener("oscars:open-section", event => {
  revealChoice({focus: false});
  if (event.detail) lockStory(false);
});
function resetChoice(){delete $("personal-story").dataset.routePath;if(location.pathname.startsWith("/route/"))history.replaceState(history.state,"","/find");invalidate();$("search-graph").replaceChildren();revealChoice();lockStory(true);}

const preferred = ["nm0000146","nm1519680","nm0001076","nm0004266","nm0000658","nm0000949","nm0000197","nm0000138","nm0000093","nm3154303","nm0000030","nm0000080","nm1297015","nm0000151"];
let namesIndex = {};
let actorForms = {};
const displayName = i=>namesIndex[graph.actors[i].id]?.name || actorLabels[graph.actors[i].id] || graph.actors[i].name;
const mediaURL = name=>window.__OSCARS_MEDIA__?.[name] || `media/catalog/editorial/${name}.webp`;
function actorSources(i){
  const id=graph.actors[i].id, editorial=portraits[id], item=ActorMedia.index(id);
  return [...new Set([editorial&&colorURL(editorial),editorial&&mediaURL(editorial),item?.local,item?.url].filter(Boolean))];
}
function filmSources(f) {
  const item = ActorMedia.film(f.id);
  return ActorMedia.sources(item?.local, item?.url);
}
function exportablePoster(id) {
  const image = document.querySelector(`[data-film-id="${id}"] .poster img`);
  return image?.crossOrigin === "anonymous" && image.complete && image.naturalWidth ? image : null;
}

function tile(i) {
  const id = graph.actors[i].id;
  const editorial = portraits[id];
  const box = el("div", undefined, "portrait-tile");
  ActorMedia.portrait(box, id, editorial && colorURL(editorial), editorial && mediaURL(editorial));
  return box;
}
function pickButton(i, side) {
  const b = el("button",undefined,"pick-button"); b.type="button";
  const form = actorForms[graph.actors[i].id];
  const action = form === "actress" ? "Выбрать другую актрису" : form === "actor" ? "Выбрать другого актёра" : "Выбрать другого участника";
  b.setAttribute("aria-label", `${action}: ${displayName(i)}`);
  const label=el("span",undefined,"pick-label");
  label.innerHTML='<svg class="control-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="7" r="3"/><path d="M3 20v-2a7 7 0 0 1 11-5.7M19 11v8m-4-4h8"/></svg>';
  label.append(el("span", action));
  b.append(tile(i),el("span",displayName(i),"pick-name"),label);
  b.onclick=()=>openPicker(side); return b;
}
function renderPicks() { $("pick-start").replaceChildren(pickButton(start,"start")); $("pick-target").replaceChildren(pickButton(target,"target")); }
function setStatus(text) { $("nav-status").textContent=text; }
function invalidate() {
  personalObserver?.disconnect();personalObserver=null;
  generation++; clearTimeout(animationTimer); pending=null; if(window.cancelCinema)window.cancelCinema();
  closeSearch(); $("personal-story").hidden=false; $("route-placeholder").hidden=false; $("route-editorial").hidden=true; $("route-output").hidden=true; $("route-result").hidden=true;
  $("route-span").hidden=true; $("route-span").replaceChildren(); $("route-chain").hidden=true; $("route-chain").replaceChildren(); $("chooser").classList.remove("has-result","long-result");
  $("route-result").replaceChildren(); $("route-bridge").hidden=true; setStatus("");
}
function syncMode() {
  $("nav-mode").querySelectorAll('input[type="radio"]').forEach(input => { input.checked = input.value === mode; });
}
function setMode(next) {
  if (next === mode) return;
  mode = next;
  resetChoice();
  syncMode();
}
$("nav-mode").addEventListener("change", event => {
  if (event.target.matches('input[type="radio"]:checked')) setMode(event.target.value);
});
function openPicker(side) {
  if(!graph)return; editing=side; $("actor-search").value="";
  $("dialog-title").textContent=side==="start"?"От кого начать?":"Кого найти?";
  renderOptions(""); $("actor-dialog").showModal(); $("actor-search").focus();
}
function renderOptions(query) {
  const key=normal(query), other=editing==="start"?target:start;
  const indices=graph.actors.map((a,i)=>i);
  const all=key ? indices.filter(i=>{
    const actor=graph.actors[i], names=[displayName(i),actor.name,...(namesIndex[actor.id]?.aliases||[])];
    return names.some(name=>normal(name).includes(key));
  }) : [...preferred.map(id=>graph.byId.get(id)).filter(i=>i!==undefined),...indices.sort((a,b)=>displayName(a).localeCompare(displayName(b),"ru"))];
  const matches=[...new Set(all)].filter(i=>i!==other);
  if(key)matches.sort((a,b)=>{const aFirst=normal(displayName(a)).startsWith(key)||normal(graph.actors[a].name).startsWith(key);const bFirst=normal(displayName(b)).startsWith(key)||normal(graph.actors[b].name).startsWith(key);return Number(bFirst)-Number(aFirst)||displayName(a).localeCompare(displayName(b),"ru");});
  const visible=matches.slice(0,48);
  $("actor-search-note").textContent=key?(matches.length?(matches.length>visible.length?"Уточните имя":""):"Совпадений нет. Попробуйте оригинальное написание."):"";
  const list=$("actor-options");
  const option=i=>{
    const a=graph.actors[i], b=el("button",undefined,"actor-option"), label=el("span",displayName(i),"actor-option-name");
    b.type="button"; if(displayName(i)!==a.name)label.append(el("small",a.name));
    b.append(tile(i),label);
    b.onclick=()=>{if(editing==="start")start=i;else target=i;resetChoice();renderPicks();$("actor-dialog").close();$(editing==="start"?"pick-start":"pick-target").querySelector("button").focus({preventScroll:true});}; return b;
  };
  list.replaceChildren(...visible.map(option));
  let offset=visible.length;
  function more(){if(offset>=matches.length)return; const b=el("button","Показать ещё","actor-more");b.type="button";b.onclick=()=>{b.remove();const next=matches.slice(offset,offset+48);offset+=next.length;list.append(...next.map(option));more();};list.append(b);}
  more();
}
$("actor-search").addEventListener("input",e=>renderOptions(e.target.value));
$("dialog-close").onclick=()=>$("actor-dialog").close();
$("actor-dialog").addEventListener("click",e=>{if(e.target===$("actor-dialog")){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}});
function selectRandom(initial=false) {
  const pool = [...challenges.filter(c=>c.free_steps>=2 && !(c.start==='nm0001076'&&c.target==='nm0004266')), ...stories.map(s=>({start:s.from,target:s.to,free_steps:s.films.length}))];
  const choices=pool.filter(c=>graph.byId.has(c.start)&&graph.byId.has(c.target)&&(initial||!(graph.byId.get(c.start)===start&&graph.byId.get(c.target)===target)));
  const valid=choices;
  // The opening favours short, recognizable routes; the later shuffle also surfaces authored long stories.
  const opening=valid.filter(c=>c.free_steps===2 && ActorMedia.index(c.start)?.local && ActorMedia.index(c.target)?.local), list=initial&&opening.length?opening:valid;
  if(!list.length)return false;const shuffled=list.slice();while(shuffled.length){const c=shuffled.splice(Math.floor(Math.random()*shuffled.length),1)[0];const a=graph.byId.get(c.start),b=graph.byId.get(c.target);if(OscarPaths.solve(graph,a,b,mode)?.length){start=a;target=b;return true;}}return false;
}
$("random-pair").onclick=()=>{if(graph&&selectRandom()){resetChoice();renderPicks();const stamp=generation;setTimeout(()=>{if(stamp===generation)findRoute();},matchMedia("(prefers-reduced-motion: reduce)").matches?0:450);}};
function svg(tag, attrs={}, text) { const n=document.createElementNS("http://www.w3.org/2000/svg",tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text!==undefined)n.textContent=text;return n; }
// Show an actual local subgraph surrounding the shortest path, not fake BFS counters.
function renderSearchGraph(route, from, to, instant=false) { if(instant||!route?.length)return 0;const root=svg('svg',{class:'original-cinema','role':'img','aria-label':'Поиск цепочки общих фильмов'});$('search-graph').replaceChildren(root);return cinematicRoute(root,route,from,to,graph,displayName,portraits,mediaURL,colorURL,searches,actorSources); }
function castNode(i) {
  const box=el("div",undefined,"cast-portrait");box.append(tile(i));const a=el("a",displayName(i));a.href=`https://www.imdb.com/name/${graph.actors[i].id}/`;a.target="_blank";a.rel="noopener noreferrer";box.append(a);return box;
}
function routeFrame(move) {
  const f=graph.films[move.film], frame=el("article",undefined,"reel-frame result-frame"), film=el("figure",undefined,"reel-film"), poster=el("div",undefined,"poster");
  film.append(el("span",String(f.year),"reel-year"));
  const title=f.localTitle||f.title;
  if(f.id==="tt0019993")poster.classList.add("poster--wide");
  frame.dataset.filmId = f.id;
  poster.setAttribute("aria-label",title);
  ActorMedia.poster(poster,f.id);
  const caption=el("figcaption"), a=el("a",title);a.href=`https://www.imdb.com/title/${f.id}/`;a.target="_blank";a.rel="noopener noreferrer";const b=el("b");b.append(a);caption.append(b);if(f.localTitle&&f.localTitle!==f.title)caption.append(el("i",f.title));
  film.append(poster,caption);frame.append(film);return frame;
}
function resultLink() {const a=slugById.get(graph.actors[start].id),b=slugById.get(graph.actors[target].id);return new URL(`/route/${a}/${b}${mode==='temporal'?'/chronological':''}`,"https://oscars.kired.media/");}
function setAddress() { try{if(!window.__OSCARS_GRAPH__&&location.protocol!=="file:")history.replaceState(history.state,"",$("personal-story").dataset.routePath=resultLink().pathname);}catch(_){} }
function showResult(route, stamp) {
  if(stamp!==generation)return;
  clearTimeout(animationTimer);window.finishCinema?.();pending=null;closeSearch();
  const output=$("route-result"), chain=$("route-chain"), intro=$("route-editorial"), span=$("route-span");
  output.hidden=false;output.replaceChildren();chain.replaceChildren();intro.replaceChildren();span.replaceChildren();
  $("route-output").hidden=false;$("personal-story").hidden=false;$("route-placeholder").hidden=true;$("personal-story").classList.remove("short-personal");
  chain.hidden=true;intro.hidden=true;span.hidden=true;
  if(!route?.length){const msg=el("div",undefined,"empty-result");msg.append(el("h2","Маршрут не найден"),el("p",mode==="temporal"?"При таком порядке выхода фильмов цепочки нет. Попробуйте разрешить любые годы или выбрать другую пару.":"В исследуемой сети эти актёры не связаны. Попробуйте другую пару."));output.append(msg);}
  else {
    const years=route.map(m=>graph.films[m.film].year),min=Math.min(...years),max=Math.max(...years);
    span.hidden=false;span.className="result-head";
    const heading=el("h2"),gold=el("span",filmsText(route.length)+". ");heading.append(gold,document.createTextNode(yearsText(max-min)+"."));span.append(heading);

    const ids=route.map(m=>graph.films[m.film].id), people=[graph.actors[start].id,...route.map(m=>graph.actors[m.to].id)];
    const story=stories.find(s=>s.from===people[0]&&s.to===people.at(-1)&&s.films.join('|')===ids.join('|')&&s.actors.join('|')===people.join('|'));
    if(story){intro.hidden=false;intro.append(el("p",story.text));}
    chain.hidden=false;
    const strip=el("div",undefined,"short-chain");strip.style.setProperty("--columns",String(route.length*2+1));strip.classList.toggle("long-strip",route.length>3);strip.append(castNode(start));
    route.forEach(move=>{const box=el("div",undefined,"short-film"),frame=routeFrame(move);box.append(frame.querySelector("figure"));box.dataset.filmId=graph.films[move.film].id;strip.append(box,castNode(move.to));});chain.append(strip);chain.classList.add("compact-route");
    const share=el("button","Сохранить карточку","share-trigger");share.type="button";share.onclick=()=>openShare(route);output.append(share);
  }
  const again=el("button","Выбрать другую пару","result-again");again.type="button";again.onclick=()=>{resetChoice();renderPicks();$("random-pair").focus({preventScroll:true});};output.append(again);
  $("chooser").classList.add("has-result");setStatus("");setAddress();lockStory(false);$("route-bridge").hidden=false; $("bridge-title").textContent=route?.length?"Насколько необычна эта связь?":"Насколько редки такие случаи?"; $("bridge-copy").textContent=route?.length?"Между двумя актёрами могут лежать десятилетия. Но сколько ещё таких цепочек скрывается в истории «Оскара»?":"Для выбранной пары маршрут не найден.";
  // Land on the result after the search graph is removed and the story is unlocked.
  requestAnimationFrame(() => {
    if (stamp !== generation) return;
    const result = $("personal-story");
    const heading = result.querySelector("h2");
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    result.scrollIntoView({block: "start", behavior: "instant"});
  });
}
let shareObjectURL;
async function openShare(route){
  const dialog=$("share-dialog"), note=$("share-note"), preview=$("share-preview"), download=$("share-download");
  const href=resultLink().href, stamp=generation;$("share-link").textContent="Копировать ссылку";
  const slot=$("share-preview-slot");
  note.textContent="Готовим изображение…";preview.hidden=true;download.hidden=true;
  ActorMedia.state(slot,"loading");
  if(shareObjectURL){URL.revokeObjectURL(shareObjectURL);shareObjectURL=null;}
  dialog.showModal();
  try{
    const people=[start,...route.map(m=>m.to)].map(i=>({name:displayName(i),sources:ActorMedia.sources(...actorSources(i))}));
    const films=route.map(m=>{const f=graph.films[m.film];return {title:f.localTitle||f.title,year:f.year,image:exportablePoster(f.id),sources:filmSources(f)};});
    const blob=await CinemaCard.make({people,films,mode,href});
    if(stamp!==generation||!dialog.open)return;
    shareObjectURL=URL.createObjectURL(blob);preview.hidden=false;ActorMedia.loadImage(preview,slot,[shareObjectURL]);download.href=shareObjectURL;download.hidden=false;note.textContent="";
  }catch(e){ActorMedia.state(slot,"missing");note.textContent="Не удалось создать изображение. Попробуйте ещё раз.";console.warn(e);}
}
$("share-close").onclick=()=>$("share-dialog").close();
$("share-link").onclick=async()=>{try{await navigator.clipboard.writeText(resultLink().href);$("share-link").textContent="Ссылка скопирована";}catch(_){$("share-note").textContent=resultLink().href;}};
function findRoute() {
  if(!graph)return;resetChoice();const stamp=generation;
  if(start===target){setStatus("Выберите двух разных актёров.");return;}
  $("route-output").hidden=false;setStatus("");$("search-stage").hidden=false;$("chooser").classList.add("searching");
  requestAnimationFrame(()=>{
    if(stamp!==generation)return;
    let route;try{route=OscarPaths.solve(graph,start,target,mode);}catch(err){closeSearch();setStatus("Не удалось построить маршрут. Попробуйте ещё раз.");$("route-output").hidden=true;return;}
    pending={route,stamp};searches++;
    if(!route?.length||matchMedia("(prefers-reduced-motion: reduce)").matches){renderSearchGraph(route,start,target,true);showResult(route,stamp);return;}
    $("search-stage").classList.add("is-searching");$("skip-animation").hidden=false;$("search-caption").textContent="Соединяем через общие фильмы…";
    const duration=renderSearchGraph(route,start,target);
    animationTimer=setTimeout(()=>{if(stamp===generation)showResult(route,stamp);},duration+50);
  });
}
$("find-route").onclick=findRoute;
$("skip-animation").onclick=()=>{if(pending)showResult(pending.route,pending.stamp);};
async function init() {
  try {
    const forms = fetch("data/editorial/actor-forms.json").then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const storyData=fetch("data/editorial/stories.json").then(r=>r.ok?r.json():[]).catch(()=>[]);
    let raw=window.__OSCARS_GRAPH__, tasks=window.__OSCARS_CHALLENGES__;
    [raw,tasks,namesIndex]=await Promise.all([raw||fetch("research/oscars-output/graph.json").then(r=>{if(!r.ok)throw Error("graph");return r.json();}),tasks||fetch("research/oscars-output/challenges.json").then(r=>r.ok?r.json():{}).catch(()=>({})),window.__OSCARS_NAMES__||fetch("media/catalog/names.json").then(r=>r.ok?r.json():{}).catch(()=>({}))]);
    [actorForms,,stories] = await Promise.all([forms, window.ActorMedia?.ready,storyData]);
    graph=OscarPaths.createGraph(raw);challenges=tasks?.challenges||[];buildSlugs();readRoute();window.addOpeningConstellation?.(graph);
    const defaultStart=graph.byId.get("nm0000146"),defaultTarget=graph.byId.get("nm1519680");
    start=graph.byId.get(params.get("from"))??defaultStart??0;target=graph.byId.get(params.get("to"))??defaultTarget??1;
    if(start===target)target=target===0?1:0;
    mode=params.get("mode")==="temporal"?"temporal":"free";if(!graph.byId.has(params.get("from"))||!graph.byId.has(params.get("to")))selectRandom(true);syncMode();renderPicks();
    $("find-route").disabled=false;$("random-pair").disabled=!challenges.length;setStatus("");
    const explicit=graph.byId.has(params.get("from"))&&graph.byId.has(params.get("to"));
    // A shared route restores the exact pair and mode; the viewer still starts the story explicitly.
    if(explicit){$("opening-statement").querySelector("p").textContent=`${displayName(start)} и ${displayName(target)}. Посмотрите, какие фильмы их связывают.`;}
  }catch(err){$("search-caption").textContent="Граф недоступен. Исторический маршрут ниже.";setStatus("Для локального просмотра запустите python3 tools/preview.py из каталога проекта.");console.warn(err);}
}
init();

// Keep the existing finale portrait catalog lookup independent of removed editorial episodes.
const finaleImage=document.querySelector('[data-finale-actor]');
if(finaleImage){const slot=finaleImage.closest('figure');ActorMedia.state(slot,'loading');ActorMedia.ready.then(()=>{const item=ActorMedia.index(finaleImage.dataset.finaleActor);ActorMedia.loadImage(finaleImage,slot,ActorMedia.sources(item?.local,item?.url));});}
