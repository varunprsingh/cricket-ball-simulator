const assert=require('node:assert/strict'),E=require('./tactics-engine');
for(const name of Object.keys(E.formations))for(const hand of ['right','left']){
  const f=E.formation(name,hand),r=E.inspect(f.fielders,f.format,f.over,hand);assert.equal(f.fielders.length,9);assert.ok(r.valid,`${name}/${hand}: ${r.warnings.join(',')}`);
}
assert.equal(E.outsideLimit('t20',6),2);assert.equal(E.outsideLimit('t20',7),5);assert.equal(E.outsideLimit('odi',10),2);assert.equal(E.outsideLimit('odi',11),4);assert.equal(E.outsideLimit('odi',40),4);assert.equal(E.outsideLimit('odi',41),5);
assert.ok(E.insideCircle({x:27,y:0}));assert.ok(!E.insideCircle({x:28,y:0}));assert.ok(E.insideCircle({x:0,y:37}));assert.ok(!E.insideCircle({x:0,y:38}));
const death=E.formation('death','right');assert.ok(!E.inspect(death.fielders,'t20',4,'right').valid);
const allLeg=Array.from({length:9},(_,i)=>({id:i+1,x:-15-i,y:-20}));assert.equal(E.inspect(allLeg,'odi',20,'right').legCount,9);assert.ok(!E.inspect(allLeg,'test',20,'right').valid);
const r=E.formation('attack','right'),l=E.formation('attack','left');const a=E.shotLane(r.fielders,45,40,'right'),b=E.shotLane(l.fielders,45,40,'left');assert.ok(Math.abs(a.end.x+b.end.x)<1e-8);assert.ok(Math.abs(a.nearest.distance-b.nearest.distance)<1e-8);assert.ok(E.shotLane(r.fielders,180,80,'right').boundary);
assert.ok(Math.hypot(...Object.values(E.clampPoint(100,100)))<=E.BOUNDARY);
console.log('PASS: 10 mirrored formations, fielding phase limits, capsule geometry, invalid formations and mirrored shot lanes.');
