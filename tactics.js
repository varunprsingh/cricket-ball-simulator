(() => {
  'use strict';const E=window.TacticsEngine,$=id=>document.getElementById(id),canvas=$('field');
  const q=new URLSearchParams(location.search),hand=q.get('h')==='left'?'left':'right';
  const inherited={};
  for(const key of ['ball','overs','batHits','batPower'])if(q.has(key))inherited[key]=q.get(key);
  if(Object.keys(inherited).length){
    for(const link of document.querySelectorAll('.lab-tabs a'))if(!link.classList.contains('active')){
      const href=new URL(link.href,location.href);for(const [key,val] of Object.entries(inherited))href.searchParams.set(key,val);link.href=href.href;
    }
  }
  const base=E.formation('attack',hand);
  let state={...base,hand,shotAngle:45,shotDistance:45,selected:1},drag=null,layout=null;
  const maxOver=f=>f==='test'?120:f==='odi'?50:20,clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  if(['test','odi','t20'].includes(q.get('f')))state.format=q.get('f');
  if(q.has('o')&&Number.isFinite(+q.get('o')))state.over=clamp(Math.round(+q.get('o')),1,maxOver(state.format));
  if(q.has('a')&&Number.isFinite(+q.get('a')))state.shotAngle=clamp(+q.get('a'),-180,180);
  if(q.has('d')&&Number.isFinite(+q.get('d')))state.shotDistance=clamp(+q.get('d'),5,80);
  if(q.has('p')){const arr=q.get('p').split(',').map(Number);if(arr.length===18&&arr.every(Number.isFinite))state.fielders=Array.from({length:9},(_,i)=>({id:i+1,...E.clampPoint(arr[i*2],arr[i*2+1])}));}
  function line(ctx,points,color,width=1,dash=[]){if(!points.length)return;ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dash);ctx.lineCap='round';ctx.stroke();ctx.restore();}
  function dot(ctx,x,y,r,fill,stroke){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
  function text(ctx,t,x,y,color='#b2c3ad',size=10,align='center'){ctx.fillStyle=color;ctx.font=`${size}px ui-monospace,Consolas,monospace`;ctx.textAlign=align;ctx.fillText(t,x,y);}
  function draw(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),dpr=Math.min(2,devicePixelRatio||1);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const r=Math.min(w*.43,h*.45),scale=r/E.BOUNDARY,cx=w/2,cy=h/2;
    layout={cx,cy,scale};const p=(x,y)=>[cx+x*scale,cy+y*scale];
    const turf=ctx.createRadialGradient(cx,cy,10,cx,cy,r);turf.addColorStop(0,'#344e34');turf.addColorStop(1,'#263c2b');dot(ctx,cx,cy,r,turf,'#b5c3a1');
    ctx.save();ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.clip();for(let x=-60;x<66;x+=12){ctx.fillStyle=(Math.round(x/12)%2===0?'#ffffff07':'#0000000a');ctx.fillRect(cx+x*scale,cy-r,12*scale,2*r);}ctx.restore();
    // 30-yard capsule: semicircle at each wicket joined by parallel lines.
    const rr=E.RING*scale,hy=E.HALF*scale;ctx.save();ctx.beginPath();ctx.moveTo(cx-rr,cy-hy);ctx.arc(cx,cy-hy,rr,Math.PI,0);ctx.lineTo(cx+rr,cy+hy);ctx.arc(cx,cy+hy,rr,0,Math.PI);ctx.closePath();ctx.setLineDash([4,4]);ctx.strokeStyle='#c4d5b5b0';ctx.lineWidth=1.25;ctx.stroke();ctx.restore();
    // Pitch and crease; bowler and keeper fixed and excluded from movable nine.
    ctx.fillStyle='#aa9368';ctx.fillRect(cx-1.525*scale,cy-hy,3.05*scale,2*hy);
    for(const y of [-E.HALF,E.HALF]){line(ctx,[p(-2.05,y),p(2.05,y)],'#f0e2b8',1.4);for(const x of [-.1,0,.1]){const pt=p(x,y);dot(ctx,pt[0],pt[1],1.5,'#f2edcd');}}
    line(ctx,[p(-2.5,E.CREASE),p(2.5,E.CREASE)],'#decda0',1.3);
    const bowler=p(0,E.HALF+2),keeper=p(0,-E.HALF-4),bat=p(0,-E.HALF+1);
    dot(ctx,bowler[0],bowler[1],7,'#76948b','#cde0d1');text(ctx,'B',bowler[0],bowler[1]+3,'#102119',9);dot(ctx,keeper[0],keeper[1],7,'#76948b','#cde0d1');text(ctx,'WK',keeper[0],keeper[1]+3,'#102119',8);dot(ctx,bat[0],bat[1],4,'#efe1bf');
    const lane=E.shotLane(state.fielders,state.shotAngle,state.shotDistance,state.hand),start=p(lane.start.x,lane.start.y),end=p(lane.end.x,lane.end.y);
    line(ctx,[start,end],'#f07e8775',13);line(ctx,[start,end],'#ff8990',2,[5,3]);dot(ctx,end[0],end[1],4,'#f07e87');
    if(lane.nearest){const n=p(lane.nearest.x,lane.nearest.y),d=Math.hypot(lane.end.x-lane.start.x,lane.end.y-lane.start.y),u=d?lane.nearest.along/d:0,hit=[start[0]+(end[0]-start[0])*u,start[1]+(end[1]-start[1])*u];line(ctx,[n,hit],'#e5b87f9a',1,[3,3]);}
    const fielders=[...state.fielders].sort((a,b)=>Number(a.id===state.selected)-Number(b.id===state.selected));
    for(const f of fielders){
      const [x,y]=p(f.x,f.y),selected=f.id===state.selected;
      const nearest=Math.min(...state.fielders.filter(other=>other.id!==f.id).map(other=>Math.hypot(f.x-other.x,f.y-other.y)*scale));
      const size=clamp(nearest*.43,5.5,9);
      if(selected)dot(ctx,x,y,size+3,'#f7d5a335','#fff2d2');
      dot(ctx,x,y,size,selected?'#f6d298':'#d5b27c','#594935');
      text(ctx,String(f.id),x,y+2.8,'#1f2119',size<7?7:9);
      if(selected){const tx=clamp(x+13,12,w-86);text(ctx,E.namePosition(f,state.hand),tx,clamp(y-13,12,h-8),'#f7d5a3',9,'left');}
    }
    const mobile=w<440;
    text(ctx,state.hand==='right'?'LEG SIDE':'OFF SIDE',mobile?cx-r+4:Math.max(40,cx-r-12),h*.48,'#bacbb2',9,mobile?'left':'right');
    text(ctx,state.hand==='right'?'OFF SIDE':'LEG SIDE',mobile?cx+r-4:Math.min(w-40,cx+r+12),h*.48,'#bacbb2',9,mobile?'right':'left');
    text(ctx,'KEEPER / BEHIND SQUARE',cx,Math.max(11,cy-r-7),'#90a18f',9);text(ctx,'BOWLER / STRAIGHT',cx,Math.min(h-4,cy+r+11),'#90a18f',9);
  }
  function refresh(){
    $('format').value=state.format;$('over').max=maxOver(state.format);state.over=clamp(state.over,1,maxOver(state.format));$('over').value=state.over;$('overValue').value=String(state.over);$('hand').value=state.hand;$('shotAngle').value=state.shotAngle;$('shotDistance').value=state.shotDistance;
    $('shotAngleValue').value=state.shotAngle===0?'Straight':`${Math.abs(state.shotAngle)}° ${state.shotAngle<0?'leg':'off'}`;$('shotDistanceValue').value=`${state.shotDistance} m`;
    const f=state.fielders.find(f=>f.id===state.selected);$('selectedLabel').textContent=`F${f.id} · ${E.namePosition(f,state.hand).toUpperCase()}`;
    $('fielderSelect').replaceChildren(...state.fielders.map(f=>{const op=document.createElement('option');op.value=f.id;op.textContent=`F${f.id} — ${E.namePosition(f,state.hand)}`;return op;}));$('fielderSelect').value=state.selected;
    const inspection=E.inspect(state.fielders,state.format,state.over,state.hand),lane=E.shotLane(state.fielders,state.shotAngle,state.shotDistance,state.hand);
    $('outsideMetric').textContent=`${inspection.outside} / ${Number.isFinite(inspection.limit)?inspection.limit:'—'}`;$('legMetric').textContent=String(inspection.legCount);$('behindMetric').textContent=`${inspection.behind} / 2`;$('gapMetric').textContent=lane.nearest?`${lane.nearest.distance.toFixed(1)} m`:'—';
    $('legalBadge').textContent=inspection.valid?'CHECKS PASS':'RESTRICTION ISSUE';$('legalBadge').className='regime-badge'+(inspection.valid?'':' reverse');
    const warnings=$('fieldWarnings');warnings.className='field-warnings'+(inspection.valid?'':' invalid');warnings.replaceChildren();
    if(inspection.valid)warnings.textContent=`Placement checks pass · Nearest to lane: F${lane.nearest?.id??'—'}${lane.boundary?' · Geometric boundary crossing':''}.`;
    else{const ul=document.createElement('ul');for(const warning of inspection.warnings){const li=document.createElement('li');li.textContent=warning;ul.append(li);}warnings.append(ul);}
    for(const button of document.querySelectorAll('[data-field]')){
      const preset=E.formation(button.dataset.field,state.hand);
      button.setAttribute('aria-pressed',String(preset.format===state.format&&preset.over===state.over&&preset.fielders.every((f,i)=>Math.hypot(f.x-state.fielders[i].x,f.y-state.fielders[i].y)<.05)));
    }
    draw();
  }
  function applyFormation(key){const f=E.formation(key,state.hand);state={...state,...f,selected:1};refresh();}
  function moveSelected(x,y){const f=state.fielders.find(f=>f.id===state.selected);Object.assign(f,E.clampPoint(x,y));refresh();}
  function nudge(direction){const f=state.fielders.find(f=>f.id===state.selected),m={up:[0,-2],down:[0,2],left:[-2,0],right:[2,0]}[direction];if(m)moveSelected(f.x+m[0],f.y+m[1]);}
  $('format').addEventListener('change',e=>{state.format=e.target.value;refresh();});$('over').addEventListener('input',e=>{state.over=+e.target.value;refresh();});
  $('hand').addEventListener('change',e=>{if(state.hand!==e.target.value){state.hand=e.target.value;state.fielders.forEach(f=>f.x=-f.x);refresh();}});
  for(const id of ['shotAngle','shotDistance'])$(id).addEventListener('input',e=>{state[id]=+e.target.value;refresh();});
  $('fielderSelect').addEventListener('change',e=>{state.selected=+e.target.value;refresh();});
  for(const button of document.querySelectorAll('[data-field]'))button.addEventListener('click',()=>applyFormation(button.dataset.field));
  for(const button of document.querySelectorAll('[data-move]'))button.addEventListener('click',()=>nudge(button.dataset.move));
  $('resetField').addEventListener('click',()=>{state={...E.formation('attack','right'),hand:'right',shotAngle:45,shotDistance:45,selected:1};refresh();});
  $('copyField').addEventListener('click',()=>CherryUI.share($('copyField'),{...inherited,f:state.format,o:String(state.over),h:state.hand,a:String(state.shotAngle),d:String(state.shotDistance),p:state.fielders.flatMap(f=>[f.x.toFixed(1),f.y.toFixed(1)]).join(',')}));
  function world(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left-layout.cx)/layout.scale,y:(e.clientY-r.top-layout.cy)/layout.scale};}
  canvas.addEventListener('pointerdown',e=>{const p=world(e);let nearest=null,d=Infinity;for(const f of state.fielders){const d0=Math.hypot(f.x-p.x,f.y-p.y)*layout.scale;if(d0<d){nearest=f;d=d0;}}if(nearest&&d<22){state.selected=nearest.id;drag={id:e.pointerId};canvas.setPointerCapture(e.pointerId);refresh();}});
  canvas.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){const p=world(e);moveSelected(p.x,p.y);}});for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>drag=null);
  canvas.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();nudge(e.key.slice(5).toLowerCase());}});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(draw).observe(canvas);else addEventListener('resize',draw);refresh();
})();
