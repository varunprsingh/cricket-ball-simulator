/* Field geometry and selected standard men's international placement rules. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TacticsEngine=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const HALF=10.06, RING=27.43, BOUNDARY=66, BATTER={x:0,y:-HALF}, CREASE=-HALF+1.22;
  const landmarks=[['First slip',4,-16],['Second slip',8,-18],['Gully',13,-20],['Third man',34,-43],['Backward point',23,-19],['Point',24,-8],['Cover',24,9],['Extra cover',18,17],['Mid-off',10,25],['Long-off',18,53],['Deep cover',47,20],['Deep point',52,-9],['Mid-on',-10,25],['Long-on',-18,53],['Midwicket',-22,12],['Deep midwicket',-46,23],['Square leg',-24,-5],['Deep square leg',-51,-9],['Fine leg',-25,-44],['Leg slip',-5,-17],['Short leg',-4,-6],['Silly point',4,-5],['Short third',13,-26],['Long leg',-14,-55],['Short fine leg',-12,-22]];
  const formations={
    attack:{format:'test',over:12,positions:[[4,-16],[8,-18],[13,-20],[24,-8],[24,9],[10,25],[-10,25],[-24,-5],[-25,-44]]},
    spin:{format:'test',over:62,positions:[[4,-16],[-5,-17],[4,-5],[-4,-6],[24,-8],[24,9],[10,25],[-10,25],[-22,12]]},
    powerplay:{format:'t20',over:3,positions:[[34,-43],[-25,-44],[5,-15],[23,-9],[20,9],[10,24],[-10,24],[-22,12],[-22,-5]]},
    death:{format:'t20',over:18,positions:[[34,-43],[52,-9],[32,35],[-33,36],[-51,-9],[24,-8],[24,9],[-22,12],[-12,-22]]},
    balanced:{format:'odi',over:25,positions:[[34,-43],[47,20],[-46,23],[-25,-44],[23,-9],[20,9],[10,24],[-10,24],[-22,12]]}
  };
  function insideCircle(p){const dy=Math.max(0,Math.abs(p.y)-HALF);return Math.hypot(p.x,dy)<=RING+1e-8;}
  function outsideLimit(format,over){return format==='test'?Infinity:format==='t20'?(over<=6?2:5):(over<=10?2:over<=40?4:5);}
  function clampPoint(x,y){const r=Math.hypot(x,y),scale=r>BOUNDARY-1? (BOUNDARY-1)/r:1;return {x:x*scale,y:y*scale};}
  function leg(p,hand){return hand==='left'?p.x>0:p.x<0;}
  function namePosition(p,hand){const x=hand==='left'?-p.x:p.x;let best=landmarks[0],distance=Infinity;for(const l of landmarks){const d=Math.hypot(x-l[1],p.y-l[2]);if(d<distance){distance=d;best=l;}}return best[0]+(distance>9?' zone':'');}
  function formation(key,hand='right'){const f=formations[key]||formations.attack;return {format:f.format,over:f.over,fielders:f.positions.map(([x,y],i)=>({id:i+1,x:hand==='left'?-x:x,y}))};}
  function inspect(fielders,format,over,hand='right'){
    const outside=fielders.filter(p=>!insideCircle(p)).length,legCount=fielders.filter(p=>leg(p,hand)).length,behind=fielders.filter(p=>leg(p,hand)&&p.y<CREASE).length;
    const encroaching=fielders.filter(p=>Math.abs(p.x)<1.525&&Math.abs(p.y)<HALF).length,limit=outsideLimit(format,over),warnings=[];
    if(fielders.length!==9)warnings.push('Exactly nine movable fielders are expected.');
    if(outside>limit)warnings.push(`${outside} outside the restriction area; maximum ${limit}.`);
    if(format!=='test'&&legCount>5)warnings.push(`${legCount} on the leg side; maximum five.`);
    if(behind>2)warnings.push(`${behind} leg-side fielders behind the striker’s popping crease; maximum two.`);
    if(encroaching)warnings.push(`${encroaching} movable fielder(s) encroach on the pitch.`);
    return {outside,legCount,behind,encroaching,limit,warnings,valid:warnings.length===0};
  }
  function shotLane(fielders,angle,dist,hand='right'){
    const a=angle*Math.PI/180,dx=Math.sin(a)*(hand==='left'?-1:1),dy=Math.cos(a),dot=BATTER.y*dy;
    const edge=-dot+Math.sqrt(dot*dot+BOUNDARY*BOUNDARY-BATTER.y*BATTER.y),length=Math.min(Math.max(0,dist),edge);
    const end={x:dx*length,y:BATTER.y+dy*length};let nearest=null;
    for(const p of fielders){const x=p.x-BATTER.x,y=p.y-BATTER.y,t=Math.max(0,Math.min(length,x*dx+y*dy)),distance=Math.hypot(x-t*dx,y-t*dy);if(!nearest||distance<nearest.distance)nearest={...p,distance,along:t};}
    return {start:{...BATTER},end,length,boundary:dist>=edge,nearest};
  }
  return {HALF,RING,BOUNDARY,BATTER,CREASE,formations,insideCircle,outsideLimit,clampPoint,leg,namePosition,formation,inspect,shotLane};
});
