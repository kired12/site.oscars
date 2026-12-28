/* One breadth-first traversal of the actor/film graph; circles encode exact hop distance. */
(function(root){
  'use strict';
  function distances(graph,source){
    const dist=new Int16Array(graph.actors.length).fill(-1), seenFilms=new Uint8Array(graph.films.length), q=[source];dist[source]=0;
    for(let i=0;i<q.length;i++){const a=q[i];for(const fi of graph.actors[a].films){if(seenFilms[fi])continue;seenFilms[fi]=1;for(const b of graph.films[fi].cast)if(dist[b]===-1){dist[b]=dist[a]+1;q.push(b);}}}
    return dist;
  }
  if(typeof module!=='undefined'&&module.exports){module.exports={distances};return;}
  const $=id=>document.getElementById(id);
  const E=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const num=new Intl.NumberFormat('ru-RU');
  let observer,lazyObserver, previous;
  function render(graph,source,name,tile,openRoute,target){
    const host=$('orbit-narrative');if(!host)return;
    if(previous?.graph===graph&&previous.source===source&&previous.target===target)return;
    previous={graph,source,target};observer?.disconnect();host.replaceChildren();
    const dist=distances(graph,source),denom=dist.length-1;
    $('circle-title').textContent=name(source)+' и коллеги';
    let path=(window.OscarPaths.solve(graph,source,target,'free')||[]).slice(0,3);
    while(path.length<3){const current=path.at(-1)?.to??source;let next;for(const fi of graph.actors[current].films){const peer=graph.films[fi].cast.find(i=>dist[i]===path.length+1);if(peer!==undefined){next={from:current,to:peer,film:fi};break;}}if(!next)break;path.push(next);}
    if(path.length<3){const end=Array.from(dist.keys()).find(i=>dist[i]===3);if(end!==undefined)path=window.OscarPaths.solve(graph,source,end,'free')||path;}
    
    const levels=[1,2,3].map(d=>Array.from(dist.keys()).filter(i=>dist[i]===d));
    let cumulative=0;
    for(let j=0;j<3;j++){
      const members=levels[j];cumulative+=members.length;
      // Reuse the chosen example when it illustrates the right distance; otherwise choose an actual peer at this level.
      const example=path[j]?.to!==undefined&&dist[path[j].to]===j+1?path[j].to:members.find(i=>ActorMedia.index(graph.actors[i].id)?.local)??members[0];
      const route=example===undefined?[]:window.OscarPaths.solve(graph,source,example,'free')||[];
      const chapter=E('article',undefined,'connection-chapter'),visual=E('div',undefined,'connection-example'),copy=E('div',undefined,'connection-text');
      const move=route.at(-1);
      if(move){
        const film=graph.films[move.film];
        for(const person of [move.from,move.to]){
          const fig=E('figure');fig.append(tile(person),E('figcaption',name(person)));visual.append(fig);
          if(person===move.from){const f=E('figure'),poster=E('div',undefined,'poster');ActorMedia.poster(poster,film.id);f.append(poster,E('figcaption',`${film.localTitle||film.title}, ${film.year}`));visual.append(f);}
        }
        visual.setAttribute('aria-label',`${name(move.from)} — ${film.localTitle||film.title} — ${name(move.to)}`);
      }else{visual.append(tile(source));}
      copy.append(E('strong',j===0?num.format(cumulative):`${num.format(cumulative)} из ${num.format(denom)}`));
      const txt=j===0?`Столько номинантов имеют хотя бы один общий фильм с этим актёром.`:j===1?`Через коллег можно добраться ещё до ${num.format(members.length)} номинантов. Всего для этих связей достаточно двух фильмов.`:`Третий фильм открывает путь ещё к ${num.format(members.length)} номинантам.`;
      copy.append(E('p',txt));
      if(move&&j>0)copy.append(E('p',[name(source),...route.map(m=>name(m.to))].join(' → '),'connection-tail'));
      const meter=E('div',undefined,'connection-meter'),fill=E('i');fill.style.setProperty('--fraction',String(cumulative/denom));meter.append(fill);meter.setAttribute('role','img');meter.setAttribute('aria-label',`${cumulative} из ${denom} номинантов`);copy.append(meter);
      if(j===2){const rest=denom-cumulative,unreachable=Array.from(dist).filter(n=>n<0).length;copy.append(E('p',rest===0?'Так связаны все остальные участники сети.':`${num.format(rest)} человек остаются за пределами трёх фильмов; для ${num.format(unreachable)} из них маршрут не найден.`,'connection-tail'));}
      chapter.append(visual,copy);host.append(chapter);
      if(j===2){
        const ns='http://www.w3.org/2000/svg',S=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e;};
        const figure=E('figure',undefined,'connection-network'),svg=S('svg',{viewBox:'0 0 800 300',role:'img','aria-label':'Фрагмент реальной сети, три уровня удалённости от выбранного актёра'});figure.append(svg,E('figcaption','Фрагмент сети: каждый переход соответствует общему фильму.'));
        let prior=[{id:source,x:42,y:150}],seen=new Set([source]);const lines=S('g',{}),points=S('g',{});svg.append(lines,points);
        const origin=S('circle',{cx:42,cy:150,r:11,fill:'#111'});points.append(origin);
        for(let depth=1;depth<=3;depth++){const next=[];for(const parent of prior){let n=0;for(const fi of graph.actors[parent.id].films){for(const peer of graph.films[fi].cast){if(n>=(depth===1?5:3)||next.length>=36||seen.has(peer)||dist[peer]!==depth)continue;seen.add(peer);next.push({id:peer,parent,film:fi});n++;}if(n>=(depth===1?5:3)||next.length>=36)break;}}
          next.forEach((p,i)=>{p.x=42+depth*235;p.y=24+(i+.5)*252/Math.max(1,next.length);const l=S('path',{d:`M${p.parent.x},${p.parent.y} C${p.parent.x+90},${p.parent.y} ${p.x-90},${p.y} ${p.x},${p.y}`,fill:'none',stroke:'#b29a5e','stroke-width':1,opacity:.65});lines.append(l);const c=S('circle',{cx:p.x,cy:p.y,r:depth===1?5.5:depth===2?4:3,fill:depth===1?'#94773d':'#b29a5e'}),t=S('title',{});t.textContent=`${name(p.id)} · ${graph.films[p.film].localTitle||graph.films[p.film].title}`;c.append(t);points.append(c);});prior=next;}
        chapter.append(figure);
      }
    }
    if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting)entry.target.classList.add('is-visible');}},{threshold:.25});host.querySelectorAll('article').forEach(a=>observer.observe(a));}else host.querySelectorAll('article').forEach(a=>a.classList.add('is-visible'));
  }
  function schedule(...args){lazyObserver?.disconnect();const host=$('circle-network');if(!host)return;if(!('IntersectionObserver' in window)){render(...args);return;}lazyObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){lazyObserver.disconnect();render(...args);}},{rootMargin:'500px 0px'});lazyObserver.observe(host);}
  root.CircleNetwork={render,distances,schedule};
})(globalThis);
