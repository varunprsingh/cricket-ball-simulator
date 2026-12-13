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
console.log('PASS: pitch contrast, seam contact sign, topspin/backspin, mixed drift/turn, zero spin, and 80 pitch/spin-axis cases.');
