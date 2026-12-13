const assert=require('node:assert/strict'),L=require('./learn-engine'),P=require('./swing-physics');
const expected={ 'reverse-swing':'reverse','bat-wear':'a','cross-seam':'a','pitch-bounce':'a','seam-contact':'b','topspin':'b','spin-turn':'opposite','release-angle':'neither','crosswind':'b','powerplay':'b' };
assert.equal(L.lessons.length,Object.keys(expected).length);
for(const lesson of L.lessons){
  const r=L.run(lesson.id);assert.equal(r.correct,expected[lesson.id],lesson.id);
  assert.ok(lesson.choices.some(c=>c.id===r.correct));assert.equal(r.metrics.length,3);
  assert.ok(r.metrics.every(m=>m.a&&m.b&&m.label));
  if(lesson.kind==='field'){
    assert.deepEqual(r.a.fielders,r.b.fielders);assert.equal(r.a.inspection.outside,r.b.inspection.outside);
    assert.ok(!r.a.inspection.valid&&r.b.inspection.valid);
  }else{
    assert.equal(r.a.angleDegrees,r.b.angleDegrees,lesson.id+' must hold release elevation fixed');
    assert.ok(r.a.actual.points.every(p=>Object.values(p).every(Number.isFinite)));
    assert.ok(r.b.actual.points.every(p=>Object.values(p).every(Number.isFinite)));
    const allowed=Object.keys(lesson.a.options).concat(Object.keys(lesson.b.options));
    assert.ok(Object.keys(r.a.options).every(k=>r.a.options[k]===r.b.options[k]||allowed.includes(k)),lesson.id+' changed an uncontrolled parameter');
    assert.ok(r.a.actual.bounce&&r.b.actual.bounce);
  }
  assert.ok(L.labLink(r,'a').includes('?')&&L.labLink(r,'b').includes('?'));
}
assert.equal(L.get('not-a-lesson').id,L.lessons[0].id);
const a=P.simulate({pace:145,seam:25,overs:0}),b=P.simulateAtAngle({pace:145,seam:25,overs:80},a.angleDegrees);
assert.ok(a.swingCm>0&&b.swingCm<0);
assert.equal(a.angleDegrees,b.angleDegrees);
console.log('PASS: 10 guided lessons, computed answers, fixed release elevation, controlled variables, finite trajectories, rule comparison and lab links.');
