const assert = require('node:assert/strict');
const P = require('./swing-physics');
const C = P.constants;
const run = options => P.simulate(options);

// Directional sanity checks; these check consistency, not empirical accuracy.
const straight = run({ seam: 0, wind: 0 });
assert.ok(Math.abs(straight.swingCm) < 1e-6);
const right = run({ pace: 115, seam: 25, overs: 0 });
const left = run({ pace: 115, seam: -25, overs: 0 });
assert.equal(right.actual.initial.regime, 'Conventional');
assert.ok(right.swingCm > 0);
assert.ok(Math.abs(left.swingCm + right.swingCm) < 1e-6);
const reverse = run({ pace: 150, seam: 25, overs: 80 });
assert.equal(reverse.actual.initial.regime, 'Reverse');
assert.ok(reverse.swingCm < 0);
assert.ok(run({ overs: 80, batHits: 6, batPower: 'attacking' }).wear.retention < run({ overs: 80, batHits: 0 }).wear.retention);
assert.ok(run({ pace: 125, seam: 20, wind: 5 }).swingCm > run({ pace: 125, seam: 20, wind: 0 }).swingCm);
for (const ball of Object.keys(P.profiles)) for (const length of Object.keys(P.lengths)) for (const pace of [80, 120, 160]) for (const overs of [0, 120]) {
  const r = run({ ball, length, pace, overs, seam: 30 });
  assert.ok(r.actual.bounce, `${ball}/${length}/${pace}/${overs} must bounce`);
  assert.ok(Math.abs(r.actual.bounce.x - (C.pitch-P.lengths[length])) < .025, 'Bounce target tolerance');
  assert.ok(Math.abs(r.actual.end.x-C.batterX)<.01);
  assert.ok(r.arrivalKmh < pace, 'Drag and bounce reduce pace');
  assert.ok(r.actual.points.every(p=>Object.values(p).every(Number.isFinite)));
  assert.ok(r.actual.points.every((p,i,a)=>i===0||p.t>=a[i-1].t));
}
console.log('PASS: 72 ball/length/pace/age cases plus zero-swing, symmetry, reverse, bat wear and wind checks.');
const hard=run({lab:'pitch',pitch:'hard',pace:130,seamHit:'leather'}),damp=run({lab:'pitch',pitch:'damp',pace:130,seamHit:'leather'});
assert.ok(hard.arrivalHeightCm>damp.arrivalHeightCm);assert.ok(hard.paceRetained>damp.paceRetained);
const seamRight=run({lab:'pitch',pitch:'green',seamHit:'seam',landingAngle:45}),seamLeft=run({lab:'pitch',pitch:'green',seamHit:'seam',landingAngle:-45});
assert.ok(seamRight.bounceTurn>0);assert.ok(Math.abs(seamRight.bounceTurn+seamLeft.bounceTurn)<1e-6);
assert.ok(run({lab:'pitch',pitch:'green',seamHit:'leather'}).seamKick===0);
const top=run({lab:'spin',spinAxis:'top',rpm:1500,pace:75}),back=run({lab:'spin',spinAxis:'back',rpm:1500,pace:75});
assert.ok(top.dipCm>0&&back.dipCm<0);assert.ok(Math.abs(top.driftCm)<1e-6);
const mixedR=run({lab:'spin',spinAxis:'mixedR',rpm:1800,pace:75}),mixedL=run({lab:'spin',spinAxis:'mixedL',rpm:1800,pace:75});
assert.ok(mixedR.driftCm<0&&mixedR.bounceTurn>0);assert.ok(mixedL.driftCm>0&&mixedL.bounceTurn<0);assert.ok(Math.abs(mixedR.driftCm+mixedL.driftCm)<1e-6);
const zero=run({lab:'spin',rpm:0});assert.ok(Math.abs(zero.driftCm)<1e-6&&Math.abs(zero.dipCm)<1e-6);
for(const pitch of Object.keys(P.pitches))for(const spinAxis of Object.keys(P.axes))for(const rpm of [0,2400]){
  const r=run({lab:'spin',pitch,spinAxis,rpm,pace:65,length:'good'});assert.ok(r.actual.bounce);assert.ok(Math.abs(r.actual.bounce.x-(C.pitch-P.lengths.good))<.025);assert.ok(r.actual.points.every(p=>Object.values(p).every(Number.isFinite)));
}
console.log(`PASS: pitch contrast, seam contact sign, topspin/backspin, mixed drift/turn, zero spin, and ${Object.keys(P.pitches).length*Object.keys(P.axes).length*2} pitch/spin-axis cases.`);

// Check geometry, grip and spin choices, and extreme release bounds.
const wide=run({releaseX:2.4,releaseY:1.25,releaseZ:1.55,aimY:-.65,seam:0,wind:0});
for(const trajectory of [wide.actual,wide.reference]){
  assert.equal(trajectory.points[0].x,2.4);assert.equal(trajectory.points[0].y,1.25);assert.equal(trajectory.points[0].z,1.55);
  assert.ok(Math.abs(trajectory.end.x-C.batterX)<.01);
}
assert.ok(Math.abs(wide.swingCm)<1e-6);assert.ok(Math.abs(wide.actual.end.y+.65)<1e-6);
assert.ok(Math.abs(wide.lengthError)<.025);
const low=run({releaseZ:1.3,pace:125}),high=run({releaseZ:2.7,pace:125});
assert.notEqual(low.angleDegrees,high.angleDegrees);
assert.ok(Math.abs(low.lengthError)<.025&&Math.abs(high.lengthError)<.025);
const aligned=run({pace:115,seam:25,grip:'upright'}),cross=run({pace:115,seam:25,grip:'cross'}),wobble=run({pace:115,seam:25,grip:'wobble'}),scrambled=run({pace:115,seam:25,grip:'scrambled'});
assert.ok(Math.abs(aligned.swingCm)>Math.abs(wobble.swingCm));assert.ok(Math.abs(aligned.swingCm)>Math.abs(scrambled.swingCm));
assert.ok(Math.abs(cross.swingCm)<1e-4);
const off=run({lab:'spin',spinAxis:'offbreak',rpm:1500}),leg=run({lab:'spin',spinAxis:'legbreak',rpm:1500}),googly=run({lab:'spin',spinAxis:'googly',rpm:1500});
assert.ok(off.bounceTurn<0&&leg.bounceTurn>0&&googly.bounceTurn<0);
assert.ok(Math.abs(off.bounceTurn+leg.bounceTurn)<1e-6);
const combined=run({lab:'spin',pace:110,spinAxis:'offbreak',rpm:1500,seam:25,grip:'upright',seamEffect:true});
const isolated=run({lab:'spin',pace:110,spinAxis:'offbreak',rpm:1500,seam:25,grip:'upright',seamEffect:false});
assert.ok(Math.abs(combined.actual.initial.cs)>.02&&isolated.actual.initial.cs===0);
assert.notEqual(combined.actual.bounce.y,isolated.actual.bounce.y);
assert.equal(run({lab:'spin',spinAxis:'none',rpm:1500}).options.rpm,0);
const bounded=P.normalize({releaseX:99,releaseY:-99,releaseZ:9,aimY:99,grip:'invalid',spinAxis:'invalid'});
assert.equal(bounded.releaseX,2.8);assert.equal(bounded.releaseY,-1.5);assert.equal(bounded.releaseZ,2.75);assert.equal(bounded.aimY,1.2);assert.equal(bounded.grip,'upright');
for(const releaseX of [.5,2.8])for(const releaseY of [-1.5,1.5])for(const releaseZ of [1.25,2.75])for(const length of ['yorker','short']){
  const r=run({lab:'spin',pace:50,releaseX,releaseY,releaseZ,aimY:-releaseY*.75,length,spinAxis:'top',rpm:2400});
  assert.ok(r.actual.points.every(p=>Object.values(p).every(Number.isFinite)));
  assert.ok(r.actual.bounce);assert.ok(Math.abs(r.actual.end.x-C.batterX)<.01);assert.ok(Number.isFinite(r.lengthError));
}
console.log('PASS: adjustable release geometry, aimed-line movement, grip models, named spin directions, combined seam/spin, bounds and 16 extreme release cases.');
