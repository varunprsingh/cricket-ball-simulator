(() => {
  'use strict';
  const L=window.LearnEngine,P=window.SwingPhysics,T=window.TacticsEngine,C=P.constants;
  const $=id=>document.getElementById(id),canvas=$('lessonCanvas');
  const query=new URLSearchParams(location.search);
  const COLORS=['#f18b91','#91dddb'];
  const stepNames=['predict','simulate','observe','explain'];
  let lesson=L.get(query.get('lesson')),result=null,selected=null,animation=0,playback=0,playing=false;
  let plot=lesson.view,completed=new Set();
  try{const saved=JSON.parse(localStorage.getItem('cherry-learn-progress-v1')||'[]');if(Array.isArray(saved))completed=new Set(saved.filter(id=>L.lessons.some(l=>l.id===id)));}catch{}
  const $el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
  function progress(){
    $('progressLabel').textContent=completed.size+' / '+L.lessons.length;
    $('progressBar').max=L.lessons.length;$('progressBar').value=completed.size;
    $('progressBar').setAttribute('aria-label',completed.size+' of '+L.lessons.length+' experiments completed');
    for(const op of $('lessonSelect').options){const l=L.get(op.value),i=L.lessons.indexOf(l);op.textContent=(completed.has(op.value)?'✓ ':'')+String(i+1).padStart(2,'0')+' — '+l.title;}
  }
  function steps(index){
    for(const [i,node] of [...document.querySelectorAll('[data-step]')].entries()){
      node.classList.toggle('step-current',i===index);node.classList.toggle('step-done',i<index);
      if(i===index)node.setAttribute('aria-current','step');else node.removeAttribute('aria-current');
      node.querySelector('b').textContent=i<index?'✓':String(i+1);
    }
  }
  function renderMetrics(values=null){
    const metrics=$('metrics');metrics.replaceChildren();
    for(const [i,m] of lesson.metrics.entries()){
      const box=$el('div','lesson-metric');box.append($el('span','',m.label));
      const pair=$el('div','metric-pair');
      for(const key of ['a','b']){const row=$el('div','value-'+key);row.append($el('i','',key.toUpperCase()),$el('strong','',values?values[i][key]:'—'));pair.append(row);}
      box.append(pair);metrics.append(box);
    }
  }
  function resetAnimation(){
    if(animation)cancelAnimationFrame(animation);animation=0;playing=false;playback=0;
  }
  function updateURL(){
    try{const url=new URL(location.href);url.searchParams.set('lesson',lesson.id);history.replaceState(null,'',url);}catch{}
  }
  function setLesson(id){
    resetAnimation();lesson=L.get(id);result=null;selected=null;plot=lesson.view;updateURL();document.querySelector('.learn-main').dataset.phase='predict';
    const i=L.lessons.indexOf(lesson);
    $('lessonSelect').value=lesson.id;$('lessonIndex').textContent=String(i+1).padStart(2,'0')+' / '+String(L.lessons.length).padStart(2,'0');
    $('previous').disabled=i===0;$('next').disabled=i===L.lessons.length-1;
    $('lessonTag').textContent=lesson.tag.toUpperCase();$('lessonTitle').textContent=lesson.title;$('lessonCategory').textContent=lesson.category;
    $('caseA').textContent=lesson.a.label;$('detailA').textContent=lesson.a.detail;
    $('caseB').textContent=lesson.b.label;$('detailB').textContent=lesson.b.detail;
    $('variable').textContent=lesson.variable;$('held').textContent=lesson.held;
    $('mobileA').textContent=lesson.a.label+' · '+lesson.a.detail;$('mobileB').textContent=lesson.b.label+' · '+lesson.b.detail;
    $('mobileHeld').textContent='Held constant: '+lesson.held;
    $('placeholderText').textContent=lesson.kind==='field'?'The two fielding diagrams appear after you run the experiment.':'The two actual trajectories appear after you run the experiment.';
    $('labLinkNote').textContent=lesson.kind==='field'?'Open the identical formation in each match phase.':'Lab links restore settings and re-solve the requested length.';

    $('question').textContent=lesson.question;$('choices').replaceChildren();
    for(const choice of [...lesson.choices,{id:'unsure',label:'Not sure — show me the experiment'}]){
      const label=$el('label','');const input=document.createElement('input');input.type='radio';input.name='prediction';input.value=choice.id;
      input.addEventListener('change',()=>{if(playing||result)return;selected=choice.id;$('runExperiment').disabled=false;});
      label.dataset.choice=choice.id;label.append(input,$el('span','',choice.label));$('choices').append(label);
    }
    $('runExperiment').textContent='Run experiment';$('runExperiment').disabled=true;$('tryAgain').hidden=true;
    $('feedback').hidden=true;$('explanation').hidden=true;$('explainResult').hidden=true;$('explainFromPlot').hidden=false;$('choices').hidden=false;$('method').hidden=false;$('labLinks').hidden=true;
    $('plotPlaceholder').hidden=false;$('plotTime').textContent='Waiting for your prediction';
    $('plotViews').hidden=lesson.kind==='field';
    $('plotCaption').textContent=lesson.kind==='field'?'Field comparison':plot==='top'?'Top view · expanded lateral scale':'Side view';
    for(const button of document.querySelectorAll('[data-plot]'))button.setAttribute('aria-pressed',String(button.dataset.plot===plot));
    canvas.setAttribute('aria-label','Pitch diagram for '+lesson.title+' Run the experiment to reveal the comparison.');
    renderMetrics();steps(0);progress();draw();
  }
  function line(ctx,points,color,width=1,dash=[]){
    if(!points.length)return;ctx.save();ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash(dash);ctx.stroke();ctx.restore();
  }
  function dot(ctx,x,y,r,color,stroke){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke();}
  }
  function label(ctx,text,x,y,color='#b6cab7',size=10,align='left'){ctx.fillStyle=color;ctx.font=size+'px ui-monospace, Consolas, monospace';ctx.textAlign=align;ctx.fillText(text,x,y);}
  function setup(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),dpr=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
    const ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#14231a');g.addColorStop(1,'#294332');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);return{ctx,w,h};
  }
  function drawTrajectory(ctx,w,h){
    const padX=Math.max(28,w*.06),sx=(w-2*padX)/C.pitch;
    const all=result?[...result.a.actual.points,...result.b.actual.points]:[];
    const maxY=Math.max(1.7,...all.map(p=>Math.abs(p.y)+.25));
    const maxZ=Math.max(3,...all.map(p=>p.z+.3));
    const top=plot==='top',sy=top?Math.max(1,h-55)/(2*maxY):Math.max(1,h-48)/maxZ;
    const p=(x,y,z)=>[padX+x*sx,top?h*.5+y*sy:h-30-z*sy];
    if(top){
      const [x1,y1]=p(0,-1.525,0),[x2,y2]=p(C.pitch,1.525,0);
      ctx.fillStyle='#aa936340';ctx.fillRect(x1,y1,x2-x1,y2-y1);ctx.strokeStyle='#bfa87b85';ctx.strokeRect(x1,y1,x2-x1,y2-y1);
      for(const y of [-1,0,1]){line(ctx,[p(0,y,0),p(C.pitch,y,0)],'#b5c5af40',1,y===0?[5,6]:[2,6]);if(y)label(ctx,(y<0?'1m L':'1m R'),3,p(0,y,0)[1]+3,'#a9bcab',8);}
      for(const x of [1.22,C.pitch-1.22])line(ctx,[p(x,-1.525,0),p(x,1.525,0)],'#d9d0a9a0',1);
      label(ctx,'LEFT OF BOWLER',w/2,13,'#9db6a0',9,'center');label(ctx,'RIGHT OF BOWLER',w/2,h-17,'#9db6a0',9,'center');
    }else{
      line(ctx,[p(0,0,0),p(C.pitch,0,0)],'#d0b787',2);
      for(let z=1;z<=Math.floor(maxZ);z++){line(ctx,[p(0,0,z),p(C.pitch,0,z)],'#b7d0b04a',1,[3,6]);label(ctx,z+' m',4,p(0,0,z)[1]+3,'#a8c1aa',9);}
    }
    for(const x of [0,5,10,15,C.pitch])label(ctx,x===C.pitch?'20.12 m':x+' m',p(x,0,0)[0],h-5,'#b5c7b6',9,'center');
    for(const x of [0,C.pitch])for(const y of [-.1,0,.1]){const a=p(x,y,0);if(top)dot(ctx,a[0],a[1],2,'#eee0b6');else line(ctx,[a,p(x,y,.71)],'#e9dbbc',2);}
    if(!result)return;
    const maxT=Math.max(result.a.actual.end.t,result.b.actual.end.t);
    for(const [i,r] of [result.a,result.b].entries()){
      const tr=r.actual,clock=Math.min(tr.end.t,maxT*playback),point=P.atTime(tr.points,clock);
      const path=tr.points.filter(q=>q.t<=clock).map(q=>p(q.x,q.y,q.z));path.push(p(point.x,point.y,point.z));
      const color=COLORS[i];line(ctx,path,color,2.6,i?[5,3]:[]);
      const q=p(point.x,point.y,point.z);dot(ctx,q[0],q[1],5,color,'#fff2c4');
      if(tr.bounce&&clock>=tr.bounce.t){const bp=p(tr.bounce.x,tr.bounce.y,tr.bounce.z);dot(ctx,bp[0],bp[1],4,color,'#17251b');label(ctx,(i?'B':'A')+' bounce',bp[0],top?bp[1]+(i?-11:16):bp[1]+(i?-10:16),color,8,'center');}
    }
    if(playback>=1){label(ctx,'BATTER',Math.min(w-4,p(C.batterX,0,0)[0]),top?24:17,'#f3dcb0',9,'right');}
  }
  function drawField(ctx,w,h){
    const cases=result?[result.a,result.b]:[null,null],rad=Math.max(20,Math.min(w*.225,h*.40));
    for(let i=0;i<2;i++){
      const cx=w*(i===0?.25:.75),cy=h*.54,scale=rad/T.BOUNDARY,r=T.RING*scale,hy=T.HALF*scale;
      const pos=(x,y)=>[cx+x*scale,cy+y*scale];
      label(ctx,(i?'B · ':'A · ')+(i?lesson.b.label:lesson.a.label),cx,15,COLORS[i],10,'center');
      dot(ctx,cx,cy,rad,'#2a4530','#b8c8a7');
      ctx.save();ctx.beginPath();ctx.moveTo(cx-r,cy-hy);ctx.arc(cx,cy-hy,r,Math.PI,0);ctx.lineTo(cx+r,cy+hy);ctx.arc(cx,cy+hy,r,0,Math.PI);ctx.closePath();ctx.setLineDash([4,4]);ctx.strokeStyle='#b6c9b2';ctx.lineWidth=1.2;ctx.stroke();ctx.restore();
      ctx.fillStyle='#ac9267';ctx.fillRect(cx-1.525*scale,cy-hy,3.05*scale,2*hy);
      dot(ctx,...pos(0,T.HALF+2),3,'#b4c6d6');dot(ctx,...pos(0,-T.HALF-4),3,'#b4c6d6');
      if(cases[i])for(const f of cases[i].fielders){const x=pos(f.x,f.y),outside=!T.insideCircle(f);dot(ctx,x[0],x[1],outside?4:3.2,outside?COLORS[i]:'#c5dab7','#16311c');}
      if(cases[i])label(ctx,cases[i].inspection.outside+' outside / '+cases[i].inspection.limit+' allowed',cx,Math.min(h-7,cy+rad+14),COLORS[i],9,'center');
    }
  }
  function draw(){
    const {ctx,w,h}=setup();if(lesson.kind==='field')drawField(ctx,w,h);else drawTrajectory(ctx,w,h);
  }
  function finish(){
    playing=false;animation=0;playback=1;document.querySelector('.learn-main').dataset.phase='observe';draw();renderMetrics(result.metrics);
    const correct=selected===result.correct,unsure=selected==='unsure';
    for(const lab of $('choices').querySelectorAll('label')){
      lab.classList.toggle('correct',lab.dataset.choice===result.correct);
      lab.classList.toggle('incorrect',lab.dataset.choice===selected&&!correct&&!unsure);
    }
    const feedback=$('feedback');feedback.hidden=false;feedback.className='lesson-feedback'+(correct?'':' neutral');
    feedback.replaceChildren($el('b','',correct?'Prediction confirmed':unsure?'Here is what happened':'The model gives a different result'),$el('span','',result.observation));
    $('method').hidden=true;$('explanation').hidden=true;$('explainResult').hidden=false;$('explainFromPlot').hidden=false;
    $('labLinks').hidden=false;$('openA').href=L.labLink(result,'a');$('openB').href=L.labLink(result,'b');
    $('plotTime').textContent=lesson.kind==='field'?'Observed · same formation, different match phase':'Observed · same release elevation '+result.a.angleDegrees.toFixed(1)+'°';
    $('runExperiment').disabled=false;$('runExperiment').textContent='Replay experiment';$('tryAgain').hidden=false;steps(2);
    canvas.setAttribute('aria-label',lesson.title+' '+result.observation+' '+result.metrics.map(m=>m.label+': A '+m.a+', B '+m.b+'.').join(' '));
  }
  function revealExplanation(fromPlot=false){
    if(!result||playing)return;
    $('explainResult').hidden=true;$('explainFromPlot').hidden=true;$('choices').hidden=true;$('explanation').hidden=false;
    $('concept').textContent=lesson.concept;$('reason').textContent=lesson.explain;$('equation').textContent=lesson.equation;$('takeaway').textContent=lesson.takeaway;
    $('source').href=lesson.source.url;$('source').textContent='Read research / rules ↗';$('source').title=lesson.source.title;$('source').setAttribute('aria-label',lesson.source.title);
    $('nextLesson').disabled=L.lessons.indexOf(lesson)===L.lessons.length-1;$('nextLesson').textContent=$('nextLesson').disabled?'Last experiment reached':'Next experiment →';
    steps(3);document.querySelector('.learn-main').dataset.phase='explain';completed.add(lesson.id);progress();
    try{localStorage.setItem('cherry-learn-progress-v1',JSON.stringify([...completed]));}catch{}
    if(fromPlot)$('explanation').scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function play(){
    if(playing||!selected)return;
    if(!result)result=L.run(lesson.id);
    resetAnimation();playing=true;playback=0;document.querySelector('.learn-main').dataset.phase='simulate';steps(1);$('plotPlaceholder').hidden=true;$('feedback').hidden=true;$('explanation').hidden=true;$('explainResult').hidden=true;$('choices').hidden=false;$('labLinks').hidden=true;$('method').hidden=false;renderMetrics();
    for(const input of $('choices').querySelectorAll('input'))input.disabled=true;
    for(const label of $('choices').querySelectorAll('label'))label.classList.remove('correct','incorrect');
    $('runExperiment').disabled=true;$('runExperiment').textContent='Simulating…';$('tryAgain').hidden=true;
    const duration=lesson.kind==='field'||matchMedia('(prefers-reduced-motion: reduce)').matches?0:2050;
    if(matchMedia('(max-width:620px)').matches)$('lessonCanvas').scrollIntoView({block:'center',behavior:duration?'smooth':'instant'});
    if(duration===0){finish();return;}
    const start=performance.now(),maxT=Math.max(result.a.actual.end.t,result.b.actual.end.t);
    const tick=now=>{
      if(!playing)return;playback=Math.min(1,(now-start)/duration);draw();$('plotTime').textContent='Simulating · '+Math.round(maxT*playback*1000)+' ms of delivery';
      if(playback>=.75)steps(2);
      if(playback<1)animation=requestAnimationFrame(tick);else finish();
    };
    animation=requestAnimationFrame(tick);
  }
  // Populate all lessons once; selection and local progress are independent of navigation.
  for(const l of L.lessons){const op=$el('option','',l.title);op.value=l.id;$('lessonSelect').append(op);}
  $('lessonSelect').addEventListener('change',e=>setLesson(e.target.value));
  function advance(d){const i=L.lessons.indexOf(lesson)+d;if(i>=0&&i<L.lessons.length)setLesson(L.lessons[i].id);}
  $('previous').addEventListener('click',()=>advance(-1));$('next').addEventListener('click',()=>advance(1));$('nextLesson').addEventListener('click',()=>{advance(1);window.scrollTo(0,0);});
  $('runExperiment').addEventListener('click',play);$('tryAgain').addEventListener('click',()=>setLesson(lesson.id));$('explainResult').addEventListener('click',()=>revealExplanation());$('explainFromPlot').addEventListener('click',()=>revealExplanation(true));
  $('shareLesson').addEventListener('click',()=>CherryUI.share($('shareLesson'),{lesson:lesson.id}));
  for(const button of document.querySelectorAll('[data-plot]'))button.addEventListener('click',()=>{plot=button.dataset.plot;for(const b of document.querySelectorAll('[data-plot]'))b.setAttribute('aria-pressed',String(b===button));$('plotCaption').textContent=plot==='top'?'Top view · expanded lateral scale':'Side view';draw();});
  let resizeFrame=0;const resize=()=>{if(resizeFrame)cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(draw);};
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(canvas);else addEventListener('resize',resize);
  setLesson(lesson.id);
})();
