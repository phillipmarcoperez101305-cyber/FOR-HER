import * as T from './vendor/three.js';

export const palettes = [
  { name:'Sunset', rose:['ff789c','ff965b','fe396e','ff7066'], lily:['fff4cd','ffe3d0'], cosmos:['ff87ad','ffcb78','ff9cb3'], bow:'f883a6', glow:'ff819e' },
  { name:'Midnight Blue', rose:['668dff','9b99ff','5176ff','806cf8'], lily:['d4fdff','b7dfff'], cosmos:['87cdff','c3a2ff','9eb5ff'], bow:'879dfa', glow:'8d9fff' },
  { name:'Pastel Spring', rose:['faacdb','cbb0ff','ff9eb8','f6a2da'], lily:['fff6c7','e9daff'], cosmos:['e8baff','ffde94','fcabce'], bow:'d5aff9', glow:'eb94ff' },
  { name:'Crimson', rose:['e51c42','ff475c','c90c36','f03250'], lily:['ffb4a4','ff5565'], cosmos:['ff6575','ffb5ac','f73d53'], bow:'df214d', glow:'f73760' }
];
const {sin,cos,PI,pow,sqrt,abs,max,min}=Math, TAU=PI*2;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const rgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const mul=(a,k)=>a.map(c=>c*k);
const mix=(a,b,f)=>a.map((c,i)=>c+(b[i]-c)*f);
const sat=x=>min(max(x,0),1);
const white=[1,.985,.975], warm=[1,.82,.53], axial=V(0,0,1);
function rng(seed){
  return ()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}
}

// A whole blossom is one indexed mesh. Petals retain their individual surface
// coordinates so the material can draw very fine veins, margins and freckles.
class Form {
  constructor(){this.xyz=[];this.tint=[];this.uv=[];this.index=[]}
  grid(nx,ny,kind,fn){
    const start=this.xyz.length/3;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny,[p,col]=fn(u,v);
      this.xyz.push(p.x,p.y,p.z);this.tint.push(...col);this.uv.push(u,v,kind);
      if(j>0&&i>0){
        const n=start+j*(nx+1)+i;
        this.index.push(n-nx-2,n-nx-1,n,n-nx-2,n,n-1);
      }
    }
  }
  bead(p,rx,ry,rz,col,n=7,q=null){
    this.grid(n,Math.max(4,n-2),0,(u,v)=>{
      const t=u*TAU,s=v*PI;
      const pt=V(rx*cos(t)*sin(s),ry*sin(t)*sin(s),rz*cos(s));
      if(q)pt.applyQuaternion(q);
      return [pt.add(p),mul(col,.87+.2*cos(s))];
    })
  }
  line(points,r0,r1,c0,c1=c0,steps=12,sides=6){
    const curve=new T.CatmullRomCurve3(points);
    let a,b,p;
    this.grid(sides,steps,0,(u,t)=>{
      if(!u){
        p=curve.getPoint(t);
        const dir=curve.getTangent(t);
        a=V(0,0,0).crossVectors(dir,abs(dir.z)>.95?V(0,1,0):axial).normalize();
        b=V(0,0,0).crossVectors(a,dir);
      }
      const r=r0*(1-t)+r1*t,s=u*TAU;
      return [p.clone().addScaledVector(a,r*cos(s)).addScaledVector(b,r*sin(s)),mix(c0,c1,t)];
    });
    return curve;
  }
  build(material){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.tint,3));
    g.setAttribute('surface',new T.Float32BufferAttribute(this.uv,3));
    g.setIndex(this.index);g.computeVertexNormals();
    return new T.Mesh(g,material);
  }
}

export function botanicalMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    vertexShader:`
    attribute vec3 surface;
    varying vec3 n, tint, st;
    void main(){
      st=surface; tint=color; n=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec3 n, tint, st;
    float hash(vec2 s){return fract(sin(dot(s, vec2(14.341, 53.169))) * 41591.14);}
    void main(){
      vec3 N=normalize(n);
      if(N.z<0.)N=-N;
      vec3 light=normalize(vec3(-.48,.74,.54));
      float angle=dot(N,light);
      float rim=pow(max(0.,1.-N.z),2.4);
      float spec=max(dot(N,normalize(light+vec3(0.,0.,1.))),0.);
      float fill=max(0.,dot(N,normalize(vec3(.8,.4,.2))));
      vec3 c=tint;
      float u=st.x,v=st.y,kind=st.z;
      float x=u*2.-1.;
      if(kind>.5 && kind<3.5){
        float vein=sin((x+.04*sin(5.*v+2.*x)+.012*cos(24.*x))*64.) * sin(8.*x+v);
        c*=vec3(.89,.76,.81)+.26*angle+.105*fill+.025*vein;
        c+=tint*(.17*rim+.085*pow(spec,14.));
        float edge=max(0.,min(min(u,1.-u),1.-v));
        c+=vec3(1.,.92,.84)*(.19*exp(-edge*58.)+.055*rim)*smoothstep(.22,.88,v);
        if(kind>1.5 && kind<2.5){
          vec2 s=vec2(u*14.,v*19.);
          float r=hash(floor(s));
          vec2 d=fract(s)-vec2(.23+.56*hash(floor(s)+12.),.2+.6*hash(floor(s)+29.));
          float dotMask=(1.-smoothstep(.05,.17,length(d*vec2(1.1,.85))))*step(.60,r);
          c=mix(c,c*vec3(.77,.32,.43), dotMask*(1.-smoothstep(.26,.58,v)));
          c+=vec3(.08,.081,.05)*exp(-abs(x)*42.);
        }
      } else if(kind>3.5 && kind<4.5){
        c*=.75+.29*angle+.19*fill;
        c+=vec3(.36,.77,.57)*(.13*rim+.09*pow(spec,18.)+.18*exp(-abs(x)*55.));
        c+=vec3(.055,.095,.042)*pow(abs(x),10.);
        c+=.018*sin(68.*v-7.*abs(x));
      } else if(kind>4.5){
        c*=.72+.32*angle+.12*fill;
        c+=vec3(.98,.8,.88)*(.11*rim+.24*pow(spec,14.)+.09*pow(spec,55.));
        c+=vec3(1.,.68,.55)*(.21*smoothstep(.93,.98,abs(x))+.16*exp(-abs(abs(x)-.84)*55.));
      } else {
        c*=.79+.27*angle+.14*fill;
        c+=.095*pow(spec,12.)+.04*rim;
      }
      gl_FragColor=vec4(c,1.);
    }`
  });
}

function rose(form,base,random){
  const shadow=[base[0]*.46,base[1]*.12,base[2]*.38];
  // Radii, depth, angular span and rolled margin of successive whorls.
  let start=random()*TAU;
  const rows=[
    [5,1.0,.22,.91,.34],[5,.84,.39,.97,.26],[5,.68,.50,.96,.19],
    [4,.54,.58,1.17,.14],[4,.408,.627,1.18,.095],[3,.288,.66,1.42,.065],
    [3,.19,.684,1.43,.039],[2,.115,.706,1.88,.022],[2,.062,.709,1.93,.009]
  ];
  rows.forEach(([count,r,h,span,fold],row)=>{
    start+=2.4+random()*.41;
    for(let j=0;j<count;j++){
      const a=start+j*TAU/count, phase=random()*TAU;
      const tipColor=mix(base,white,.115+.15*r+.07*random());
      const lipColor=mix(tipColor,white,.26*r+.08);
      const body=mix(shadow,base,.83+.18*random());
      const wave=(random()-.5)*.11*r;
      form.grid(row<4?22:row<6?17:11,row<5?13:9,1,(u,t)=>{
        const x=u*2-1, edge=x*x;
        const roll=pow(t,5);
        const lobe=1-.41*edge-.12*pow(x,6)+.12*cos(x*5+phase);
        const theta=a+span*x*(.73+.27*sin(t*PI*.8))+.29*(1-t);
        const rr=r*(.11+.89*sin(t*1.45))*(1-.13*x-.17*edge)
          +fold*(roll*lobe-.52*t)+r*.036*roll*sin(9*x+phase);
        const z=-.32+(h+.32)*t-(.27*r+.043)*edge*t+(.049*cos(5*x+phase)*r+wave)*t
          -fold*roll*(.46-.49*edge+.08*sin(8*x+phase))+.044*x*r*t;
        let color=mix(shadow,body,pow(t,1.15));
        color=mix(color,tipColor,pow(t,4)*(.98-.38*edge));
        color=mix(color,lipColor,pow(t,14)*(.93-.2*edge));
        return [V(rr*cos(theta),rr*sin(theta),z),mul(color,1-.19*edge)];
      });
    }
  });
  form.bead(V(0,0,-.235),.38,.38,.14,shadow,16);
  form.bead(V(0,0,.58),.06,.06,.11,shadow);
}

function lily(form,base,random){
  const gold=[1,.57,.17],pollen=[1.4,.76,.23];
  const throat=mix(base,[1,.33,.29],.61);
  form.bead(V(0,0,-.128),.12,.12,.09,gold,12);
  const offset=random()*TAU;
  for(let i=0;i<6;i++){
    const top=i%2;
    const a=offset+i*PI/3, phase=random()*TAU;
    const len=(top?.94:1.04)+random()*.08,w=(top?.384:.307)+random()*.03;
    form.grid(20,22,2,(u,t)=>{
      const x=2*u-1, r=len*(.03+pow(t,1.21))*(1-.06*x*x);
      const y=w*x*pow(max(.00001,sin(PI*pow(t,1.25))),.79)+.037*sin(5*t+phase)*t;
      const z=-.13+.77*sin(t*2.47)-.22*pow(t,6)+.12*top*t
        +(.12*x*x-.09*abs(x))*sin(PI*t)+.114*x*t*sin(t*4+phase)
        +.026*sin(19*t+phase)*x*x;
      let color=mix(throat,base,sat(t*1.85));
      color=mix(color,white,.34*t+.11*abs(x));
      color=mix(color,gold,expFall(x,5)*(1-t)*.49);
      return [V(r*cos(a)-y*sin(a),r*sin(a)+y*cos(a),z),mul(color,.86+.21*t+.046*cos(x*5))];
    });
  }
  for(let i=0;i<7;i++){
    const a=i*TAU/6+.4, r=i===6?.09:.24+random()*.11;
    const tip=V(cos(a)*r,sin(a)*r,i===6?.99:.8+random()*.11);
    const m=V(.18*tip.x,.18*tip.y,.53);
    form.line([V(0,0,.01),m,tip],.017,.009,gold,[1.3,1.1,.76]);
    const q=new T.Quaternion().setFromAxisAngle(axial,a+.24);
    form.bead(tip,.028,.067,.034,i===6?[1.3,.91,.3]:pollen,9,q);
  }
}
function expFall(x,k){return Math.exp(-abs(x)*k)}
function cosmos(form,base,random){
  for(let i=0;i<9;i++){
    const a=i*TAU/9, phase=random()*TAU, l=.9+.13*random();
    const outer=mix(base,white,.12+random()*.34);
    form.grid(18,12,3,(u,t)=>{
      const x=u*2-1;
      const r=.077+(l-.055)*t-.09*pow(t,5)*x*x+.028*pow(t,5)*cos(3*PI*x+.4);
      const y=.349*x*pow(sin(pow(t,.97)*2.27),.8);
      const z=.11*t+.16*sin(t*2.84)*t+.07*x*x*t+.085*x*t+.038*sin(6*t+phase)*t+.025*cos(3*PI*x)*t+.072*t*t*sin(phase);
      let color=mix(mul(base,.48),base,sat(t*1.6));
      color=mix(color,outer,t*t);
      return [V(r*cos(a)-y*sin(a),r*sin(a)+y*cos(a),z),mul(color,1+.049*cos(x*9))];
    });
  }
  form.bead(V(0,0,.119),.255,.255,.145,[1,.51,.055],14);
  for(let i=0;i<89;i++){
    const a=i*2.4, r=sqrt(i/89)*.24;
    const p=V(r*cos(a),r*sin(a),.177+.097*sqrt(1-r*r/.059)+random()*.033);
    form.bead(p,.029,.029,.043,mix([1.2,.46,.08],[1.35,1.05,.35],random()),5);
  }
}

export function bloom(material,type,index,palette){
  const f=new Form(),random=rng(178+index*37);
  const list=palette[type],col=rgb(list[(type==="rose"?({0:2,2:1,4:0,8:3}[index]??index):type==="lily"?index>>1:index)%list.length]);
  if(type==='rose')rose(f,col,random);
  if(type==='lily')lily(f,col,random);
  if(type==='cosmos')cosmos(f,col,random);
  const unit=type==='rose'?1:.76;
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    f.grid(6,9,4,(u,t)=>{
      const x=(u*2-1)*.125*sin(PI*t),r=.04+unit*.63*t;
      return [V(r*cos(a)-x*sin(a),r*sin(a)+x*cos(a),-.39*unit+.33*unit*t*t+.13*t-.19*x*x),mix([.025,.16,.15],[.26,.52,.28],t)];
    });
  }
  f.bead(V(0,0,-.29*unit),.18,.18,.17,[.17,.36,.19]);
  return f.build(material);
}

// Each slot has a resting point, normal, roll and scale. New stems thread
// through the same knot, even when the flowers are viewed from behind.
export const initial=['rose','lily','rose','lily','rose','cosmos','cosmos','cosmos','rose'];
const slots=[
  [-.41,.83,1.09, -.16,.26,1, .12,1.02],
  [-1.34,1.84,.02, -.48,.54,.85, .16,1.17],
  [1.55,1.66,.07, .52,.55,.84, -.19,.96],
  [.998,.345,1.22, .32,.19,1, -.25,1.13],
  [.05,2.373,-.36, .13,.65,.83, -.5,1.03],
  [-1.39,-.065,.83, -.45,.025,.89, .45,.75],
  [2.432,.56,.25, .64,.20,.84, -.3,.78],
  [1.223,2.69,-.77, .39,.65,.82, .24,.64],
  [-2.19,.49,.125, -.55,.26,.93, -.26,.87],
  [.045,-.30,1.50, .01,.055,1, .12,.72],
  [-2.29,2.23,-.92, -.7,.68,.93, .61,.71],
  [2.54,1.87,-.98, .79,.51,.86, -.51,.72]
];
export const arrangedCount=slots.length;
export const knot=-1.69;
const stemLight=rgb('649b54'),stemDark=rgb('20452f');
const leafShades=['448b5b','308664','64a567','409577','558c68','85b778'];
function leaf(f,root,tip,w,roll,color){
  const delta=tip.clone().sub(root), len=delta.length(),dir=delta.clone().normalize();
  const side=V(dir.y,-dir.x,.02).normalize().applyAxisAngle(dir,roll);
  const up=V(0,0,0).crossVectors(side,dir);
  f.grid(8,12,4,(u,t)=>{
    const x=2*u-1,curve=sin(PI*t),width=w*x*pow(max(.00001,sin(PI*pow(t,.85))),.85);
    const height=len*(.14*curve-.13*abs(x)*curve*w+.029*x*t);
    const p=root.clone().addScaledVector(delta,t).addScaledVector(side,width).addScaledVector(up,height);
    let col=mix(mul(color,.28),color,pow(t,.83));
    return [p,mul(col,x>0?.93:1.08)];
  })
}
function pivotPoint(i){
  const a=i*2.399963,r=.049*sqrt(i+1);
  return V(r*cos(a),knot,r*sin(a));
}

// Larger arrangements use the golden angle between successive stems.
// The square-root radial spacing gives each flower roughly equal area.
// Vary depth and lean along the dome to keep the profile three-dimensional.
function placement(layout,i,count){
  const tall=layout===spray;
  if(count<=layout.length){
    const [x,y,z,dx,dy,dz,roll,base]=layout[i];
    // Give the central blooms more room and keep the outer flowers tucked
    // inside the frame as the bouquet turns.
    const outer=Math.abs(x)>1.65;
    const size=base*(outer?1.16:1.23);
    const height=tall?y*1.09-.05:y*1.085-.12;
    return [outer?x*.97:x,height,z,dx,dy,dz,roll,size];
  }
  const angle=i*PI*(3-sqrt(5))+.86;
  const r=sqrt((i+.45)/count),u=r*cos(angle),v=r*sin(angle);
  const size=(tall?3.25:2.72)/sqrt(count)*(.97+.055*cos(i*2.1));
  const x=u*((tall?3.09:3.47)-size);
  const y=(tall?.58:1.11)+v*((tall?3.38:2.31)-size);
  const z=(tall?1.67:1.49)-(tall?1.99:1.73)*r*r-.58*v;
  return [x,y,z,.77*u,.16+.52*v,1,angle+.32*cos(i),size*1.2];
}
export function plant(material,type,i,palette,count,head=bloom(material,type,i,palette)){
  const [x,y,z,dx,dy,dz,roll,size]=placement(slots,i,count),base=pivotPoint(i);
  const f=new Form();
  const normal=V(dx,dy,dz).normalize();
  const scale=size*(type==='rose'?1.04:type==='lily'?1:.94);
  head.quaternion.setFromUnitVectors(axial,normal);
  head.rotateZ(roll);head.scale.setScalar(scale);
  head.position.set(x,y,z);
  const neck=head.position.clone().addScaledVector(normal,-.32*scale);
  const middle=base.clone().lerp(neck,.54);
  middle.x+=.095*sin(i*3+.6);middle.y+=.07;middle.z-=.11;
  f.line([base,middle,neck,head.position.clone().addScaledVector(normal,-.235*scale)],.047,.033,stemLight,stemDark,18,9);
  const end=V(base.x*1.89-x*.11,knot-1.27-.31*sin(5*i+1),base.z*1.98-z*.1);
  const bottom=f.line([end,end.clone().lerp(base,.57),base],.043,.047,stemLight,stemDark,6,9);
  f.bead(bottom.getPoint(0),.044,.025,.044,rgb('abe48b'));
  const d=x>=0?1:-1;
  leaf(f,base.clone().lerp(neck,.32),V(x*.68+d*(1+sin(i)*.23),y*.48-.24,z*.58-.43),.26,sin(i)*.55,rgb(leafShades[i%6]));
  leaf(f,base.clone().lerp(neck,.51),V(x-d*.93,y+.22,z-.84),.31,.8*cos(i),rgb(leafShades[(i+2)%6]));
  const stem=f.build(material);
  // Anchor the group at the knot so growth and breeze never detach flowers.
  const group=new T.Group();
  group.position.y=knot;stem.position.y=-knot;head.position.y-=knot;
  group.add(stem,head);
  return {group,head,stem};
}

export function foliage(material,count){
  const f=new Form(),random=rng(8991);
  const r= min(1,.30+count*.11);
  const leaves=[
    [-3.29,.12,.16,.19,-.31],[-2.63,-.38,.03,.29,-.5],[-2.08,-.85,.35,.245,.35],
    [-3.28,1.15,-.34,.24,.42],[-2.77,1.81,-.97,.21,-.35],[-1.82,2.81,-1,.21,-.2],
    [-1.08,3.17,-1.1,.21,.31],[-.52,3.37,-1,.14,.9],[.89,3.15,-1.46,.24,-.45],
    [1.98,2.84,-1.04,.185,.51],[2.68,2.3,-1.12,.27,.29],[3.04,1.58,-.22,.234,-.25],
    [3.35,.86,-.33,.19,-.22],[3.28,-.04,-.12,.224,.46],[2.79,-.59,.19,.255,.56],
    [2.09,-.93,.32,.195,-.31],[1.55,-1.01,.12,.18,.13],[-1.56,-1.03,.11,.16,-.28],
    [-2.91,.67,-1,.38,.42],[-1.9,1.04,-1.47,.46,.64],[2.68,1.24,-1.49,.37,.28],
    [1.53,1.64,-1.81,.37,-.57],[.63,2.42,-1.84,.32,.57],[-.88,2.12,-1.84,.45,-.4],
    [-.48,.05,-1.89,.45,.61],[.52,.69,-1.93,.38,-.71],
    [-1.91,.09,-1.41,.43,-.5],[1.79,.19,-1.38,.43,-.52]
  ];
  leaves.forEach(([x,y,z,w,roll],i)=>{
    const target=V(x*r,y*r,z*r),base=pivotPoint(i%10);
    const pt=base.clone().lerp(target,.52);
    pt.x-=Math.sign(x)*.13;pt.z-=.22;
    f.line([base,pt,pt.clone().lerp(target,.24)],.026,.014,stemDark,stemLight,9);
    leaf(f,pt,target,w*r,roll,rgb(leafShades[i%6]));
  });
  // Airy sprigs of baby's breath interleaved with the main blooms.
  const sprays=[
    [-3.18,1.91,-.74,-.42],[-2.36,2.83,-1,-.36],[-.57,3.39,-.95,-.28],
    [2.22,2.88,-1,.3],[3.27,1.42,-.21,.49],[3.34,.32,.17,.32],
    [-3.17,-.16,.43,-.21],[2.18,-.64,.92,.45],[-1.83,-.71,.86,-.2],
    [-.27,-.59,1.23,.13],[.69,1.82,.84,.15],[-1.47,.84,1.03,-.21]
  ];
  sprays.forEach(([x,y,z,d],j)=>{
    const top=V(x*r,y*r,z*r),base=pivotPoint(j);
    const mid=base.clone().lerp(top,.62);mid.x-=d*.63;
    if(j>8)mid.y-=.15;
    const twig=rgb('9eaa68');
    const curve=f.line([base,mid,top],.018,.007,stemDark,twig,15,5);
    const total=j>8?4:7;
    for(let k=0;k<total;k++){
      const h=.54+.425*(k+1)/total;
      let point=curve.getPoint(h);
      const sign=k%2?-1:1;
      const p=point.clone().add(V((.13+random()*.26)*sign,.1+.24*random(),random()*.22));
      const bend=point.clone().lerp(p,.5).add(V(0,.046,0));
      f.line([point,bend,p],.011,.005,twig,twig,5,4);
      if(k===0||k===3){
        leaf(f,point,p.clone().add(V(sign*.28,.12,.03)),.105,.32*sign,rgb(leafShades[(j+k)%6]));
      }else{
        for(let b=0;b<3;b++){
          const s=.018+random()*.036;
          const q=b===0?p:p.clone().add(V((random()-.5)*.22,.17*random(),.04));
          if(b!==0)f.line([bend,q],.007,.004,twig,twig,2,3);
          const tint=mix([1.27,.84,.59],[1.37,1.24,1.12],random());
          f.bead(q,s,s*1.23,s,tint,5);
          if(s>.037)for(let a=0;a<3;a++)f.bead(q.clone().add(V(s*cos(a*2.1),s*sin(a*2.1),.015)),s*.63,s*.63,s*.6,tint,4);
        }
      }
    }
  })
  return f.build(material);
}

export function ribbon(material,palette){
  const f=new Form(),base=rgb(palette.bow),light=mix(base,white,.4),dark=mul(mix(base,[.56,.02,.20],.41),.76);
  // Satin strips fold over themselves. The cross section rotates on each
  // curve to carry the highlight from one edge of the ribbon to the other.
  function strip(points,twist){
    const path=new T.CatmullRomCurve3(points);
    let p,tangent,side,n,w,shade;
    f.grid(14,64,5,(u,t)=>{
      if(!u){
        p=path.getPoint(t);tangent=path.getTangent(t);
        const [width,angle,value]=twist(t);
        w=width;shade=value;
        const vec=V(1,0,0);
        side=vec.addScaledVector(tangent,-vec.dot(tangent)).normalize().applyAxisAngle(tangent,angle);
        n=V(0,0,0).crossVectors(tangent,side);
      }
      const x=2*u-1;
      const pos=p.clone().addScaledVector(side,w*x).addScaledVector(n,w*(.22*x*x+.038*cos(6*x+4*t)));
      if(t>.875)pos.addScaledVector(tangent,pow((t-.875)*8,2)*(.16*abs(x)-.07));
      const col=shade<.5?mix(dark,base,shade*2):mix(base,light,(shade-.5)*2);
      return [pos,mul(col,.99+.058*cos(x*5+.7))];
    })
  }
  for(const d of [-1,1]){
    const a=d===1?1.04:.98;
    const P=(x,y,z)=>V(d*x*a,knot+y*a,z);
    strip([P(.04,0,.34),P(.38,-.27,.41),P(.72,-.73,.34),P(1.16,-.84,.28),P(1.46,-1.03,.21),P(1.55,-1.35+d*.12,.24)],t=>[.138+t*.075,.18+1.02*sin(7.4*t+d*.51),.53+.26*sin(8*t-1)]);
    f.grid(18,56,5,(u,t)=>{
      const v=2*u-1,a=t*TAU;
      const arc=pow(sin(t*PI),.92);
      const w=.10+.16*arc;
      const x=.05+1.13*arc+.036*v*arc-.082*v*v*arc;
      const y=.235*arc+.226*sin(a)+w*v+.024*v*v*arc;
      const z=.57-.22*sin(a)-.036*arc +.053*v*v+.033*sin(v*5)*arc+.083*v*cos(a);
      const color=t<.49?mix(dark,base,.08+.46*cos(a)*cos(a)):mix(base,light,.41+.25*sin(3*a)+.12*v);
      return [P(x,y,z),mul(color,.96+.06*cos(v*5))];
    });
  }
  f.grid(28,12,5,(u,v)=>{
    const a=v*TAU,x=u*2-1,r=.243+.016*x*x;
    return [V(r*cos(a),knot+x*.184,r*sin(a)),mix(base,light,.32+.23*cos(x*6))];
  });
  f.grid(20,20,5,(u,v)=>{
    const a=v*TAU,x=u*2-1,r=.206+.019*cos(5*x)-.017*x*x;
    return [V(x*.181+.07*cos(a)*r,knot+r*cos(a),.57+r*sin(a)),mix(base,light,.35+.25*cos(x*4))];
  });
  f.bead(V(0,knot,.57),.177,.194,.194,base,14);
  return f.build(material);
}

// Small depth-tested lights share each bloom's local frame. They stay on the
// rim when a flower sways and disappear behind petals as the bouquet turns.
export function haloMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0}},
    vertexShader:`
      attribute vec4 light;
      attribute vec3 hue;
      varying vec2 coords;
      varying vec3 tint;
      varying vec2 intensity;
      uniform float clock;
      void main(){
        coords=uv*2.-1.;
        tint=hue;
        intensity=vec2(light.y*(.85+.15*sin(clock*1.7+light.z)),light.w);
        vec4 view=modelViewMatrix*vec4(position,1.);
        view.xy+=coords*light.x*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 coords,intensity;
      varying vec3 tint;
      void main(){
        float r=length(coords);
        float bloom=pow(max(0.,1.-r),2.7);
        float glint=0.;
        if(intensity.y>0.){
          vec2 a=abs(coords)*vec2(1.25,1.);
          glint=exp(-13.*r)+.7*exp(-abs(a.x*a.y)*219.-4.4*r);
        }
        gl_FragColor=vec4(tint+glint*.45,intensity.x*(bloom+glint));
      }`
  });
}

export function petalLights(material,type,index,palette){
  const data=[],tint=[],coords=[],position=[],indices=[];
  const random=rng(222+index*17);
  const hue=type==='lily'?[1,.62,.29]:rgb(palette.glow);
  function light(p,r,opacity,star=0,color=hue){
    const start=position.length/3,phase=random()*TAU;
    for(let k=0;k<4;k++){
      position.push(...p);coords.push(k%2,k>>1);
      tint.push(...color);data.push(r,opacity,phase,star);
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  light([0,0,.07],1.94,.48);
  for(let i=0;i<9;i++){
    const a=TAU*i/9+index*.66;
    light([.92*cos(a),.92*sin(a),type==='rose'?.16:.22],.69,.26);
  }
  for(let i=0;i<5;i++){
    const a=i*2.4+random(),r=.55+random()*.6;
    light([r*cos(a),r*sin(a),.39+random()*.36],.09+random()*.14,.92,1,[1,.78,.44]);
  }
  if(type!=='rose')light([0,0,type==='lily'?.76:.35],.63,.56,0,[1,.58,.12]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  g.setAttribute('light',new T.Float32BufferAttribute(data,4));
  g.setAttribute('hue',new T.Float32BufferAttribute(tint,3));
  g.setIndex(indices);
  return new T.Mesh(g,material);
}

// A taller, looser spray for the type-drawn arrangement. The longest stems
// and closed buds sit behind the open flowers, leaving the silhouette airy.
export const lilies=Array(10).fill('lily');
const spray=[
  // x, y, depth, facing, petal angle, size
  [-.10, 1.93, .69,  .025,.12,1, .03,1.64],
  [-1.03,.11,1.20, -.13,.12,1, .33,1.62],
  [ .93, .02,1.43,  .17,.06,1, .07,1.61],
  [-.16,-1.31,2.12, -.07,.05,1, -.21,1.66],
  [-1.73,1.13,-.20,-.53,.33,1, .08,1.23],
  [1.87,1.24,-.20,  .61,.23,1,-.35,1.12],
  [-1.24,2.82,-.46,-.34,.47,1, .31,1.00],
  [1.39,2.92,-.69,  .49,.72,1, .03,.94],
  [-1.98,-1.40,-.26,-.61,.19,1,.27,1.02],
  [2.00,-1.45,-.30, .66,.23,1,-.08,.93],
  [-2.14,-.05,-.12,-.71,.17,1, .04,.78],
  [2.21,.00,-.17,.71,.12,1,-.02,.76]
];
const accents=['ff2137','ff86e3','ffffec','ffebc3','ffdf4d','ed409a','fff3d6','ffed66','ffeb4b','ee1422','ff8ab6','ffa135'];
const green=[.59,1.14,.37], emerald=[.28,.76,.23], fresh=[.82,1.28,.62];
export const binding=-3.34;

function starLily(f,number,colour){
  const random=rng(number*341+92);
  const shade=number===2?[.45,.45,.13]:[colour[0]*.54,colour[1]*.25,colour[2]*.22];
  const gold=[1.28,.79,.21],pollen=[1.1,.67,.24];
  const dark=mul(shade,.55);
  f.bead(V(0,0,-.07),.13,.13,.10,dark,9);
  for(let i=0;i<6;i++){
    const a=i*PI/3+(random()-.5)*.042;
    const front=i%2, length=.995+.07*random(), width=.188+.038*front+.01*random();
    const twist=(random()-.5)*.17;
    // Taper both margins into a point, with a darker fold down each petal.
    f.grid(18,20,2,(u,t)=>{
      const x=2*u-1,e=abs(x),v=sin(t*PI);
      const spread=width*v*(.97+.19*t)+.024*(1-t);
      const r=.015+length*t-.026*e*e*v;
      const w=spread*x+.016*sin(4*t+i)*v;
      const depth=-.09+.37*sin(t*2.17)+.12*front*v-.111*t**6
        +v*(x*twist+.13*e*e-.14*e)+.01*sin(12*t+a)*x*x;
      let c=mix(shade,colour,sat(.07+t*2.12-.19*expFall(x,7)));
      const vein=.66*expFall(x,12)+.061*sin(x*25+t*.8);
      c=mul(c,.84+.125*front+.18*sin(t*2.26)+.11*x-vein-.24*e**4);
      if(random()<.18&&t<.35)c=mix(c,dark,.67);
      if(e>.94)c=mul(c,.85);
      return [V(r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),depth),c];
    });
  }
  for(let i=0;i<7;i++){
    const a=TAU*i/6+.48,r=i===6?.04:.196+random()*.102;
    const end=V(r*cos(a),r*sin(a),.68+.14*random());
    f.line([V(0,0,-.03),V(end.x*.55,end.y*.55,.47),end],.018,.012,shade,lighten(pollen),7,5);
    const q=new T.Quaternion().setFromAxisAngle(axial,a+.45);
    f.bead(end,.025,.05,.026,i===6?gold:[1.37,.78,.26],7,q);
  }
  for(let i=0;i<5;i++){
    const a=i*TAU/5;
    f.grid(6,7,4,(u,t)=>{
      const x=(2*u-1)*sin(PI*t)*.12,r=.48*t;
      return [V(r*cos(a)-x*sin(a),r*sin(a)+x*cos(a),-.21+.29*t*t),mix(emerald,green,t)];
    })
  }
  f.bead(V(0,0,-.145),.13,.13,.13,emerald,9);
}
function lighten(c){return mix(c,white,.26)}

export function textPlant(material,type,i,palette,count,head){
  const [x,y,z,dx,dy,dz,angle,size]=placement(spray,i,count);
  if(!head&&type==='lily'){
    const tint=palette===palettes[0]?accents[i%accents.length]:palette[type][i%palette[type].length];
    const body=new Form();
    starLily(body,i,rgb(tint));head=body.build(material);
  }else if(!head){
    head=bloom(material,type,i,palette);
  }
  const face=V(dx,dy,dz).normalize();
  head.quaternion.setFromUnitVectors(axial,face);head.rotateZ(angle);
  head.position.set(x,y-binding,z);head.scale.setScalar(size);
  const start=pivotPoint(i).multiplyScalar(1.76*min(1,sqrt(arrangedCount/count)));start.y=0;
  const end=head.position.clone().addScaledVector(face,-.13*size);
  const middle=start.clone().lerp(end,.58);
  middle.x+=.068*sin(6.7*i)+.035*x;
  middle.z-=.31;
  const f=new Form();
  const curve=f.line([V(start.x*1.64-.052*x,-.58+.082*cos(i*5),start.z*1.78),start,middle,end],.024,.014,fresh,green,20,6);
  const side=x<0?-1:1;
  const root=curve.getPoint(.38+.054*(i%4));
  const tip=V(side*(.86+.33*cos(i)+.34*abs(x)),.51+.265*(i%5),.16+cos(i)*.53);
  leaf(f,root,tip,.069+.018*sin(i),.42*cos(i),i%2?green:fresh);
  const upper=curve.getPoint(.63+(i%3)*.092);
  leaf(f,upper,upper.clone().add(V(-side*.67,.49*cos(i*.8)+.42,.16)),.081,.51*sin(i),fresh);
  const stem=f.build(material),group=new T.Group();
  group.position.y=binding;group.add(stem,head);
  const budFacing=V(dx*1.7+x*.66,1-.32*abs(x),.65+max(0,z)*.64).normalize();
  const closed=new T.Quaternion().setFromUnitVectors(face,budFacing).multiply(head.quaternion);
  return {stem,head,group,closed,opened:head.quaternion.clone()};
}

export function textFoliage(material,count,palette){
  const f=new Form(),tops=[];
  const r=min(1,.39+count*.085);
  for(let i=0;i<9;i++){
    const d=i%2===0?-1:1;
    const origin=V(d*(.1+.06*sin(i)),binding+.075*(i%4),.19*cos(i));
    const tip=V(d*r*(1.14+.94*abs(cos(i*1.34))),binding+r*(.34+(i%6)*.34),-.29+.67*sin(i*2.2));
    const p=origin.clone().lerp(tip,.27);
    f.line([origin,p],.021,.014,green,emerald,3,4);
    leaf(f,p,tip,.079+.023*abs(cos(i)),.41*sin(i),i%3?green:fresh);
  }
  const buds=[
    [-.55,3.90,-.98,-.29,.36,'bce46c'],[.04,3.46,-.68,.20,.81,'ffa297'],
    [.73,3.99,-1,.31,.36,'ff5b95'],[2.01,2.56,-.78,.62,.37,'a7db64'],
    [-2.03,2.36,-.87,-.57,.28,'ccf88a']
  ];
  buds.forEach(([x,y,z,tilt,length,col],i)=>{
    if(count<4||i>=count-1)return;
    const tip=V(x*r,y*r,z),base=V(x*.11,binding,0);
    const join=tip.clone().sub(V(sin(tilt)*.23,cos(tilt)*.23,0));
    const stalk=f.line([base,base.clone().lerp(tip,.65).add(V(x*.025,-.04,-.28)),join,tip],.021,.012,green,fresh,18,5);
    const root=stalk.getPoint(.48+.08*(i%3));
    leaf(f,root,root.clone().add(V(i%2?.65:-.6,.67,-.18)),.079,.4,green);
    const colour=rgb(i===1||i===2?palette===palettes[0]?col:palette.lily[i%2]:col);
    const top=new Form();
    for(let j=0;j<4;j++){
      top.grid(8,11,2,(u,t)=>{
        const rad=length*(.246*sin(t*PI)+.055+.14*t),a=j*PI/2+(u-.5)*1.84+.54*t;
        const p=V(rad*cos(a),length*t*(.84+.17*sin(u*PI)),rad*sin(a));
        p.applyAxisAngle(axial,-tilt);
        return [p,mix(mul(emerald,.52),colour,t*(1-.51*u))];
      });
    }
    const bud=top.build(material);
    bud.position.copy(tip);tops.push(bud);
  });
  const foliage=f.build(material);
  for(const bud of tops)foliage.add(bud);
  return foliage;
}
