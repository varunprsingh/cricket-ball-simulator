/* Cherry Lab — educational swing model; not CFD or a validated predictor. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SwingPhysics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const C = Object.freeze({ pitch: 20.12, releaseX: 1.55, batterX: 18.90, releaseHeight: 2.05,
    radius: .036, mass: .159, density: 1.225, viscosity: 1.8e-5, gravity: 9.80665 });
  const AREA = Math.PI * C.radius ** 2;
  // Qualitative factors inherited from Cherry Lab's visual ball profiles.
  const profiles = Object.freeze({ dukes: { name: 'Dukes', seam: 1.05, flatten: .42, abrasion: .90 },
    sg: { name: 'SG', seam: 1.18, flatten: .49, abrasion: 1.12 },
    kookaburra: { name: 'Kookaburra', seam: .70, flatten: .80, abrasion: 1.00 } });
  const lengths = Object.freeze({ yorker: 1.7, full: 3.5, good: 6.5, short: 9 });
  const power = Object.freeze({ defensive: .55, mixed: 1, attacking: 1.65 });
  // Restitution, sliding friction, residual deformation damping, seam-kick scale.
  // Qualitative pitch presets, not measurements at named venues.
  const pitches = Object.freeze({ balanced:{name:'Balanced',e:.50,mu:.46,damping:.92,kick:2.4},
    hard:{name:'Hard / dry',e:.69,mu:.32,damping:.96,kick:1.5},
    green:{name:'Grassy / firm',e:.56,mu:.48,damping:.93,kick:3.5},
    dusty:{name:'Dry / dusty',e:.46,mu:.67,damping:.87,kick:2.8},
    damp:{name:'Damp / soft',e:.32,mu:.58,damping:.84,kick:2.1} });
  // +x toward batter, +y bowler's right, +z up. omega x controls contact turn,
  // omega y controls dip/lift, omega z controls sideways Magnus drift.
  const grips = Object.freeze({
    upright:{name:'Upright / angled seam',coherence:1,wobble:0,frequency:0},
    cross:{name:'Cross-seam',coherence:.10,wobble:0,frequency:0},
    wobble:{name:'Wobble seam',coherence:.68,wobble:16,frequency:6},
    scrambled:{name:'Scrambled seam',coherence:.22,wobble:35,frequency:9}
  });
  // The named deliveries are illustrative axes, not measured grip or wrist kinematics.
  // Coordinates are from the bowler's perspective; right-arm off-break turns left,
  // right-arm leg-break turns right (for a right-handed batter).
  const axes = Object.freeze({ none:{name:'No initial spin',v:[0,0,0]},
    offbreak:{name:'Off-break · right arm',v:[.84,.32,.43]},
    legbreak:{name:'Leg-break · right arm',v:[-.84,.32,-.43]},
    googly:{name:'Googly · right arm',v:[.72,.55,.40]},
    doosra:{name:'Doosra · right arm',v:[-.72,.48,-.47]},
    orthodox:{name:'Left-arm orthodox',v:[-.84,.32,-.43]},
    unorthodox:{name:'Left-arm wrist spin',v:[.84,.32,.43]},
    armBall:{name:'Arm ball · backspin',v:[0,-1,0]},
    flipper:{name:'Flipper · backspin',v:[.15,-.98,.10]},
    top:{name:'Topspin',v:[0,1,0]}, back:{name:'Backspin',v:[0,-1,0]},
    turnR:{name:'Horizontal axis · turn R',v:[-1,0,0]}, turnL:{name:'Horizontal axis · turn L',v:[1,0,0]},
    driftR:{name:'Vertical axis · drift R',v:[0,0,1]},driftL:{name:'Vertical axis · drift L',v:[0,0,-1]},
    mixedR:{name:'Mixed · drift L / turn R',v:[-.82,.35,-.45]},mixedL:{name:'Mixed · drift R / turn L',v:[.82,.35,.45]} });
  const defaults = Object.freeze({ ball: 'dukes', overs: 0, batHits: 3, batPower: 'mixed', pace: 125,
    seam: 20, length: 'good', wind: 0, pitch:'balanced', seamHit:'leather', landingAngle:25, rpm:0, spinAxis:'mixedR', grip:'upright', releaseX:C.releaseX, releaseY:0, releaseZ:C.releaseHeight, aimY:0, seamEffect:true, lab:'swing' });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const finite = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
  const pick = (object, key, fallback) => Object.hasOwn(object, key) ? key : fallback;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rad = d => d * Math.PI / 180;
  function normalize(options = {}) {
    const lab=['swing','pitch','spin'].includes(options.lab)?options.lab:'swing';
    const spinAxis=pick(axes,options.spinAxis,lab==='spin'||finite(options.rpm,0)>0?defaults.spinAxis:'none');
    const rpm=spinAxis==='none'?0:clamp(finite(options.rpm,lab==='spin'?1500:0),0,2400);
    const bool=(v,fallback)=>v===undefined?fallback:(v===true||v===1||v==='true'||v==='1');
    return { ball: pick(profiles, options.ball, defaults.ball),
      overs: clamp(finite(options.overs, defaults.overs), 0, 120),
      batHits: clamp(finite(options.batHits, defaults.batHits), 0, 6),
      batPower: pick(power, options.batPower, defaults.batPower),
      pace: clamp(finite(options.pace,lab==='spin'?75:defaults.pace), 50, 160),
      seam: clamp(finite(options.seam, lab==='swing'?defaults.seam:0), -45, 45),
      length: pick(lengths, options.length, defaults.length),
      wind: clamp(finite(options.wind, defaults.wind), -6, 6), lab,
      pitch:pick(pitches,options.pitch,lab==='pitch'?'green':lab==='spin'?'dusty':defaults.pitch), seamHit:options.seamHit==='seam'||(options.seamHit===undefined&&lab==='pitch')?'seam':'leather',
      landingAngle:clamp(finite(options.landingAngle,defaults.landingAngle),-60,60),
      rpm, spinAxis, grip:pick(grips,options.grip,defaults.grip),
      releaseX:clamp(finite(options.releaseX,C.releaseX),.5,2.8),
      releaseY:clamp(finite(options.releaseY,0),-1.5,1.5),
      releaseZ:clamp(finite(options.releaseZ,C.releaseHeight),1.25,2.75),
      aimY:clamp(finite(options.aimY,0),-1.2,1.2),
      seamEffect:lab==='spin'?bool(options.seamEffect,false):true };
  }
  function condition(o) {
    const p = profiles[o.ball], age = (o.overs / 120) ** .75;
    const bat = 1 - Math.exp(-o.overs * o.batHits * power[o.batPower] / 260);
    const retention = 1 - p.flatten * clamp(age * .66 * .86 + bat * .35, 0, 1);
    const contrast = clamp(age * p.abrasion * .78 + bat * .05, 0, 1);
    return { age, bat, retention, contrast, profile: p };
  }
  function aimAngle(o){return Math.atan2(o.aimY-o.releaseY,C.batterX-o.releaseX);}
  function aimLine(o,x){return o.releaseY+(o.aimY-o.releaseY)*(x-o.releaseX)/(C.batterX-o.releaseX);}
  function aero(v, o, wear, reference = false) {
    // Air-relative velocity; wind is cross-pitch, positive to the bowler's right.
    const wind = reference ? 0 : o.wind;
    const rx = v.vx, ry = v.vy - wind, rz = v.vz;
    const speed = Math.max(1e-6, Math.hypot(rx, ry, rz)), h = Math.max(1e-6, Math.hypot(rx, ry));
    const re = C.density * speed * (2 * C.radius) / C.viscosity;
    const grip=grips[o.grip], seamOffset=o.grip==='cross'?90:o.seam;
    const seamYaw=aimAngle(o)+rad(seamOffset+grip.wobble*Math.sin(2*Math.PI*grip.frequency*v.t));
    const effective = seamYaw - Math.atan2(ry, rx);
    // Broad literature ranges: new-ball conventional Cs ~0.25–0.35;
    // reverse ~-0.05 to -0.12 new and up to -0.4 old. Critical Re varies.
    // The following interpolation is a teaching assumption, NOT a fit to data.
    const criticalRe = 2.03e5 - 4.5e4 * wear.contrast;
    const mix = smooth(criticalRe - 1.8e4, criticalRe + 1.8e4, re);
    const angleFactor = clamp(Math.sin(2 * effective) / Math.sin(rad(60)), -1, 1);
    const conventional = .30 * clamp(wear.profile.seam, .70, 1.05) * (.48 + .52 * wear.retention);
    const reverse = .075 + .20 * wear.contrast;
    const signedRegime = conventional * (1 - mix) - reverse * mix;
    const cs = reference||!o.seamEffect ? 0 : grip.coherence * angleFactor * signedRegime * smooth(4.5e4, 9e4, re);
    const cd = .49 - .12 * mix; // Illustrative drag coefficient transition.
    const scale = .5 * C.density * AREA * speed * speed / C.mass;
    let ax = -scale * cd * rx / speed - scale * cs * ry / h;
    let ay = -scale * cd * ry / speed + scale * cs * rx / h;
    let az = -scale * cd * rz / speed - C.gravity;
    // Magnus direction is omega cross air velocity. The coefficient law is
    // bounded and illustrative, not an experimentally fitted cricket-ball curve.
    const wx=v.wx||0,wy=v.wy||0,wz=v.wz||0;
    const cross=[wy*rz-wz*ry,wz*rx-wx*rz,wx*ry-wy*rx],crossMag=Math.hypot(...cross);
    const spinRatio=C.radius*crossMag/(speed*speed),cl=Math.min(.35,1.12*spinRatio);
    if(crossMag>1e-8){ax+=scale*cl*cross[0]/crossMag;ay+=scale*cl*cross[1]/crossMag;az+=scale*cl*cross[2]/crossMag;}
    const regime = Math.abs(cs) < .025 ? 'Weak / transition' : signedRegime > 0 ? 'Conventional' : 'Reverse';
    return { ax, ay, az, re, cs, cd, cl, spinRatio, regime: reference ? 'Reference' : regime, effectiveAngle: effective * 180 / Math.PI };
  }
  function spinVector(o){const v=axes[o.spinAxis].v,n=Math.hypot(...v),omega=n?o.rpm*2*Math.PI/60/n:0;
    // Rotate the release-local spin axis into pitch coordinates.
    const a=aimAngle(o),c=Math.cos(a),s=Math.sin(a);
    return {wx:(v[0]*c-v[1]*s)*omega,wy:(v[0]*s+v[1]*c)*omega,wz:v[2]*omega};}
  function impactResponse(impact,o,wear,first=true,reference=false){
    const pitch=pitches[o.pitch],e=pitch.e,mu=pitch.mu;
    const normalImpulse=(1+e)*Math.abs(impact.vz); // impulse per unit mass
    const slipX=impact.vx-C.radius*impact.wy,slipY=impact.vy+C.radius*impact.wx;
    const slip=Math.hypot(slipX,slipY),friction=Math.min(mu*normalImpulse,2*slip/7);
    const jx=slip>1e-8?-friction*slipX/slip:0,jy=slip>1e-8?-friction*slipY/slip:0;
    const damping=pitch.damping*(first&&o.seamHit==='seam'&&!reference ? .985 : 1);
    let vx=(impact.vx+jx)*damping,vy=(impact.vy+jy)*damping;
    // Seam-contact scatter is represented by a bounded horizontal rotation;
    // it adds no horizontal kinetic energy. Real deviation is stochastic.
    const kick=first&&o.seamHit==='seam'&&!reference?pitch.kick*wear.retention*Math.sin(rad(o.landingAngle))/Math.sin(rad(45)):0;
    const cs=Math.cos(rad(kick)),sn=Math.sin(rad(kick));[vx,vy]=[vx*cs-vy*sn,vx*sn+vy*cs];
    const after={...impact,z:C.radius+.0001,vx,vy,vz:Math.max(.025,-impact.vz*e),
      wx:impact.wx+2.5*jy/C.radius,wy:impact.wy-2.5*jx/C.radius,wz:impact.wz,t:impact.t+.00001};
    return {after,kick,pitch,retained:Math.hypot(vx,vy)/Math.max(.001,Math.hypot(impact.vx,impact.vy)),
      turn:(Math.atan2(vy,vx)-Math.atan2(impact.vy,impact.vx))*180/Math.PI};
  }
  const DT = .0015;
  function integrate(o, wear, angle, reference = false, stopAfterBounce = false) {
    const speed = o.pace / 3.6;
    const yaw=aimAngle(o),h=speed*Math.cos(angle);
    let p = { x: o.releaseX, y: o.releaseY, z: o.releaseZ, vx: h*Math.cos(yaw), vy: h*Math.sin(yaw), vz: speed * Math.sin(angle), t: 0, ...spinVector(o) };
    const initial = aero(p, o, wear, reference), points = [{ ...p }];
    let bounce = null, bounceAero = null, bounceResponse=null, count = 0;
    while (p.x < C.batterX && p.t < 3 && ++count < 2600) {
      const a = aero(p, o, wear, reference), previous = p;
      const vx = p.vx + a.ax * DT, vy = p.vy + a.ay * DT, vz = p.vz + a.az * DT;
      p = { x: p.x + (p.vx + vx) * .5 * DT, y: p.y + (p.vy + vy) * .5 * DT,
        z: p.z + (p.vz + vz) * .5 * DT, vx, vy, vz, t: p.t + DT,wx:p.wx,wy:p.wy,wz:p.wz };
      if (p.z <= C.radius && p.vz < 0) {
        const f = clamp((previous.z - C.radius) / (previous.z - p.z), 0, 1);
        const impact = lerpPoint(previous, p, f); impact.z = C.radius;
        const first=!bounce;
        if (first) { bounce = { ...impact }; bounceAero = aero(impact, o, wear, reference); }
        points.push({ ...impact });
        if (stopAfterBounce) return { points, bounce, bounceAero, initial, end: impact };
        const response=impactResponse(impact,o,wear,first,reference);if(first)bounceResponse=response;p=response.after;
      }
      if (p.x >= C.batterX) { p = lerpPoint(previous, p, clamp((C.batterX - previous.x) / (p.x - previous.x), 0, 1)); points.push({ ...p }); break; }
      if (count % 5 === 0) points.push({ ...p });
    }
    return { points, bounce, bounceAero, bounceResponse, initial, end: p };
  }
  function lerpPoint(a, b, f) {
    const p = {}; for (const k of ['x','y','z','vx','vy','vz','t','wx','wy','wz']) p[k] = a[k] + (b[k] - a[k]) * f; return p;
  }
  function targetAngle(o, wear) {
    const target=C.pitch-lengths[o.length];
    const reach=angle=>{const tr=integrate(o,wear,angle,false,true);return tr.bounce?.x??tr.end.x;};
    let lo=rad(-35),hi=rad(40),low=reach(lo),high=reach(hi);
    if(low>=target)return lo;
    // An extreme low release / low pace may not reach the requested length.
    // Scan for the first feasible bracket or the furthest achievable bounce.
    if(high<target){
      let best=lo,bestReach=low,previous=lo,found=false;
      for(let deg=-30;deg<=45;deg+=5){const a=rad(deg),x=reach(a);
        if(x>bestReach){best=a;bestReach=x;}
        if(x>=target){lo=previous;hi=a;found=true;break;}previous=a;
      }
      if(!found)return best;
    }
    for(let i=0;i<23;i++){const mid=(lo+hi)/2;if(reach(mid)<target)lo=mid;else hi=mid;}
    return (lo+hi)/2;
  }
  function simulate(options = {}) {
    return simulateAtAngle(options);
  }
  // Guided experiments may freeze the solved elevation from their control
  // delivery, rather than re-solving B to hit the requested length.
  function simulateAtAngle(options = {}, fixedAngleDegrees) {
    const o = normalize(options), wear = condition(o);
    const angle = Number.isFinite(fixedAngleDegrees) ? rad(clamp(fixedAngleDegrees,-35,45)) : targetAngle(o, wear);
    const actual = integrate(o, wear, angle);
    const baseline=o.lab==='pitch'?{...o,pitch:'balanced',seamHit:'leather'}:o.lab==='spin'?{...o,rpm:0}:{...o,seam:0,wind:0,rpm:0,seamHit:'leather'};
    const reference = integrate(baseline, wear, angle,o.lab==='swing');
    const commonX=Math.max(o.releaseX,Math.min(actual.bounce?.x??C.batterX,reference.bounce?.x??C.batterX)-.15);
    const ap=atX(actual.points,commonX),rp=atX(reference.points,commonX);
    return { options: o, wear, actual, reference, angleDegrees: angle * 180 / Math.PI,
      arrivalKmh: Math.hypot(actual.end.vx, actual.end.vy, actual.end.vz) * 3.6,
      swingCm: ((actual.bounce??actual.end).y-aimLine(o,(actual.bounce??actual.end).x))*100,
      targetBounceX:C.pitch-lengths[o.length], lengthError:actual.bounce?actual.bounce.x-(C.pitch-lengths[o.length]):null,
      arrivalCm: actual.end.y * 100, flightMs: actual.end.t * 1000,
      driftCm:(ap.y-rp.y)*100,dipCm:(rp.z-ap.z)*100,commonX,arrivalHeightCm:actual.end.z*100,
      bounceTurn:actual.bounceResponse?.turn??0,paceRetained:actual.bounceResponse?.retained??1,seamKick:actual.bounceResponse?.kick??0 };
  }
  function atX(points,x){if(x<=points[0].x)return points[0];for(let i=1;i<points.length;i++)if(points[i].x>=x){const a=points[i-1],b=points[i];return lerpPoint(a,b,(x-a.x)/Math.max(1e-9,b.x-a.x));}return points[points.length-1];}
  function atTime(points, t) {
    if (t <= 0) return points[0];
    for (let i = 1; i < points.length; i++) if (points[i].t >= t) {
      const a = points[i-1], b = points[i]; return lerpPoint(a, b, (t-a.t)/Math.max(1e-9,b.t-a.t));
    }
    return points[points.length-1];
  }
  return { constants: C, profiles, lengths, pitches, axes, grips, defaults, normalize, condition, simulate, simulateAtAngle, atTime };
});
