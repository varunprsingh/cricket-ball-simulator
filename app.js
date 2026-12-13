(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const canvas = $('scene');
  // Qualitative, visually tuned parameters; not manufacturer measurements.
  // seam: height, width, maximum fractional flattening, thread relief
  // thread: width, stitch count, hand-stitch irregularity, wear rate
  // leather: linear RGB + lacquer intensity
  const BALL_PROFILES = {
    dukes: { name:'Dukes', description:'Prominent hand-stitched seam, deep burgundy leather.',
      spec:'6 hand-stitched rows', seam:[1.05,1.0,.42,.0050], thread:[1.02,68,.75,.72],
      leather:[.225,.0068,.012,.94], abrasion:.90, machineOuter:0 },
    sg: { name:'SG', description:'Broad upright seam, thick hand stitching, rich cherry-red leather.',
      spec:'6 hand-stitched rows', seam:[1.18,1.12,.49,.0056], thread:[1.13,70,.90,.84],
      leather:[.275,.008,.014,.91], abrasion:1.12, machineOuter:0 },
    kookaburra: { name:'Kookaburra', description:'Lower seam profile, closely spaced regular outer stitching, lacquered red leather.',
      spec:'Hand-sewn centre + machine outer rows', seam:[.70,.86,.80,.0035], thread:[.90,68,.23,1.08],
      leather:[.308,.012,.012,1.0], abrasion:1.00, machineOuter:1 }
  };
  const state = { playing: false, slow: false, rpm: 120, axis: 'seam', ballType: 'dukes',
    overs: 0, batHits: 3, batPower: 'mixed', light: 100, zoom: 100, yaw: -0.28, pitch: 0.18, spin: 0 };
  const defaults = { ...state };
  const BAT_POWER={defensive:.55,mixed:1,attacking:1.65};
  // Restore ball settings when navigating back from Swing Lab.
  if (typeof URLSearchParams !== 'undefined' && window.location) {
    const q=new URLSearchParams(window.location.search);
    if (Object.hasOwn(BALL_PROFILES,q.get('ball'))) state.ballType=q.get('ball');
    if (q.has('overs') && Number.isFinite(+q.get('overs'))) state.overs=Math.round(Math.min(120,Math.max(0,+q.get('overs'))));
    if (q.has('batHits') && Number.isFinite(+q.get('batHits'))) state.batHits=Math.round(Math.min(6,Math.max(0,+q.get('batHits'))));
    if (Object.hasOwn(BAT_POWER,q.get('batPower'))) state.batPower=q.get('batPower');
    if(q.has('rpm')&&Number.isFinite(+q.get('rpm'))) state.rpm=Math.round(Math.min(1800,Math.max(0,+q.get('rpm')))/10)*10;
    if(q.has('light')&&Number.isFinite(+q.get('light'))) state.light=Math.min(150,Math.max(40,+q.get('light')));
    if(['seam','cross','back'].includes(q.get('axis'))) state.axis=q.get('axis');
    state.slow=q.get('slow')==='1';

  }
  // Cumulative contact-weighted visual damage proxy, not measured impact energy.
  const batDose=()=>1-Math.exp(-state.overs*state.batHits*BAT_POWER[state.batPower]/260);
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
  function fail(message) {
    $('error').hidden = false;
    $('error').textContent = message;
  }
  if (!gl) { fail('WebGL 2 is unavailable. Enable hardware acceleration or try a modern browser.'); return; }

  // All mesh and texture data is generated in code, including the seam relief.
  // Shared deterministic impact locations, including both halves and the seam.
  // These local masks are illustrative; they are not a reconstructed shot history.
  const batContactGLSL = `
    float batPatch(vec3 p,vec3 d){return smoothstep(.86,.985,dot(p,normalize(d)));}
    float batContactField(vec3 p){
      float mask=batPatch(p,vec3(.77,.56,.35));
      mask=max(mask,.85*batPatch(p,vec3(-.6,-.47,.75)));
      mask=max(mask,.9*batPatch(p,vec3(.35,-.83,-.42)));
      mask=max(mask,.7*batPatch(p,vec3(-.45,.72,-.52)));
      mask=max(mask,.92*batPatch(p,vec3(.94,.07,-.35)));
      mask=max(mask,.87*batPatch(p,vec3(-.86,-.04,-.52)));
      mask=max(mask,.67*batPatch(p,vec3(.02,.10,.98)));
      return mask;
    }`;
  const vertexSource = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aNormal;
    uniform mat3 uRotation;
    uniform mat4 uProjection;
    uniform float uDistance;
    uniform float uOvers;
    uniform float uBatDose;
    uniform vec4 uSeam;
    out vec3 vLocal;
    out vec3 vWorld;
    out vec3 vNormal;
    ${batContactGLSL}
    void main(){
      vLocal = aNormal;
      float y = abs(aNormal.y);
      float age=pow(clamp(uOvers/120.,0.,1.),.75);
      float theta=atan(aNormal.z,aNormal.x+1.e-7);
      float impact=.5+.27*sin(theta*9.+.8)+.20*sin(theta*17.-1.3);
      float batLocal=uBatDose*batContactField(aNormal);
      float localWear=clamp(age*.66*(.72+.28*impact)+uBatDose*.22+batLocal*.42,0.,1.);
      float yy=y/uSeam.y;
      // Two raised leather lips, a narrow recessed join, and a shallow
      // perpendicular quarter-seam groove in each of the two halves.
      float ridge=(.012*exp(-pow(yy/.125,4.0))
        +.027*exp(-pow(abs(yy-.037)/.034,2.0)))*uSeam.x
        -.007*exp(-pow(yy/.009,2.0));
      float quarter=abs(aNormal.y>0. ? aNormal.x : dot(aNormal,vec3(.966,0.,.259)));
      float quarterGroove=.0038*(1.+.28*age+.35*batLocal)*exp(-pow(quarter/(.009+.002*age+.002*batLocal),2.0))*smoothstep(.13,.20,y);
      // Small residual contact depressions; bulk elastic rebound is not simulated.
      float impactDent=.0026*batLocal*batLocal;
      vec3 position=aNormal*(1.0+ridge*(1.-uSeam.z*localWear)-quarterGroove-impactDent);
      vWorld = uRotation * position;
      vNormal = uRotation * aNormal;
      gl_Position = uProjection * vec4(vWorld - vec3(0.,0.,uDistance),1.);
    }`;

  const fragmentSource = `#version 300 es
    precision highp float;
    in vec3 vLocal;
    in vec3 vWorld;
    in vec3 vNormal;
    uniform float uOvers;
    uniform float uBatDose;
    uniform float uLight;
    uniform float uDistance;
    uniform vec4 uSeam;
    uniform vec4 uThread;
    uniform vec4 uLeather;
    uniform float uAbrasion;
    uniform float uMachineOuter;
    out vec4 fragColor;
    const float PI = 3.14159265359;
    ${batContactGLSL}
    float hash(vec3 p){
      p = fract(p * .3183099 + vec3(.11,.37,.73));
      p *= 17.0;
      return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
    }
    float noise(vec3 p){
      vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
        mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
        mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
        mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }
    float softbox(vec3 reflection,vec3 direction,float width,float height,float blur){
      vec3 right=normalize(cross(vec3(0.,1.,0.),direction));
      vec3 up=normalize(cross(direction,right));
      float x=abs(dot(reflection,right)), z=abs(dot(reflection,up));
      return (1.-smoothstep(width,width+blur,x))*(1.-smoothstep(height,height+blur,z))
        *smoothstep(.25,.75,dot(reflection,direction));
    }
    void main(){
      vec3 p = normalize(vLocal);
      vec3 N = normalize(cross(dFdx(vWorld),dFdy(vWorld)));
      if(dot(N,vNormal)<0.) N=-N;
      vec3 V = normalize(vec3(0.,0.,uDistance)-vWorld);
      vec3 L = normalize(vec3(-.57,.82,.92));
      vec3 H = normalize(L+V);
      float grain=noise(p*235.0), pores=noise(p*130.0);
      float mottling=noise(p*7.5), fine=noise(p*48.0);
      // Age is an illustrative number-of-overs proxy, not measured abrasion.
      // The seam divides the ball into two maintained/roughened hemispheres.
      float age=pow(clamp(uOvers/120.,0.,1.),.75);
      float polished=smoothstep(-.012,.012,p.y); // The positive hemisphere is always maintained.
      float batLocal=uBatDose*batContactField(p);
      float pitchWear=age*uAbrasion*mix(1.,.11,polished);
      float wear=clamp(pitchWear*.88+uBatDose*.055+batLocal*.22,0.,1.);
      // Clustered lacquer loss, rubbing marks and exposed red-brown hide.
      // Abrasion remains uneven even on the unmaintained hemisphere.
      float damageField=.68*mottling+.32*noise(p*19.);
      float wearPatch=smoothstep(.64-.36*wear,.75-.31*wear,damageField)*wear;
      float longScuff=smoothstep(.59,.76,noise(p*vec3(18.,91.,46.)))*wearPatch;
      float scratch=smoothstep(.69,.84,noise(p*vec3(122.,14.,72.)))*wear;
      float crossScratch=smoothstep(.71,.86,noise((p+vec3(.37,.11,.62))*vec3(21.,91.,133.)))*wear;
      float pit=smoothstep(.74,.90,pores)*wearPatch;
      vec3 leather=mix(uLeather.rgb,vec3(.15,.017,.013),age*.28);
      leather=mix(leather,vec3(.142,.028,.018),wear*.54);
      leather*=.95+.10*mottling+.03*fine+.025*grain;
      leather=mix(leather,vec3(.115,.025,.015),wearPatch*.62);
      leather=mix(leather,vec3(.31,.105,.060),clamp(longScuff*.63+scratch*.52+crossScratch*.30,0.,1.));
      leather=mix(leather,vec3(.066,.013,.008),pit*.5);
      // Bat-face contact can leave pressure scuffs, rubbed lacquer and fine
      // surface creases even on a hemisphere the fielders keep polishing.
      float batScuff=batLocal*smoothstep(.26,.72,noise(p*vec3(28.,43.,36.)));
      float compressionLine=batLocal*smoothstep(.68,.86,noise(p*vec3(130.,19.,49.)));
      leather=mix(leather,vec3(.33,.083,.046),batScuff*.60+compressionLine*.28);

      // Seam centered on the local equator. Stitches repeat around the sphere,
      // in three staggered rows on each side of the central leather join.
      float y=abs(p.y);
      float theta=atan(p.z,p.x)/(2.*PI)+.5;
      float yy=y/uSeam.y;
      float band=1.-smoothstep(.116,.15,yy);
      // Repeated pitch/bat contact abrades the seam independently of polishing.
      float impact=.5+.27*sin((theta-.5)*2.*PI*9.+.8)+.20*sin((theta-.5)*2.*PI*17.-1.3);
      float seamWear=clamp((age*.66*(.72+.28*impact)+uBatDose*.22+batLocal*.42)*(.55+.65*uSeam.z),0.,1.);
      float seamScuff=band*seamWear*smoothstep(.30,.75,noise(p*vec3(54.,100.,54.)));
      leather=mix(leather,leather*.65,band*.42);
      leather=mix(leather,vec3(.28,.073,.038),seamScuff*.75);
      float join=1.-smoothstep(.0024,.0065+seamWear*.002,yy);
      leather=mix(leather,vec3(.025,.005,.007),join*.92);
      // The two quarter seams are folded leather joins, not white stitching.
      float quarter=abs(p.y>0. ? p.x : dot(p,vec3(.966,0.,.259)));
      float quarterMask=smoothstep(.135,.20,y);
      float quarterLine=(1.-smoothstep(.0018,.0052+.0015*age,quarter))*quarterMask;
      float quarterEdge=(1.-smoothstep(.006,.013,quarter))*quarterMask;
      leather=mix(leather,leather*.75,quarterEdge*.36);
      leather=mix(leather,vec3(.035,.006,.006),quarterLine*.71);
      float stitch=0., hole=0., threadDetail=0., threadHeight=0., threadShadow=0., threadDirt=0., frayMask=0.;
      for(int i=0;i<3;i++){
        float outer=step(.5,float(i));
        float machine=outer*uMachineOuter;
        float center=(.026+float(i)*.034)*uSeam.y;
        float repeat=theta*uThread.y+float(i)*mix(.43,.50,machine)+(p.y<0. ? .29 : 0.);
        float cell=floor(repeat), t=fract(repeat);
        float variation=hash(vec3(cell,float(i),sign(p.y)));
        float irregularity=uThread.z*(1.-machine*.85);
        float stitchWear=clamp((age*.68*(.64+.36*impact)+uBatDose*.32+batLocal*.30)*uThread.w*(.72+.52*variation),0.,1.);
        float dy=(y-center-(variation-.5)*.0035*irregularity)/max(.004,.0095*uThread.x*(1.-.38*stitchWear));
        float dx=(t-.5+mix(.13,.025,machine)*dy)/(.39+.035*variation*irregularity);
        // Rounded cotton capsules: longer than wide, slightly diagonal,
        // sitting above stitch holes rather than painted dots.
        float shape=length(vec2(max(abs(dx)-.48,0.)/.52,dy));
        float aa=clamp(fwidth(shape)*.65,.035,.35);
        float s=1.-smoothstep(1.-aa,1.+aa,shape);
        // Fibre abrasion leaves ragged edges, flattened cords and intermittent
        // dark exposed sections, only at the most heavily worn local stitches.
        float fibreNoise=noise(p*950.+vec3(cell*.37,float(i)*8.,0.));
        float fray=(1.-smoothstep(1.,1.30,shape))*smoothstep(.53,.83,stitchWear)*smoothstep(.57,.78,fibreNoise);
        float wornGap=smoothstep(.78,.97,stitchWear)*smoothstep(.72,.91,noise(vec3(t*8.,cell*.23,float(i)+p.y)));
        s*=1.-wornGap*.87;
        stitch=max(stitch,s);
        frayMask=max(frayMask,fray*(1.-s));
        float h1=length(vec2((t-.085)/.105,(dy-.17)/.78));
        float h2=length(vec2((t-.915)/.105,(dy+.17)/.78));
        hole=max(hole,1.-smoothstep(.55,1.1,min(h1,h2)));
        float cylinder=sqrt(max(0.,1.-min(shape*shape,1.)));
        threadHeight=max(threadHeight,cylinder*s*uSeam.w*(1.-.68*stitchWear)*(1.-machine*.33));
        threadShadow=max(threadShadow,(1.-smoothstep(1.0,1.45,shape))*.53*(1.-.56*stitchWear));
        float twist=.82+.18*sin(dx*mix(23.,31.,machine)+dy*4.8);
        threadDetail=max(threadDetail,s*twist*(.92+.08*variation));
        threadDirt=max(threadDirt,s*clamp(stitchWear*.88+.14*age*variation+.15*seamScuff,0.,1.));
      }
      leather*=1.-threadShadow*.63;
      leather=mix(leather,vec3(.017,.004,.004),hole*.76);
      vec3 cotton=mix(vec3(.85,.79,.65),vec3(.23,.125,.071),threadDirt);
      vec3 base=mix(leather,cotton*(.69+.31*threadDetail),stitch);
      base=mix(base,vec3(.49,.33,.19),frayMask*.60);

      // Micro-relief is almost absent under intact lacquer; scratches and
      // individual thread cylinders perturb the reflected light when viewed close.
      float bump=(grain-.5)*(.00011+.0017*wear)+(pores-.5)*.0008*wear
        -.00065*scratch-.0005*pit+threadHeight-.0016*quarterLine+.0005*frayMask-.0007*compressionLine;
      vec3 roughNormal=normalize(cross(dFdx(vWorld)+N*dFdx(bump),dFdy(vWorld)+N*dFdy(bump)));
      if(dot(roughNormal,N)<0.) roughNormal=-roughNormal;
      N=normalize(mix(N,roughNormal,max(stitch,.20+.68*wear)));

      // Broad glossy highlight on the polished leather; wear reduces gloss.
      float ndl=max(dot(N,L),0.);
      float rim=pow(1.-max(dot(N,V),0.),3.);
      float grainShade=(grain-.5)*(.025+.22*wear)+(pores-.5)*(.02+.12*wear);
      float gloss=clamp(uLeather.a-wear*.90-wearPatch*.08-band*seamWear*.54-batScuff*.34,0.05,1.);
      vec3 reflection=reflect(-V,N);
      float key=softbox(reflection,L,.19,.37,mix(.53,.045,gloss));
      float secondary=softbox(reflection,normalize(vec3(.78,.32,.7)),.09,.29,mix(.49,.06,gloss));
      float spec=(key*.31+secondary*.095)*gloss*gloss;
      spec+=pow(max(dot(N,H),0.),mix(8.,110.,gloss))*.11*gloss;
      spec*=1.-stitch*.93;
      float softFill=max(dot(N,normalize(vec3(.85,-.2,.2))),0.);
      vec3 color=base*(.26+ndl*.85*uLight+softFill*.20+grainShade);
      color+=vec3(1.,.96,.89)*spec*uLight;
      color+=vec3(.16,.12,.098)*rim*.19;
      color*=1.-hole*.08;
      fragColor=vec4(pow(max(color,vec3(0.)),vec3(1./2.2)),1.);
    }`;

  function shader(type, source) {
    const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(message);
    }
    return s;
  }
  let program;
  try {
    const vs = shader(gl.VERTEX_SHADER, vertexSource), fs = shader(gl.FRAGMENT_SHADER, fragmentSource);
    program = gl.createProgram(); gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (error) { fail('Could not initialize the renderer: ' + error.message); console.error(error); return; }

  function sphere(latitudes = 240, longitudes = 256) {
    const vertices = [], indices = [];
    for (let i=0; i<=latitudes; i++) {
      const phi = Math.PI * i / latitudes;
      for (let j=0; j<=longitudes; j++) {
        const theta = 2*Math.PI*j/longitudes;
        vertices.push(Math.sin(phi)*Math.cos(theta), Math.cos(phi), Math.sin(phi)*Math.sin(theta));
      }
    }
    for (let i=0; i<latitudes; i++) for (let j=0; j<longitudes; j++) {
      const a=i*(longitudes+1)+j, b=a+longitudes+1;
      indices.push(a,a+1,b, a+1,b+1,b);
    }
    return { vertices:new Float32Array(vertices), indices:new Uint16Array(indices) };
  }
  const mesh=sphere(), vao=gl.createVertexArray(); gl.bindVertexArray(vao);
  const vbo=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,vbo); gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  const ibo=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
  const uniforms={}; for(const name of ['uRotation','uProjection','uDistance','uOvers','uBatDose','uLight','uSeam','uThread','uLeather','uAbrasion','uMachineOuter']) uniforms[name]=gl.getUniformLocation(program,name);
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0,0,0,0);

  // Matrices are column-major, matching GLSL; rotations operate in local space.
  const rx=a=>[1,0,0,0,Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a)];
  const ry=a=>[Math.cos(a),0,-Math.sin(a),0,1,0,Math.sin(a),0,Math.cos(a)];
  const rz=a=>[Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a),0,0,0,1];
  function multiply(a,b){const r=new Float32Array(9);for(let c=0;c<3;c++)for(let row=0;row<3;row++)for(let k=0;k<3;k++)r[c*3+row]+=a[k*3+row]*b[c*3+k];return r;}
  function perspective(aspect){
    const near=.1,far=30,f=1/Math.tan(Math.PI/9);
    return new Float32Array([f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)/(near-far),-1, 0,0,2*far*near/(near-far),0]);
  }
  function clamp(x,min,max){return Math.min(max,Math.max(min,x));}
  const initialSeamOrientation=65*Math.PI/180;
  let dirty=true, previous=performance.now(), frameId=0;
  function render(now){
    const dt=Math.min(.1,(now-previous)/1000);previous=now;
    if(state.playing){state.spin=(state.spin+dt*state.rpm*Math.PI/30*(state.slow?.1:1))%(2*Math.PI);dirty=true;}
    const dpr=Math.min(window.devicePixelRatio||1,2), width=Math.max(1,Math.round(canvas.clientWidth*dpr)), height=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;dirty=true;}
    if(dirty){
      gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      const spin=state.axis==='seam'?ry(state.spin):state.axis==='cross'?rx(state.spin):rz(state.spin);
      const model=multiply(multiply(multiply(ry(state.yaw),rx(state.pitch)),rz(initialSeamOrientation)),spin);
      const aspect=width/height, distance=3.90/(state.zoom/100)*Math.max(1,1/aspect);
      gl.useProgram(program);gl.bindVertexArray(vao);
      gl.uniformMatrix3fv(uniforms.uRotation,false,model);gl.uniformMatrix4fv(uniforms.uProjection,false,perspective(aspect));
      gl.uniform1f(uniforms.uDistance,distance);gl.uniform1f(uniforms.uOvers,state.overs);gl.uniform1f(uniforms.uBatDose,batDose());gl.uniform1f(uniforms.uLight,state.light/100);
      const profile=BALL_PROFILES[state.ballType];
      gl.uniform4fv(uniforms.uSeam,profile.seam);gl.uniform4fv(uniforms.uThread,profile.thread);gl.uniform4fv(uniforms.uLeather,profile.leather);
      gl.uniform1f(uniforms.uAbrasion,profile.abrasion);gl.uniform1f(uniforms.uMachineOuter,profile.machineOuter);
      gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0);dirty=false;
    }
    frameId=requestAnimationFrame(render);
  }

  const bindings={rpm:' RPM',overs:' overs',batHits:'',light:'%'};
  function syncCondition(){
    const profile=BALL_PROFILES[state.ballType], age=Math.pow(state.overs/120,.75);
    const contact=batDose();
    const seamLoss=Math.min(1,age*.66*.86+contact*.35)*profile.seam[2];
    const threadAge=Math.min(1,(age*.68*.82+contact*.43)*profile.thread[3]);
    $('modelName').textContent=profile.name.toUpperCase();
    $('ageBadge').textContent=state.overs===0?'NEW BALL':state.overs+' OVERS';
    $('roughLabel').textContent=state.overs<1?'Fresh leather':state.overs<25?'Light scuffs':state.overs<60?'Developing wear':'Weathered leather';
    $('roughSwatch').style.setProperty('--rough-sat',String(1-.45*age));
    $('roughSwatch').style.setProperty('--rough-opacity',String(1-.18*age));
    for(const button of document.querySelectorAll('[data-age]'))button.setAttribute('aria-pressed',String(+button.dataset.age===state.overs));

    $('ballDescription').textContent=profile.description;$('seamSpec').textContent=profile.spec;
    $('batTotal').value=String(state.overs*state.batHits);
    $('seamCondition').value=seamLoss<.13?(profile.machineOuter?'Low / intact':'Raised'):seamLoss<.30?'Wearing':seamLoss<.50?'Rounded':'Flattened';
    $('threadCondition').value=threadAge<.12?'Fresh':threadAge<.38?'Discoloured':threadAge<.55?'Abraded':'Frayed';
    // The selected physical condition becomes the starting scenario in Swing Lab.
    if(typeof URLSearchParams!=='undefined'){
      const params={ball:state.ballType,overs:String(state.overs),batHits:String(state.batHits),batPower:state.batPower};
      for(const lab of ['swing','pitch','spin'])$(lab+'Link').href='swing.html?'+new URLSearchParams({...params,lab}).toString();
      document.querySelector('.lab-tabs a[href^="tactics.html"]').href='tactics.html?'+new URLSearchParams(params).toString();
    }
  }
  function setRange(name,value){state[name]=Number(value);$(name).value=state[name];$(name+'Value').value=state[name]+bindings[name];if(name==='overs'||name==='batHits')syncCondition();dirty=true;}
  for(const button of document.querySelectorAll('[data-age]'))button.addEventListener('click',()=>setRange('overs',+button.dataset.age));
  $('shareSetup').addEventListener('click',()=>CherryUI.share($('shareSetup'),{ball:state.ballType,overs:state.overs,batHits:state.batHits,batPower:state.batPower,rpm:state.rpm,axis:state.axis,light:state.light,slow:state.slow?'1':'0'}));
  for(const name of Object.keys(bindings)) $(name).addEventListener('input',e=>setRange(name,e.target.value));
  $('axis').addEventListener('change',e=>{state.axis=e.target.value;dirty=true;});
  $('ballType').addEventListener('change',e=>{if(!BALL_PROFILES[e.target.value])return;state.ballType=e.target.value;syncCondition();dirty=true;});
  $('batPower').addEventListener('change',e=>{if(!BAT_POWER[e.target.value])return;state.batPower=e.target.value;syncCondition();dirty=true;});
  function syncButtons(){
    $('play').textContent=state.playing?'Ⅱ  Pause ball':'▶  Spin ball';
    $('play').setAttribute('aria-pressed',state.playing);
    $('slow').setAttribute('aria-pressed',state.slow);
  }
  $('play').addEventListener('click',()=>{state.playing=!state.playing;syncButtons();});
  $('slow').addEventListener('click',()=>{state.slow=!state.slow;syncButtons();});
  $('home').addEventListener('click',()=>{state.yaw=defaults.yaw;state.pitch=defaults.pitch;state.zoom=defaults.zoom;dirty=true;});
  $('reset').addEventListener('click',()=>{Object.assign(state,defaults);for(const name of Object.keys(bindings))setRange(name,state[name]);$('axis').value=state.axis;$('ballType').value=state.ballType;$('batPower').value=state.batPower;syncCondition();syncButtons();dirty=true;});

  let pointer=null;
  canvas.addEventListener('pointerdown',e=>{if(pointer!==null)return;pointer={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(pointer===null||pointer.id!==e.pointerId)return;state.yaw+=(e.clientX-pointer.x)*.009;state.pitch=clamp(state.pitch+(e.clientY-pointer.y)*.009,-Math.PI/2,Math.PI/2);pointer.x=e.clientX;pointer.y=e.clientY;dirty=true;});
  for(const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,e=>{if(pointer?.id===e.pointerId)pointer=null;});
  canvas.addEventListener('keydown',e=>{
    const actions={ArrowLeft:()=>state.yaw-=.12,ArrowRight:()=>state.yaw+=.12,ArrowUp:()=>state.pitch=clamp(state.pitch-.12,-Math.PI/2,Math.PI/2),ArrowDown:()=>state.pitch=clamp(state.pitch+.12,-Math.PI/2,Math.PI/2),'+':()=>state.zoom=clamp(state.zoom+5,70,145),'=':()=>state.zoom=clamp(state.zoom+5,70,145),'-':()=>state.zoom=clamp(state.zoom-5,70,145)};
    if(Object.hasOwn(actions,e.key)){e.preventDefault();actions[e.key]();dirty=true;}
  });
  canvas.addEventListener('wheel',e=>{e.preventDefault();state.zoom=Math.round(clamp(state.zoom-e.deltaY*.06,70,145));dirty=true;},{passive:false});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelAnimationFrame(frameId);fail('Graphics context lost. Reload the page to restore the simulator.');});
  for(const name of Object.keys(bindings))setRange(name,state[name]);$('axis').value=state.axis;$('ballType').value=state.ballType;$('batPower').value=state.batPower;syncCondition();syncButtons();frameId=requestAnimationFrame(render);
})();
