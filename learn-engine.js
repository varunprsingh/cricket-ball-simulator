/* Cherry Lab guided labs: controlled, reproducible A/B simulations. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./swing-physics'),require('./tactics-engine'));
  else root.LearnEngine=factory(root.SwingPhysics,root.TacticsEngine);
})(typeof globalThis!=='undefined'?globalThis:this,function(P,T){
  'use strict';
  const C=P.constants;
  const sources=Object.freeze({
    swing:{title:'Grimshaw, Briggs & Atkins (2024) · A review and reassessment of the aerodynamics of cricket ball swing',url:'https://doi.org/10.1017/flo.2024.4'},
    pitch:{title:'Carré et al. · Dynamic behaviour of cricket balls during impact and variations due to grass and soil type',url:'https://shura.shu.ac.uk/2162/'},
    oblique:{title:'Studies on the oblique impact of a cricket ball on a cricket pitch',url:'https://shura.shu.ac.uk/2276/'},
    spin:{title:'Spratford et al. · Initial ball flight kinematics in finger- and wrist-spin cricket bowlers',url:'https://pubmed.ncbi.nlm.nih.gov/28532284/'},
    spinTypes:{title:'Leg Spin or Off Spin? Orthodox or Unorthodox? · Spin bowling variations',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC11985319/'},
    rules:{title:'ICC Men’s Twenty20 International Playing Conditions · Clause 28.7',url:'https://images.icc-cricket.com/image/upload/prd/rz8dfczzfiwa0pwzmcs3.pdf'}
  });
  const base={ball:'dukes',overs:0,batHits:3,batPower:'mixed',pace:125,seam:25,length:'good',wind:0,grip:'upright',spinAxis:'none',rpm:0,releaseX:1.55,releaseY:0,releaseZ:2.05,aimY:0,pitch:'balanced',seamHit:'leather',landingAngle:0,lab:'swing'};
  const side=(n,unit='cm')=>Math.abs(n)<.05?'0 '+unit:Math.abs(n).toFixed(1)+' '+unit+' '+(n>0?'R':'L');
  const signed=n=>Math.abs(n)<.05?'0°':(n>0?'+':'')+n.toFixed(1)+'°';
  const metric=(label,read,format)=>({label,read,format});
  const num=(n,unit,d=1)=>n.toFixed(d)+' '+unit;
  const m={
    lateral:metric('Movement to bounce',r=>r.swingCm,n=>side(n)),
    aero:metric('Release seam coefficient',r=>r.actual.initial.cs,n=>(n>0?'+':'')+n.toFixed(3)),
    regime:metric('Release seam regime',r=>r.actual.initial.regime,String),
    seam:metric('Seam retained (model)',r=>r.wear.retention*100,n=>n.toFixed(1)+'%'),
    bat:metric('Contact damage proxy',r=>r.wear.bat*100,n=>n.toFixed(1)+'%'),
    contacts:metric('Estimated bat contacts',r=>r.options.overs*r.options.batHits,n=>String(n)),
    turn:metric('Heading change at bounce',r=>r.bounceTurn,signed),
    kick:metric('Seam kick (model)',r=>r.seamKick,signed),
    pace:metric('Pace retained at bounce',r=>r.paceRetained*100,n=>n.toFixed(1)+'%'),
    height:metric('Height at batter',r=>r.arrivalHeightCm,n=>num(n,'cm',0)),
    rebound:metric('Vertical restitution',r=>r.actual.bounceResponse?.pitch.e??0,n=>n.toFixed(2)),
    dip:metric('Dip vs zero spin',r=>r.dipCm,n=>Math.abs(n)<.05?'0 cm':Math.abs(n).toFixed(1)+' cm '+(n>0?'down':'up')),
    drift:metric('Drift vs zero spin',r=>r.driftCm,n=>side(n)),
    bounce:metric('Bounce from batting stumps',r=>r.actual.bounce?C.pitch-r.actual.bounce.x:null,n=>n===null?'No bounce':num(n,'m',2)),
    width:metric('Lateral release position',r=>r.options.releaseY*100,n=>side(n)),
    aim:metric('Initial aim angle',r=>Math.atan2(r.options.aimY-r.options.releaseY,C.batterX-r.options.releaseX)*180/Math.PI,signed),
    arrival:metric('Lateral arrival position',r=>r.arrivalCm,n=>side(n)),
    out:metric('Fielders outside ring',r=>r.inspection.outside,String),
    limit:metric('Allowed outside ring',r=>r.inspection.limit,String),
    legal:metric('Placement check',r=>r.inspection.valid,n=>n?'Valid':'Restriction issue')
  };
  const choices=(...values)=>values.map(([id,label])=>({id,label}));
  const lessons=[
    {
      id:'reverse-swing',category:'Aerodynamics',title:'Why can an old ball reverse swing?',tag:'01 · Flow regimes',view:'top',
      variable:'Ball age (overs)',base:{pace:145},a:{label:'New ball',detail:'0 overs',options:{overs:0}},b:{label:'Old ball',detail:'80 overs',options:{overs:80}},
      held:'145 km/h · Dukes · +25° seam · still air · identical release angle',
      question:'At the same pace and seam angle, what does this model predict for the older ball?',
      choices:choices(['same','Both move toward the same side'],['reverse','The movement reverses direction'],['zero','The older ball has no lateral movement']),
      correct:(a,b)=>a.swingCm*b.swingCm<0?'reverse':Math.abs(b.swingCm)<.05?'zero':'same',
      metrics:[m.lateral,m.aero,m.regime],
      observation:(a,b)=>'The new ball moves '+side(a.swingCm)+'; the older ball moves '+side(b.swingCm)+'.',
      concept:'Boundary-layer separation',equation:'Fₛ = ½ ρ A v² Cₛ; sign(Cₛ) sets the force direction. ρ: air density, A: ball area, v: relative air speed.',explain:'The seam and the condition of the leather can make air separate differently on opposite sides. Depending on speed and surface condition, the resulting sideways aerodynamic force can change sign. Reverse swing is not simply more conventional swing.',
      takeaway:'Speed, seam orientation and the condition of both hemispheres interact. There is no universal over or speed at which reversal must occur.',
      source:sources.swing
    },
    {
      id:'bat-wear',category:'Ball condition',title:'Does the bat affect seam wear?',tag:'02 · Material wear',view:'top',
      variable:'Bat contacts per over',base:{overs:80,pace:125,batPower:'mixed'},a:{label:'No bat contacts',detail:'0 contacts / over',options:{batHits:0}},b:{label:'Frequent contacts',detail:'6 contacts / over',options:{batHits:6}},
      held:'80 overs · same ball, maintenance and pace · mixed shot intensity',
      question:'If both balls have bowled the same number of overs, which retains more of its original seam in the wear model?',
      choices:choices(['a','Ball A: no bat contacts'],['b','Ball B: frequent contacts'],['same','Both retain the same seam']),
      correct:(a,b)=>Math.abs(a.wear.retention-b.wear.retention)<1e-6?'same':a.wear.retention>b.wear.retention?'a':'b',
      metrics:[m.contacts,m.seam,m.bat],
      observation:(a,b)=>'The modeled seam retention is '+(a.wear.retention*100).toFixed(1)+'% versus '+(b.wear.retention*100).toFixed(1)+'%.',
      concept:'Impact and abrasion',equation:'Contact dose = 1 − exp(−N × I / 260); N: estimated contacts, I: illustrative shot intensity. This is a model proxy.',explain:'Overs are a proxy for exposure, not a complete record of damage. Bat contacts can add repeated impact and abrasion, while ground contact and legal polishing affect the surface in other ways.',
      takeaway:'The retention and contact-damage numbers are illustrative wear proxies—not measured percentages or a forecast of a particular ball.',
      source:sources.swing
    },
    {
      id:'cross-seam',category:'Aerodynamics',title:'What changes when you hold the ball cross-seam?',tag:'03 · Seam orientation',view:'top',
      variable:'Seam grip',base:{pace:115},a:{label:'Upright seam',detail:'+25° stable seam',options:{grip:'upright'}},b:{label:'Cross-seam',detail:'Transverse seam',options:{grip:'cross'}},
      held:'115 km/h · new Dukes · no spin · still air · same release',
      question:'Which grip creates greater sustained lateral seam-induced movement in this model?',
      choices:choices(['a','A: upright/angled seam'],['b','B: cross-seam'],['same','Both are equal']),
      correct:(a,b)=>Math.abs(Math.abs(a.swingCm)-Math.abs(b.swingCm))<.05?'same':Math.abs(a.swingCm)>Math.abs(b.swingCm)?'a':'b',
      metrics:[m.lateral,m.aero,m.regime],
      observation:(a,b)=>'Upright: '+side(a.swingCm)+'; cross-seam: '+side(b.swingCm)+'.',
      concept:'Seam orientation and flow asymmetry',equation:'Fₛ ∝ Cₛ; the grip preset changes the effective seam-force coefficient.',explain:'A stable angled seam can promote different flow behaviour on the two sides. The cross-seam preset deliberately reduces sustained seam-force coherence in this simplified model.',
      takeaway:'Cross-seam does not mean the real ball must travel perfectly straight. Its changing orientation and impact contact may create other effects that this preset does not resolve.',
      source:sources.swing
    },
    {
      id:'pitch-bounce',category:'Pitch physics',title:'Why does a soft pitch reduce the bounce?',tag:'04 · Restitution',view:'side',
      variable:'Pitch surface',base:{lab:'pitch',pace:130,seam:0,pitch:'hard'},a:{label:'Firm, dry pitch',detail:'Hard / dry preset',options:{pitch:'hard'}},b:{label:'Damp, soft pitch',detail:'Damp / soft preset',options:{pitch:'damp'}},
      held:'130 km/h · leather contact · no initial spin · identical flight and release angle',
      question:'Which delivery is modeled to arrive at the batter higher after the first bounce?',
      choices:choices(['a','A: firm, dry pitch'],['b','B: damp, soft pitch'],['same','Both bounce to the same height']),
      correct:(a,b)=>Math.abs(a.arrivalHeightCm-b.arrivalHeightCm)<.05?'same':a.arrivalHeightCm>b.arrivalHeightCm?'a':'b',
      metrics:[m.height,m.pace,m.rebound],
      observation:(a,b)=>'Arrival height is '+num(a.arrivalHeightCm,'cm',0)+' on A versus '+num(b.arrivalHeightCm,'cm',0)+' on B.',
      concept:'Coefficient of restitution',equation:'e = |v_z after| / |v_z before|; e is the modeled vertical rebound-to-impact speed ratio.',explain:'Restitution describes how much of the normal component of speed returns after impact. Surface deformation and tangential friction also affect rebound speed and spin. This experiment represents the two surface types using different illustrative coefficients.',
      takeaway:'In real cricket, moisture, soil, compaction, grass and impact angle interact. A surface label alone cannot predict the precise bounce.',
      source:sources.pitch
    },
    {
      id:'seam-contact',category:'Pitch physics',title:'How can the raised seam change rebound direction?',tag:'05 · Impact geometry',view:'top',
      variable:'First contact',base:{lab:'pitch',pitch:'green',pace:125,seam:0,landingAngle:45},a:{label:'Leather contact',detail:'Smooth shell impact',options:{seamHit:'leather'}},b:{label:'Seam contact',detail:'Raised seam · +45°',options:{seamHit:'seam'}},
      held:'Same firm grassy pitch · same 125 km/h delivery · no initial spin · same angle',
      question:'Which contact creates a greater change in horizontal heading at the first bounce in the model?',
      choices:choices(['a','A: leather contact'],['b','B: raised-seam contact'],['same','No difference']),
      correct:(a,b)=>Math.abs(Math.abs(a.bounceTurn)-Math.abs(b.bounceTurn))<.05?'same':Math.abs(a.bounceTurn)>Math.abs(b.bounceTurn)?'a':'b',
      metrics:[m.turn,m.kick,m.pace],
      observation:(a,b)=>'The first-bounce heading changes by '+signed(a.bounceTurn)+' on A and '+signed(b.bounceTurn)+' on B.',
      concept:'Oblique impact',equation:'Heading change = atan2(v_y after, v_x after) − atan2(v_y before, v_x before).',explain:'A raised seam changes the local geometry of contact. In this teaching model, its orientation creates a bounded change in rebound direction. The pitch and ball may both deform during an actual impact.',
      takeaway:'Seam movement occurs at contact, not in mid-air. The model seam kick is a demonstration, not a prediction of a particular seam landing.',
      source:sources.oblique
    },
    {
      id:'topspin',category:'Spin physics',title:'Why does topspin make the ball dip?',tag:'06 · Magnus effect',view:'side',
      variable:'Initial spin',base:{lab:'spin',pace:75,pitch:'dusty',seam:0,seamEffect:false},a:{label:'No initial spin',detail:'0 RPM',options:{spinAxis:'none',rpm:0}},b:{label:'Topspinner',detail:'1500 RPM',options:{spinAxis:'top',rpm:1500}},
      held:'75 km/h · same ball, pitch and release elevation · seam swing disabled',
      question:'Which ball dips more relative to an otherwise identical no-spin flight?',
      choices:choices(['a','A: no initial spin'],['b','B: topspin'],['same','Both fall along the same path']),
      correct:(a,b)=>Math.abs(a.dipCm-b.dipCm)<.05?'same':a.dipCm>b.dipCm?'a':'b',
      metrics:[m.dip,m.bounce,m.height],
      observation:(a,b)=>'Additional dip for B is '+m.dip.format(b.dipCm)+', measured before the spinning delivery or its zero-spin reference bounces.',
      concept:'Magnus force',equation:'F_M points along ω × v_rel; ω is angular velocity and v_rel is air-relative velocity.',explain:'A rotating ball interacts with the surrounding air. The modeled Magnus force is perpendicular to the spin axis and air-relative velocity. Topspin adds a downward component to gravity, so the ball can pitch sooner even from the same release.',
      takeaway:'The exact magnitude depends on speed, rotation, seam and air conditions. The diagram measures the simulator’s illustrative lift law, not a fitted prediction.',
      source:sources.spin
    },
    {
      id:'spin-turn',category:'Spin physics',title:'Why do off-break and leg-break turn differently?',tag:'07 · Spin axis and friction',view:'top',
      variable:'Spin axis',base:{lab:'spin',pace:75,rpm:1500,pitch:'dusty',seam:0,seamEffect:false},a:{label:'Right-arm off-break',detail:'1500 RPM',options:{spinAxis:'offbreak'}},b:{label:'Right-arm leg-break',detail:'1500 RPM',options:{spinAxis:'legbreak'}},
      held:'Equal RPM and speed · same pitch and release geometry · seam swing disabled',
      question:'From the bowler’s perspective, do these named spin presets change heading in the same or opposite directions at bounce?',
      choices:choices(['same','Same direction'],['opposite','Opposite directions'],['zero','Neither has a heading change']),
      correct:(a,b)=>a.bounceTurn*b.bounceTurn<0?'opposite':Math.abs(a.bounceTurn)+Math.abs(b.bounceTurn)<.05?'zero':'same',
      metrics:[m.turn,m.drift,m.dip],
      observation:(a,b)=>'The off-break changes heading '+signed(a.bounceTurn)+'; the leg-break changes heading '+signed(b.bounceTurn)+'.',
      concept:'Angular velocity and contact friction',equation:'v_contact = v + ω × r; friction opposes slip at the ground contact.',explain:'The spin axis sets the velocity of the ball surface at contact. Tangential friction can redirect the rebound; mirrored horizontal components produce opposed turn in these illustrative presets.',
      takeaway:'Actual finger and wrist spin vary continuously in axis, rate, seam and release. The labels here are representative axes rather than exact biomechanical models.',
      source:sources.spinTypes
    },
    {
      id:'release-angle',category:'Release geometry',title:'Is bowling wide of the crease the same as swing?',tag:'08 · Geometry vs force',view:'top',
      variable:'Lateral release position',base:{pace:125,seam:0,wind:0},a:{label:'Central release',detail:'Centre of crease',options:{releaseY:0}},b:{label:'Wide release',detail:'1.25 m right',options:{releaseY:1.25}},
      held:'Zero seam angle · no spin · still air · both deliveries aim at centre of batter plane',
      question:'With no lateral aerodynamic force, does starting wide automatically create swing relative to the intended aim line?',
      choices:choices(['a','Only the central release swings'],['b','Only the wide release swings'],['neither','Neither: the wide release changes geometry']),
      correct:(a,b)=>Math.abs(a.swingCm)<.05&&Math.abs(b.swingCm)<.05?'neither':Math.abs(a.swingCm)>Math.abs(b.swingCm)?'a':'b',
      metrics:[m.width,m.aim,m.lateral],
      observation:(a,b)=>'The wide release starts '+side(b.options.releaseY*100)+' away with an oblique initial aim. Its measured lateral movement is '+side(b.swingCm)+'.',
      concept:'Aimed line versus curved flight',equation:'Movement = actual lateral position − lateral position on the intended aim line.',explain:'Two different starting positions can point toward the same target. A non-parallel straight trajectory is not automatically swing. Swing is measured as departure from the intended line, not the distance from the pitch centre.',
      takeaway:'Over or around the wicket can change the batter’s viewing angle even before any aerodynamic or post-bounce movement occurs.',
      source:sources.swing
    },
    {
      id:'crosswind',category:'Aerodynamics',title:'Can wind alter the ball’s lateral movement?',tag:'09 · Relative airflow',view:'top',
      variable:'Crosswind',base:{pace:125,seam:0,grip:'cross'},a:{label:'Still air',detail:'0 m/s crosswind',options:{wind:0}},b:{label:'Crosswind to right',detail:'+5 m/s',options:{wind:5}},
      held:'125 km/h · cross-seam · no initial spin · same release and surface condition',
      question:'Which ball moves farther to the bowler’s right relative to its intended line?',
      choices:choices(['a','A: still air'],['b','B: wind to the right'],['same','Both move equally']),
      correct:(a,b)=>Math.abs(a.swingCm-b.swingCm)<.05?'same':a.swingCm>b.swingCm?'a':'b',
      metrics:[m.lateral,m.aero,m.arrival],
      observation:(a,b)=>'Still air produces '+side(a.swingCm)+'; the rightward crosswind case produces '+side(b.swingCm)+'.',
      concept:'Air-relative velocity',equation:'v_rel = v_ball − v_wind; the drag force acts opposite this relative velocity.',explain:'Aerodynamic forces depend on the ball’s velocity relative to the surrounding air rather than ground speed alone. A crosswind changes this velocity vector and can introduce lateral drag as well as affect effective seam angle.',
      takeaway:'Wind effects depend on direction and conditions. This is a single idealised example, not a universal prediction for a stadium.',
      source:sources.swing
    },
    {
      id:'powerplay',category:'Field tactics',title:'Can you use a death-over field during the powerplay?',tag:'10 · Playing conditions',kind:'field',view:'field',
      variable:'Match over',a:{label:'Over 4',detail:'Powerplay',over:4},b:{label:'Over 18',detail:'After powerplay',over:18},
      held:'Same nine fielders · right-handed striker · full-length men’s T20I · no penalty restrictions',
      question:'This formation places five fielders outside the 30-yard restriction area. In which situation does it pass the placement checks?',
      choices:choices(['a','Only A: over 4'],['b','Only B: over 18'],['both','Both situations']),
      correct:(a,b)=>a.inspection.valid&&b.inspection.valid?'both':b.inspection.valid?'b':'a',
      metrics:[m.out,m.limit,m.legal],
      observation:(a,b)=>'Five outside the ring in both cases. The modeled limits are '+a.inspection.limit+' in A and '+b.inspection.limit+' in B.',
      concept:'Fielding restrictions',equation:'A full-length T20I: outside-ring count ≤ 2 in overs 1–6; generally ≤ 5 afterward.',explain:'The first six overs of a standard 20-over men’s T20I impose a two-fielder outside-ring maximum. Later overs generally permit five. The identical formation can therefore be invalid during one phase and valid during another.',
      takeaway:'This is a standard full-length innings example. Rain-shortened matches, penalties and competition-specific conditions may change restrictions.',
      source:sources.rules
    }
  ];
  const byId=new Map(lessons.map(l=>[l.id,l]));
  function get(id){return byId.get(id)||lessons[0];}
  function run(id){
    const lesson=get(id);let a,b;
    if(lesson.kind==='field'){
      const field=T.formation('death','right').fielders;
      const create=over=>({fielders:field.map(p=>({...p})),over,format:'t20',hand:'right',inspection:T.inspect(field,'t20',over,'right')});
      a=create(lesson.a.over);b=create(lesson.b.over);
    }else{
      a=P.simulate({...base,...lesson.base,...lesson.a.options});
      b=P.simulateAtAngle({...base,...lesson.base,...lesson.b.options},a.angleDegrees);
    }
    return {lesson,a,b,correct:lesson.correct(a,b),observation:lesson.observation(a,b),metrics:lesson.metrics.map(m=>({label:m.label,a:m.format(m.read(a)),b:m.format(m.read(b)),aRaw:m.read(a),bRaw:m.read(b)}))};
  }
  function labLink(result,key){
    const r=result[key];
    if(result.lesson.kind==='field')return 'tactics.html?'+new URLSearchParams({f:r.format,o:String(r.over),h:r.hand,p:r.fielders.flatMap(f=>[f.x,f.y]).join(',')});
    return 'swing.html?'+new URLSearchParams({...r.options,view:result.lesson.view});
  }
  return Object.freeze({lessons,get,run,labLink});
});
