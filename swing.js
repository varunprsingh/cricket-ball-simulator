(() => {
  'use strict';
  const P = window.SwingPhysics, C = P.constants, $ = id => document.getElementById(id);
  const query = new URLSearchParams(window.location.search);
  const inherited = {};
  for (const k of ['lab','ball','overs','batHits','batPower','pace','seam','length','wind','pitch','seamHit','landingAngle','rpm','spinAxis','grip','releaseX','releaseY','releaseZ','aimY','seamEffect']) if (query.has(k)) inherited[k] = query.get(k);
  let state = P.normalize(inherited), result, view = state.lab==='pitch'?'side':state.lab==='spin'?'top':'perspective', animation = null, frame = 0, pinned = null, releaseLayout=null, releaseDrag=null;
  if(['perspective','top','side'].includes(query.get('view')))view=query.get('view');
  const trajectory = $('trajectory'), flow = $('flow');
  const swingPresets = {
    straight: { overs: 0, pace: 125, seam: 0, wind: 0, grip:'upright', spinAxis:'none', rpm:0 },
    new: { overs: 0, pace: 115, seam: 25, wind: 0, grip:'upright', spinAxis:'none', rpm:0 },
    old: { overs: 80, pace: 150, seam: 25, wind: 0, grip:'upright', spinAxis:'none', rpm:0 },
    wind: { overs: 0, pace: 125, seam: 20, wind: 5, grip:'upright', spinAxis:'none', rpm:0 }
  };
  const pitchPresets={hard:{pitch:'hard',seamHit:'leather'},damp:{pitch:'damp',seamHit:'leather'},green:{pitch:'green',seamHit:'seam',landingAngle:40},dusty:{pitch:'dusty',seamHit:'seam',landingAngle:-40}};
  const spinPresets={off:{spinAxis:'offbreak',rpm:1500},leg:{spinAxis:'legbreak',rpm:1800},top:{spinAxis:'top',rpm:1500},googly:{spinAxis:'googly',rpm:1800}};
  const presets=state.lab==='pitch'?pitchPresets:state.lab==='spin'?spinPresets:swingPresets;
  const modes={swing:{number:'02',name:'Swing',heading:'Swing <em>Lab</em>',intro:'Explore conventional and reverse swing, with a no-swing reference.',ref:'Still air · no seam force or spin',labels:['MOVEMENT TO BOUNCE','PACE AT BATTER','REYNOLDS AT RELEASE','RELEASE TO BATTER'],names:['Straight seam','New-ball swing','Old-ball reverse','Crosswind'],model:'Standard air density, selectable seam orientation and stability, illustrative coefficient interpolation, gravity, drag and crosswind. Pitch and seam wear parameters are illustrative and uncalibrated.'},
    pitch:{number:'03',name:'Pitch',heading:'Pitch <em>Lab</em>',intro:'Compare bounce, pace retention and seam deviation with the same release.',ref:'Balanced pitch · leather contact',labels:['HEIGHT AT BATTER','PACE RETAINED AT BOUNCE','POST-BOUNCE TURN','PACE AT BATTER'],names:['Hard / dry','Damp / soft','Grassy seam','Dusty seam'],model:'Illustrative pitch restitution, deformation damping and bounded friction impulse. Seam contact rotates the rebound heading without adding energy; real deviations depend on unknown contact geometry and pitch state.'},
    spin:{number:'04',name:'Spin',heading:'Spin <em>Lab</em>',intro:'Change the rotation axis and RPM. Compare with an otherwise identical non-spinning delivery.',ref:'Same release · zero spin',labels:['DRIFT VS ZERO SPIN','DIP VS ZERO SPIN','TURN AT BOUNCE','HEIGHT AT BATTER'],names:['Off-break','Leg-break','Topspinner','Googly'],model:'Magnus acceleration follows omega × relative air velocity with a bounded illustrative lift coefficient. Tangential contact impulse is limited by friction, using a solid-sphere inertia approximation. Seam swing is off by default; enable it to combine grip and spin. Named deliveries use illustrative release axes, not measured finger or wrist kinematics. No measured pitch or rotation-force curves.'}};
  const mode=modes[state.lab];
  document.title=`Cherry Lab — ${mode.name} Lab`;$('labEyebrow').textContent=`${mode.number} — THE PHYSICS OF ${mode.name.toUpperCase()}`;$('labHeading').innerHTML=mode.heading;$('labIntro').textContent=mode.intro;
  $('referenceLabel').textContent=mode.ref;$('modelExplanation').textContent=mode.model;
  document.querySelector('.swing-stage').setAttribute('aria-label',`${mode.name} trajectory and explanation`);
  trajectory.setAttribute('aria-label',`Ball path on a cricket pitch, ${mode.ref}, bounce marker`);
  flow.setAttribute('aria-label',state.lab==='pitch'?'Illustrative pitch contact and rebound':state.lab==='spin'?'Illustrative spin axis and Magnus force':'Illustrative airflow and wake around cricket ball');
  mode.labels.forEach((v,i)=>$('metric'+(i+1)+'Label').textContent=v);
  for(const el of document.querySelectorAll('[data-mode]'))el.hidden=!el.dataset.mode.split(' ').includes(state.lab);
  $('presetGrid').replaceChildren(...Object.keys(presets).map((key,i)=>{const b=document.createElement('button');b.dataset.preset=key;b.textContent=mode.names[i];return b;}));
  document.querySelector('.learn-link').href='learn.html?lesson='+({swing:'reverse-swing',pitch:'pitch-bounce',spin:'topspin'}[state.lab]);
  const activeLink=$(state.lab+'Link');activeLink.classList.add('active');activeLink.setAttribute('aria-current','page');
  for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));
  const signed = n => n > 0 ? '+' + n : String(n);
  const lateral = n => Math.abs(n) < .5 ? '0 cm' : `${Math.abs(n).toFixed(0)} cm ${n > 0 ? 'R' : 'L'}`;
  function setupCanvas(canvas) {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) { canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr); }
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,w,h); return { ctx,w,h };
  }
  function line(ctx, points, color, width = 1, dashed = []) {
    if (!points.length) return; ctx.save(); ctx.beginPath(); ctx.moveTo(...points[0]); for (const p of points.slice(1)) ctx.lineTo(...p);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash(dashed);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();ctx.restore();
  }
  function polygon(ctx, points, fill, stroke) {
    ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
  }
  function dot(ctx, x,y,r,fill,stroke) {ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}}
  function text(ctx,label,x,y,color='#a9baaa',size=10,align='left'){ctx.fillStyle=color;ctx.font=`${size}px ui-monospace, Consolas, monospace`;ctx.textAlign=align;ctx.fillText(label,x,y);}
  function renderer(w,h) {
    const pad = Math.max(26,w*.065), sx = (w-2*pad)/C.pitch;
    const combined=result.actual.points.concat(pinned?.points??result.reference.points),trajectorySpan = Math.max(1.75,...combined.map(p=>Math.abs(p.y)+.3));
    const zMax=Math.max(3.4,...combined.map(p=>p.z+.35));
    if(view==='top'){
      const sy=Math.max(1,h-72)/(2*trajectorySpan);return { project:(x,y,z)=>[pad+x*sx,h*.5+y*sy], sx, sy, zScale:sy, span:trajectorySpan };
    }
    if(view==='side'){
      const sy=Math.max(1,h-70)/zMax;return { project:(x,y,z)=>[pad+x*sx,h-38-z*sy], sx, sy, zScale:sy, span:zMax };
    }
    const ground=(h*.73), depth=h*.19, lateralScale=Math.min(w*.033,h*.13), zScale=Math.min(h*.205,h*.56/zMax);
    return {project:(x,y,z)=>[pad+x*sx+y*lateralScale*.28,ground-x/C.pitch*depth+y*lateralScale*.65-z*zScale],sx,sy:lateralScale,zScale,span:trajectorySpan};
  }
  function drawTrajectory(progress=1) {
    if (!result) return;
    const {ctx,w,h}=setupCanvas(trajectory), r=renderer(w,h), p=r.project, start=result.actual.points[0];
    const startPixel=p(start.x,start.y,start.z);
    releaseLayout={point:startPixel,sx:r.sx,sy:r.sy,view,x:start.x,y:start.y,z:start.z};
    trajectory.dataset.draggable=String(view!=='perspective');

    const background=ctx.createLinearGradient(0,0,0,h);background.addColorStop(0,'#151f19');background.addColorStop(1,'#263a29');ctx.fillStyle=background;ctx.fillRect(0,0,w,h);
    // Ground and pitch overlays share world coordinates with the trajectory.
    if(view!=='side'){
      for(let y=-3;y<=3;y+=1)line(ctx,[p(0,y,0),p(C.pitch,y,0)],'#87987d19');
      polygon(ctx,[p(0,-1.525,0),p(C.pitch,-1.525,0),p(C.pitch,1.525,0),p(0,1.525,0)],'#a48b643d','#bfa67a85');
      for(const [from,to,fill] of [[1.2,3,'#cda56f26'],[3,5,'#d6bc8420'],[5,8,'#8aa27d30'],[8,10.2,'#cba26b1b']]){
        polygon(ctx,[p(C.pitch-to,-1.525,0),p(C.pitch-from,-1.525,0),p(C.pitch-from,1.525,0),p(C.pitch-to,1.525,0)],fill);
      }
      for(const x of [1.22,C.pitch-1.22])line(ctx,[p(x,-1.525,0),p(x,1.525,0)],'#ded6b6b0',1.5);
      line(ctx,[p(0,0,0),p(C.pitch,0,0)],'#d9d1b36b',1,[5,7]);
      if(Math.abs(state.releaseY)>.05||Math.abs(state.aimY)>.05){
        line(ctx,[p(start.x,start.y,0),p(C.batterX,state.aimY,0)],'#e3b47791',1.3,[3,6]);
        const target=p(C.batterX,state.aimY,0);dot(ctx,target[0],target[1],3,'#e3b477');text(ctx,'AIM',target[0]-6,target[1]+12,'#e3b477',8,'right');
      }
    }else{
      line(ctx,[p(0,0,0),p(C.pitch,0,0)],'#d2b47c',2);
      for(let z=1;z<=Math.floor(r.span);z++){const y=p(0,0,z)[1];line(ctx,[p(0,0,z),p(C.pitch,0,z)],'#c3d5ba25',1,[3,5]);text(ctx,z+' m',6,y+3,'#a0b1a0',9);}
    }
    for(const x of [0,5,10,15,C.pitch]){
      const q=p(x,view==='top'?r.span:0,0);text(ctx,`${x===C.pitch?'20.12':x}m`,q[0],view==='top'?h-10:Math.min(h-8,q[1]+(view==='side'?21:25)),'#b6c3af',10,'center');
    }
    if(view==='top'){
      text(ctx,'LEFT OF BOWLER',w*.5,15,'#9fb79c',9,'center');text(ctx,'RIGHT OF BOWLER',w*.5,h-26,'#9fb79c',9,'center');
      for(let y=-Math.floor(r.span);y<=Math.floor(r.span);y++){const q=p(0,y,0);if(y!==0){text(ctx,`${y>0?'+':''}${y}m`,4,q[1]+3,'#a2b4a0',9);}}
    }
    // Three stumps at each end, regulation-size visual guide.
    for(const x of [0,C.pitch]) for(const y of [-.10,0,.10]) {
      const a=p(x,y,0),b=p(x,y,.71);if(view==='top')dot(ctx,a[0],a[1],2.1,'#e7ddba');else line(ctx,[a,b],'#e7ddba',2.1);
    }
    if(view!=='top')for(const x of [0,C.pitch])line(ctx,[p(x,-.11,.71),p(x,.11,.71)],'#e7ddba',2);
    const ref=(pinned?.points??result.reference.points).map(q=>p(q.x,q.y,q.z)), actual=result.actual.points.map(q=>p(q.x,q.y,q.z));
    line(ctx,ref,pinned?'#91dddb':'#b6c4ba9c',pinned?2.3:1.6,[6,6]);line(ctx,actual,'#ef626a48',2.5);
    const playbackT=result.actual.end.t*progress, visible=result.actual.points.filter(q=>q.t<=playbackT).map(q=>p(q.x,q.y,q.z));
    const ball=P.atTime(result.actual.points,playbackT);visible.push(p(ball.x,ball.y,ball.z));line(ctx,visible,'#ff6e75',2.6);
    if(result.actual.bounce){const b=result.actual.bounce, q=p(b.x,b.y,b.z);dot(ctx,q[0],q[1],5,'#e3b477','#352e25');text(ctx,'BOUNCE',q[0],q[1]+16,'#e3b477',9,'center');}
    const release=startPixel;
    if(view!=='perspective')dot(ctx,release[0],release[1],9,'#e5c38f2a','#f3c887');
    dot(ctx,release[0],release[1],4,'#f4d2d2');
    text(ctx,view==='perspective'?'RELEASE':'DRAG RELEASE',release[0]+10,Math.max(16,release[1]-13),'#f0d6ae',9);

    if(view==='perspective') {const shadow=p(ball.x,ball.y,0);ctx.save();ctx.globalAlpha=.65;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(shadow[0],shadow[1],7,3,0,0,Math.PI*2);ctx.fill();ctx.restore();}
    const q=p(ball.x,ball.y,ball.z),g=ctx.createRadialGradient(q[0]-2,q[1]-2,.5,q[0],q[1],6.8);g.addColorStop(0,'#ffc1b9');g.addColorStop(.36,'#bb2638');g.addColorStop(1,'#5c111c');dot(ctx,q[0],q[1],6.8,g,'#ff9b9b');
    const end=result.actual.end, ep=p(end.x,end.y,end.z);text(ctx,'BATTER',Math.min(w-8,ep[0]),Math.max(14,ep[1]-13),'#e7ddba',9,'right');
    text(ctx,view==='perspective'?'3D WORLD VIEW · projected':view==='top'?'TOP VIEW · lateral scale expanded':'SIDE VIEW · vertical scale expanded',10,view==='top'?30:16,'#9faf9d',9);
  }
  function drawFlow(){
    if(result&&state.lab!=='swing'){drawMechanism();return;}
    if(!result)return;const {ctx,w,h}=setupCanvas(flow), a=result.actual.initial, cx=w*.45,cy=h*.50,r=Math.min(h*.30,w*.18);
    const direction=Math.abs(a.cs)<.025?0:Math.sign(a.cs), wake=-direction*h*.095;
    const stream=(side,off)=>{ctx.beginPath();ctx.moveTo(4,cy+side*off);ctx.bezierCurveTo(cx-r*1.65,cy+side*off,cx-r*.85,cy+side*(r+off*.28),cx,cy+side*(r+off*.30));ctx.bezierCurveTo(cx+r*.85,cy+side*(r+off*.28),cx+r*1.65,cy+side*off+wake,w-9,cy+side*off+wake);ctx.strokeStyle='#9fc7ba82';ctx.lineWidth=1.1;ctx.stroke();};
    for(const side of [-1,1])for(const off of [r*.30,r*.66,r*1.02])stream(side,off);
    const g=ctx.createRadialGradient(cx-r*.34,cy-r*.42,r*.08,cx,cy,r);g.addColorStop(0,'#d15b60');g.addColorStop(.55,'#9b1a29');g.addColorStop(1,'#541017');dot(ctx,cx,cy,r,g,'#d47577');
    ctx.save();ctx.translate(cx,cy);ctx.rotate((state.grip==='cross'?90:state.seam)*Math.PI/180);line(ctx,[[-r*.9,0],[r*.9,0]],'#cfbc95',3);line(ctx,[[-r*.86,0],[r*.86,0]],'#f0ddbd',1,[2,3]);ctx.restore();
    for(const yy of [cy-r*.7,cy+r*.7]){line(ctx,[[3,yy],[18,yy]],'#b9ddd0',1.5);polygon(ctx,[[18,yy],[13,yy-3],[13,yy+3]],'#b9ddd0');}
    if(direction){const y1=cy+direction*(r+3),y2=cy+direction*(r+18);line(ctx,[[cx,y1],[cx,y2]],'#f3c17b',2.4);polygon(ctx,[[cx,y2+direction*4],[cx-4,y2-direction*2],[cx+4,y2-direction*2]],'#f3c17b');}
    text(ctx,'AIRFLOW',5,10,'#a3c9bd',9);text(ctx,P.grips[state.grip].name.toUpperCase(),w-5,10,'#e5c597',8,'right');text(ctx,'SCHEMATIC',w-5,h-4,'#a1ada1',8,'right');
  }
  function drawMechanism(){
    const {ctx,w,h}=setupCanvas(flow),cx=w*.47,cy=h*.48,r=Math.min(h*.24,w*.12);
    if(state.lab==='pitch'){
      const ground=h*.79;ctx.fillStyle=state.pitch==='green'?'#54734d':'#94744d';ctx.fillRect(5,ground,w-10,h*.12);line(ctx,[[5,ground],[w-5,ground]],'#d0bd8c',1.5);
      const bounce=result.actual.bounceResponse,e=bounce?.pitch.e??.5,turn=result.bounceTurn;
      const a=[w*.12,h*.16],b=[cx,ground-r],d=[w*.85,ground-r-h*.60*e];line(ctx,[a,b],'#f5a1a3',2);line(ctx,[b,d],'#e3b477',2.5);dot(ctx,b[0],b[1],r,'#a82c3b','#e8b6ae');
      text(ctx,'INCOMING',a[0],a[1]-4,'#edb0ac',8);text(ctx,'REBOUND',d[0],Math.max(10,d[1]-4),'#e3b477',8,'right');text(ctx,`e ${e.toFixed(2)} · Δ heading ${signed(turn.toFixed(1))}°`,w*.5,h-3,'#b1c0ad',8,'center');
    }else{
      const g=ctx.createRadialGradient(cx-r*.4,cy-r*.4,1,cx,cy,r);g.addColorStop(0,'#df7976');g.addColorStop(1,'#6f1521');dot(ctx,cx,cy,r,g,'#e19b91');
      const seamAngle=(state.grip==='cross'?90:state.seam)*Math.PI/180;
      ctx.save();ctx.translate(cx,cy);ctx.rotate(seamAngle);line(ctx,[[-r*.9,0],[r*.9,0]],'#f4d3ac',2,[3,2]);ctx.restore();
      const a=result.actual.points[0],n=Math.hypot(a.wx,a.wy,a.wz);
      if(n){
        const dx=a.wy/n,dy=-a.wz/n,len=r+10;
        line(ctx,[[cx-dx*len,cy-dy*len],[cx+dx*len,cy+dy*len]],'#91dddb',2);
        dot(ctx,cx+dx*len,cy+dy*len,3,'#91dddb');
        if(Math.abs(a.wx/n)>.65){dot(ctx,cx,cy,6,'#203431','#91dddb');text(ctx,a.wx>0?'×':'•',cx,cy+3,'#91dddb',9,'center');}
      }
      text(ctx,`${state.rpm} RPM`,cx,Math.min(h-5,cy+r+18),'#e3b477',9,'center');text(ctx,'AXIS FROM BOWLER',5,10,'#93b8a7',8);text(ctx,'MAGNUS + CONTACT',w-5,h-4,'#a1ada1',8,'right');
      const d=result.driftCm,dy=result.dipCm; if(Math.abs(dy)>1){const dir=Math.sign(dy);line(ctx,[[cx+r+7,cy],[cx+r+7,cy+dir*(r+10)]],'#d8c18f',2);text(ctx,dir>0?'DIP':'LIFT',cx+r+11,cy+dir*(r+5),'#e3b477',8);}
    }
  }
  function stopAnimation(){if(frame)cancelAnimationFrame(frame);frame=0;animation=null;$('bowl').textContent='▶ Bowl delivery';}
  function refresh(){
    stopAnimation();result=P.simulate(state);state=result.options;
    for(const id of ['ball','overs','pace','seam','length','wind','pitch','seamHit','landingAngle','rpm','spinAxis','grip','releaseX','releaseY','releaseZ','aimY'])$(id).value=String(state[id]);
    $('oversValue').value=`${state.overs} overs`;$('paceValue').value=`${state.pace} km/h`;$('seamValue').value=`${signed(state.seam)}°`;$('windValue').value=`${signed(state.wind)} m/s`;
    $('landingAngleValue').value=`${signed(state.landingAngle)}°`;$('rpmValue').value=`${state.rpm} RPM`;$('landingAngle').disabled=state.seamHit!=='seam';
    const position=v=>Math.abs(v)<.025?'Centre':`${Math.abs(v).toFixed(2)} m ${v>0?'R':'L'}`;
    $('releaseXValue').value=state.releaseX.toFixed(2)+' m';$('releaseZValue').value=state.releaseZ.toFixed(2)+' m';$('releaseYValue').value=position(state.releaseY);$('aimYValue').value=position(state.aimY);
    $('releaseSummary').value=`${state.releaseZ.toFixed(2)} m · ${position(state.releaseY)}`;
    $('spinRateControl').hidden=state.spinAxis==='none';$('seamAngleControl').hidden=!state.seamEffect||state.grip==='cross';$('seamEffect').checked=state.seamEffect;
    const lengthMismatch=result.lengthError===null||Math.abs(result.lengthError)>.12;
    $('lengthNotice').hidden=!lengthMismatch;
    $('lengthNotice').textContent=lengthMismatch?(result.actual.bounce?`Requested length not reached; actual bounce ${(C.pitch-result.actual.bounce.x).toFixed(1)} m from batting stumps.`:'No bounce before the batter at this release and speed.'):'';
    $('contactsMetric').value=String(state.batHits);$('shotMetric').value=state.batPower[0].toUpperCase()+state.batPower.slice(1);$('retentionMetric').value=`${Math.round(result.wear.retention*100)}%`;
    $('swingMetric').textContent=lateral(result.swingCm);$('paceMetric').textContent=`${Math.round(result.arrivalKmh)} km/h`;$('reMetric').textContent=`${(result.actual.initial.re/1e5).toFixed(2)} × 10⁵`;$('timeMetric').textContent=`${Math.round(result.flightMs)} ms`;
    const a=result.actual.initial,b=result.actual.bounceAero,reg=a.regime;
    $('regimeBadge').textContent=reg.toUpperCase();$('regimeBadge').className='regime-badge'+(reg==='Reverse'?' reverse':reg==='Conventional'?'':' weak');
    $('flowTitle').textContent=reg==='Conventional'?'Conventional swing':reg==='Reverse'?'Reverse swing':'Little net swing';
    $('flowText').textContent=reg==='Conventional'?'Asymmetric separation produces a force toward the seam side of the ball.':reg==='Reverse'?'The separation asymmetry reverses, so the force acts away from the seam side.':'The selected grip, seam angle or assumed flow transition produces little seam-induced lateral force.';
    $('flowDetail').textContent=`Release Cₛ ${a.cs.toFixed(3)} · Effective seam ${signed(Math.round(a.effectiveAngle))}°${b?' · At bounce: '+b.regime.toLowerCase():''}. Schematic only.`;
    if(state.lab==='swing'&&state.rpm>0){$('flowText').textContent+=' Initial rotation also adds a Magnus force.';}
    if(state.lab==='pitch'){
      $('regimeBadge').textContent=P.pitches[state.pitch].name.toUpperCase();$('regimeBadge').className='regime-badge';
      $('swingMetric').textContent=`${result.arrivalHeightCm.toFixed(0)} cm`;$('paceMetric').textContent=`${Math.round(result.paceRetained*100)}%`;$('reMetric').textContent=`${signed(result.bounceTurn.toFixed(1))}°`;$('timeMetric').textContent=`${Math.round(result.arrivalKmh)} km/h`;
      $('flowTitle').textContent=state.seamHit==='seam'?'Seam contact and rebound':'Leather contact and rebound';$('flowText').textContent='Restitution sets the vertical rebound; friction and surface deformation reduce pace. Raised-seam contact adds a bounded lateral deviation.';
      $('flowDetail').textContent=`Illustrative restitution ${P.pitches[state.pitch].e.toFixed(2)} · friction ${P.pitches[state.pitch].mu.toFixed(2)} · seam kick ${signed(result.seamKick.toFixed(1))}°. Not a measured pitch.`;
    }else if(state.lab==='spin'){
      $('regimeBadge').textContent=state.seamEffect?'SEAM + SPIN':state.rpm?'MAGNUS + CONTACT':'NO INITIAL SPIN';$('regimeBadge').className='regime-badge';
      $('swingMetric').textContent=lateral(result.driftCm);$('paceMetric').textContent=Math.abs(result.dipCm)<.5?'0 cm':`${Math.abs(result.dipCm).toFixed(0)} cm ${result.dipCm>0?'DOWN':'UP'}`;$('reMetric').textContent=`${signed(result.bounceTurn.toFixed(1))}°`;$('timeMetric').textContent=`${result.arrivalHeightCm.toFixed(0)} cm`;
      $('flowTitle').textContent=P.axes[state.spinAxis].name;$('flowText').textContent='The Magnus force deflects a spinning ball in flight, while friction during impact changes its direction and rotation.';$('flowDetail').textContent=`Release Cₗ ${a.cl.toFixed(3)} · Drift and dip compared at ${result.commonX.toFixed(1)} m down the pitch. Illustrative model.`;
    }
    const params={ball:state.ball,overs:String(state.overs),batHits:String(state.batHits),batPower:state.batPower};$('ballLink').href='index.html?'+new URLSearchParams(params).toString();$('editBallCondition').href=$('ballLink').href;
    document.querySelector('.lab-tabs a[href^="tactics.html"]').href='tactics.html?'+new URLSearchParams(params).toString();
    for(const button of document.querySelectorAll('[data-preset]'))button.setAttribute('aria-pressed',String(Object.entries(presets[button.dataset.preset]).every(([k,v])=>state[k]===v)));
    updatePinned();
    for(const lab of ['swing','pitch','spin']){
      const setup={...params,lab,releaseX:state.releaseX,releaseY:state.releaseY,releaseZ:state.releaseZ,aimY:state.aimY,grip:state.grip,seam:state.seam};
      if(state.spinAxis!=='none'||lab!=='spin'||state.lab==='spin'){setup.spinAxis=state.spinAxis;setup.rpm=state.rpm;}
      if(lab==='spin'&&state.lab==='spin')setup.seamEffect=state.seamEffect;
      $(lab+'Link').href='swing.html?'+new URLSearchParams(setup).toString();
    }
    drawTrajectory();drawFlow();
  }
  const metricIds=['swingMetric','paceMetric','reMetric','timeMetric'];
  function updatePinned(){
    $('pinComparison').setAttribute('aria-pressed',String(!!pinned));
    $('pinComparison').textContent=pinned?'Clear comparison':'Pin comparison';
    $('comparisonBar').hidden=!pinned;$('comparisonName').textContent=pinned?.name??'';
    $('referenceLabel').textContent=pinned?'Pinned delivery':mode.ref;
    $('referenceKey').classList.toggle('pinned',!!pinned);
    trajectory.setAttribute('aria-label',`Ball path on a cricket pitch, ${pinned?'pinned comparison':mode.ref}, bounce marker. In top or side view, drag the release marker to move the starting point.`);
    document.querySelectorAll('.pinned-metric').forEach((el,i)=>{el.hidden=!pinned;el.textContent=pinned?'Pinned: '+pinned.values[i]:'';});
  }
  $('pinComparison').addEventListener('click',()=>{
    if(pinned)pinned=null;
    else{
      const extra=state.lab==='pitch'?P.pitches[state.pitch].name:state.lab==='spin'?`${state.rpm} RPM · ${P.axes[state.spinAxis].name}`:`seam ${signed(state.seam)}°`;
      pinned={points:result.actual.points.map(p=>({...p})),values:metricIds.map(id=>$(id).textContent),name:`${P.profiles[state.ball].name} · ${state.overs} ov · ${state.pace} km/h · ${extra} · ${P.grips[state.grip].name} · ${state.releaseZ.toFixed(2)} m high`};
    }
    updatePinned();drawTrajectory(animation?animation.progress:1);
  });
  $('shareSetup').addEventListener('click',()=>CherryUI.share($('shareSetup'),{...state,view}));
  for(const key of ['overs','pace','seam','wind','landingAngle','rpm','releaseX','releaseY','releaseZ','aimY'])$(key).addEventListener('input',e=>{state[key]=+e.target.value;refresh();});
  for(const key of ['ball','length','pitch','seamHit'])$(key).addEventListener('change',e=>{state[key]=e.target.value;refresh();});
  $('grip').addEventListener('change',e=>{state.grip=e.target.value;if(state.lab==='spin')state.seamEffect=true;refresh();});
  $('spinAxis').addEventListener('change',e=>{
    state.spinAxis=e.target.value;
    if(state.spinAxis==='none')state.rpm=0;
    else if(!state.rpm)state.rpm=['armBall','back'].includes(state.spinAxis)?500:1500;
    refresh();
  });
  $('seamEffect').addEventListener('change',e=>{state.seamEffect=e.target.checked;refresh();});
  // Direct release editing: freeze the projection for the drag so the handle
  // remains stable even when the trajectory's auto-scaled axes change.
  const snap=(v,lo,hi)=>Math.min(hi,Math.max(lo,Math.round(v*20)/20));
  trajectory.addEventListener('pointerdown',e=>{
    if(!releaseLayout||view==='perspective'||releaseDrag)return;
    const rect=trajectory.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    if(Math.hypot(x-releaseLayout.point[0],y-releaseLayout.point[1])>23)return;
    releaseDrag={...releaseLayout,id:e.pointerId,px:x,py:y};
    trajectory.setPointerCapture(e.pointerId);trajectory.dataset.dragging='true';stopAnimation();
  });
  trajectory.addEventListener('pointermove',e=>{
    if(releaseDrag?.id!==e.pointerId)return;
    const rect=trajectory.getBoundingClientRect(),dx=e.clientX-rect.left-releaseDrag.px,dy=e.clientY-rect.top-releaseDrag.py;
    state.releaseX=snap(releaseDrag.x+dx/releaseDrag.sx,.5,2.8);
    if(releaseDrag.view==='side')state.releaseZ=snap(releaseDrag.z-dy/releaseDrag.sy,1.25,2.75);
    else state.releaseY=snap(releaseDrag.y+dy/releaseDrag.sy,-1.5,1.5);
    refresh();
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])trajectory.addEventListener(event,()=>{releaseDrag=null;trajectory.dataset.dragging='false';});
  for(const button of document.querySelectorAll('[data-view]'))button.addEventListener('click',()=>{view=button.dataset.view;for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b===button));drawTrajectory(animation?animation.progress:1);});
  for(const button of document.querySelectorAll('[data-preset]'))button.addEventListener('click',()=>{Object.assign(state,presets[button.dataset.preset]);refresh();});
  $('resetSwing').addEventListener('click',()=>{pinned=null;state=P.normalize(inherited);refresh();});
  $('bowl').addEventListener('click',()=>{
    stopAnimation();animation={start:performance.now(),progress:0};$('bowl').textContent='Bowling…';
    const tick=now=>{if(!animation)return;animation.progress=Math.min(1,(now-animation.start)/2050);drawTrajectory(animation.progress);if(animation.progress<1)frame=requestAnimationFrame(tick);else stopAnimation();};frame=requestAnimationFrame(tick);
  });
  let resizeFrame=0;const resize=()=>{if(resizeFrame)cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(()=>{drawTrajectory(animation?animation.progress:1);drawFlow();});};
  if(typeof ResizeObserver!=='undefined'){const obs=new ResizeObserver(resize);obs.observe(trajectory);obs.observe(flow);}else window.addEventListener('resize',resize);
  refresh();
})();
