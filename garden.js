import * as T from './vendor/three.js';
import {SoftwareRenderer} from './software.js';
import {Lettering} from './lettering.js';
import {arrangedCount,textPlant,textFoliage,binding,knot,plant,bloom,foliage,ribbon,botanicalMaterial,palettes,haloMaterial,petalLights} from './flowers.js?v=4';

const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos;
const {smoothstep,smootherstep}=T.MathUtils;
const cycle=8.05;
const delays=[.03,0,.015,.07,.21,.23,.47,.48,.29,.33,.45,.48];
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const dispose=group=>group.traverse(o=>{if(o.geometry)o.geometry.dispose()});
const $=id=>document.getElementById(id);
const glowColors=['#ffd98c','#ffb79f','#fff5b7','#faafd5'];
function fleck(ctx,x,y,r,c,star=0){
  if(r<.08)return;
  const fade=ctx.createRadialGradient(x,y,0,x,y,r*7);
  fade.addColorStop(0,c+'ee');fade.addColorStop(.13,c+'88');fade.addColorStop(.38,c+'27');fade.addColorStop(1,c+'00');
  ctx.fillStyle=fade;ctx.fillRect(x-r*7,y-r*7,r*14,r*14);
  ctx.fillStyle='#fff6d9';ctx.beginPath();ctx.arc(x,y,r*.67,0,TAU);ctx.fill();
  if(star){
    ctx.beginPath();ctx.moveTo(x,y-r*4.6);ctx.quadraticCurveTo(x+r*.34,y-r*.21,x+r*3,y);
    ctx.quadraticCurveTo(x+r*.34,y+r*.21,x,y+r*4.6);ctx.quadraticCurveTo(x-r*.34,y+r*.21,x-r*3,y);
    ctx.quadraticCurveTo(x-r*.34,y-r*.21,x,y-r*4.6);ctx.fill()
  }
}

export class Garden{
  constructor(canvas,angle,onTurn){
    this.letters=new Lettering($('letters'));this.canvas=canvas;this.angle=angle;this.pitch=0;this.onTurn=onTurn;
    this.scene=new T.Scene();this.camera=new T.OrthographicCamera(-4,4,4,-4,.1,80);
    this.camera.position.z=19;
    const options={alpha:true,antialias:true,powerPreference:'high-performance'};
    const context=canvas.getContext('webgl2',options);
    this.renderer=context?new T.WebGLRenderer({canvas,context,...options}):new SoftwareRenderer(canvas);
    this.frameInterval=context ? .016 : .04;
    this.material=botanicalMaterial();this.halos=haloMaterial();
    this.world=new T.Group();this.scene.add(this.world);
    this.blooms=[];this.time=0;this.last=0;this.velocity=0;this.needsPaint=true;
    this.dust=$('fireflies').getContext('2d');
    this.particles=Array.from({length:165},(_,i)=>({
      x:Math.random(),y:Math.random(),r:.45+Math.random()**2*2.2,
      phase:Math.random()*TAU,speed:.13+Math.random()*.48,star:i%11===0
    }));
    this.turning();
    motion.addEventListener('change',()=>{
      if(motion.matches)this.hold();
      this.needsPaint=true;
    });
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas);
    this.resize();this.render=this.render.bind(this);
    requestAnimationFrame(this.render);
  }
  previews(list){
    const icons=new T.Scene(),cam=new T.OrthographicCamera(-1.18,1.18,1.18,-1.18,.1,30);
    cam.position.z=6;
    this.renderer.setSize(144,144,false);
    list.forEach((name,i)=>{
      const flower=bloom(this.material,name,0,palettes[0]);
      flower.rotation.set(-.29,.22,i===1?.1:-.2);
      icons.add(flower);
      this.renderer.render(icons,cam);
      document.querySelector('[data-type='+name+'] img').src=this.canvas.toDataURL();
      icons.remove(flower);dispose(flower)
    });
    this.resize();
  }
  resize(){
    const canvas=this.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!h||!w)return;
    const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2600000/(w*h)));
    let span,side,offset;
    if(this.ascii){
      const viewWidth=Math.min(w,Math.ceil(h*1.05));
      this.letters.resize(viewWidth,h);
      span=Math.max(9.04,6.60*h/viewWidth);side=viewWidth/h*span/2;offset=.27;
    }else{
      this.renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
      span=Math.max(7.94,7.42*h/w);side=w/h*span/2;offset=.085;
    }
    Object.assign(this.camera,{left:-side,right:side,top:span/2+offset,bottom:-span/2+offset});
    this.camera.updateProjectionMatrix();
    const dust=this.dust.canvas;
    this.w=dust.clientWidth;this.h=dust.clientHeight;
    dust.width=this.w*ratio;dust.height=this.h*ratio;
    this.dust.setTransform(ratio,0,0,ratio,0,0);
    this.needsPaint=true;
  }
  setStyle(ascii){
    this.ascii=ascii;
    document.body.classList.toggle('ascii',ascii);
    $('letters').hidden=!ascii;
    this.palette=-1;this.resize();
  }
  // Start with the finished bouquet. After the first hold the same stems
  // grow back every eight seconds, until the viewer takes control.
  present(){
    if(this.ascii&&this.blooms.length&&!motion.matches)this.nextCycle=this.time+4.12;
  }
  hold(){
    this.nextCycle=null;
    this.manual=false;
    this.opened=-8;
    for(const item of this.blooms)item.at=-8;
    this.needsPaint=true;
  }
  replay(){
    this.velocity=0;
    this.startGrowth();
    this.manual=motion.matches;
    this.nextCycle=this.ascii&&!motion.matches&&!document.body.classList.contains('customizing')?this.time+cycle:null;
  }
  startGrowth(){
    this.opened=this.time;
    this.needsPaint=true;
    for(const [i,item] of this.blooms.entries()){
      item.at=this.time+(this.ascii?0:Math.min(.115,1.65/this.blooms.length)*i);
      item.speed=1;
    }
  }
  set(flowers,index,animate=false){
    const pal=palettes[index];
    document.documentElement.style.setProperty('--glow','#'+pal.glow);
    if(this.palette!==index){
      dispose(this.world);this.world.clear();this.blooms=[];this.palette=index;
      this.leaves=this.bow=null;
    }
    const reflow=flowers.length!==this.blooms.length&&Math.max(flowers.length,this.blooms.length)>arrangedCount;
    while(this.blooms.length>flowers.length){
      const old=this.blooms.pop();
      this.world.remove(old.group);dispose(old.group)
    }
    flowers.forEach((type,i)=>{
      const previous=this.blooms[i];
      if(previous&&!reflow)return;
      // Reuse the expensive petal meshes and their animation state when
      // resizing a large bouquet. Only the stems need a new shape.
      const make=this.ascii?textPlant:plant;
      const item=make(this.material,type,i,pal,flowers.length,previous?.head);
      if(previous){
        this.world.remove(previous.group);
        previous.stem.geometry.dispose();
      }
      item.at=previous?.at??(animate&&!motion.matches?this.time:-8);
      item.speed=previous?.speed??2.25;
      item.base=item.head.scale.x;
      if(this.ascii){
        item.points=previous?.points??item.head.geometry.attributes.position.array.slice();
        item.tints=previous?.tints??item.head.geometry.attributes.color.array.slice();
      }else if(!previous)item.head.add(petalLights(this.halos,type,i,pal));
      this.blooms[i]=item;this.world.add(item.group)
    });
    if(this.leaves){
      this.world.remove(this.leaves,this.bow);dispose(this.leaves);dispose(this.bow);
      this.leaves=this.bow=null;
    }
    if(flowers.length){
      this.leaves=(this.ascii?textFoliage:foliage)(this.material,flowers.length,pal);
      this.bow=ribbon(this.material,pal);
      if(this.ascii){
        this.bow.scale.setScalar(.44);
        this.bow.position.y=binding-knot*.44;
      }
      this.world.add(this.leaves,this.bow)
    }
    this.needsPaint=true;
  }
  turning(){
    const c=this.canvas;
    let start,last;
    c.onpointerdown=e=>{
      if(e.button||this.drag)return;
      this.hold();
      this.drag=e.pointerId;this.velocity=0;c.setPointerCapture(e.pointerId);
      last=start={x:e.clientX,y:e.clientY,time:performance.now(),p:this.pitch};
    };
    c.onpointermove=e=>{
      if(e.pointerId!==this.drag)return;
      const now=performance.now();
      const dx=(e.clientX-last.x)*5.3/Math.min(c.clientWidth,c.clientHeight);
      this.angle+=dx;this.pitch=T.MathUtils.clamp(start.p+(e.clientY-start.y)*.004,-.75,.68);
      if(dx)this.velocity=.6*this.velocity+.4*dx*1000/Math.max(12,now-last.time);
      last={x:e.clientX,y:e.clientY,time:now};this.needsPaint=true;
    };
    c.onpointerup=c.onpointercancel=c.onlostpointercapture=e=>{
      if(e.pointerId!==this.drag)return;
      this.drag=null;
      if(motion.matches||performance.now()-last.time>90)this.velocity=0;
      this.velocity=T.MathUtils.clamp(this.velocity,-2.7,2.7);
      this.onTurn();
    };
    c.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home'].includes(e.key))return;
      e.preventDefault();this.hold();this.velocity=0;
      if(e.key==='Home')this.angle=this.pitch=0;
      if(e.key==='ArrowRight')this.angle+=Math.PI/8;
      if(e.key==='ArrowLeft')this.angle-=Math.PI/8;
      if(e.key==='ArrowUp')this.pitch=Math.max(-.75,this.pitch-.1);
      if(e.key==='ArrowDown')this.pitch=Math.min(.68,this.pitch+.1);
      this.needsPaint=true;this.onTurn()
    };
    c.ondblclick=()=>{this.angle=this.pitch=this.velocity=0;this.needsPaint=true;this.onTurn()};
  }
  paintDust(t){
    const {w,h,dust:ctx}=this;
    ctx.clearRect(0,0,w,h);
    const n=this.ascii?Math.min(65,Math.round(w*h/24500)+10):Math.min(this.particles.length,Math.round(w*h/6700)+30);
    for(let i=0;i<n;i++){
      const p=this.particles[i],phase=p.phase+t*p.speed;
      const x=p.x*w+24*sin(phase),y=p.y*h+18*cos(phase)+12*sin(.32*t+p.phase);
      ctx.globalAlpha=.45+.32*sin(2*phase)+.21*cos(phase*3);
      if(this.ascii){
        ctx.globalAlpha*=.69*smoothstep(t-(this.opened??-8),2.78,3.8);
        fleck(ctx,x,y,p.r*.56,'#ffd696',i%8===0);
        continue;
      }
      fleck(ctx,x,y,p.r*(w<640?.81:1),glowColors[i%4],p.star)
    }
    ctx.globalAlpha=1;
  }
  growFlower(item,index,age){
    const {group,head,base,points,tints,closed,opened}=item;
    const delay=delays[index%delays.length];
    const height=1-(1-T.MathUtils.clamp((age-delay*.45)/1.06,0,1))**2.3;
    group.visible=height>0;
    if(!group.visible)return;
    group.scale.setScalar(height);
    const bud=smoothstep(age,1.02+delay*.5,2.1+delay*.42);
    head.visible=bud>0;
    if(!head.visible)return;
    const open=smoothstep(age,1.98+delay,3.45+delay);
    if(item.open===open&&item.bud===bud)return;
    item.open=open;item.bud=bud;
    head.scale.setScalar(base*(.1+.9*bud));
    head.quaternion.slerpQuaternions(closed,opened,open);
    const {position,color}=head.geometry.attributes;
    const light=.34+.26*bud+.4*open;
    // Move the vertices from a tapered bud to the original 3D blossom.
    // All geometry stays in the local coordinate system of its own stem.
    for(let v=0;v<points.length;v+=3){
      const x=points[v],y=points[v+1],z=points[v+2];
      const radius=Math.hypot(x,y);
      const spread=open+(1-open)*(.72-.64*radius);
      position.array[v]=x*spread;position.array[v+1]=y*spread;
      position.array[v+2]=z*(.48+.52*open)+(1-open)*(radius*.68-.09);
      for(let k=0;k<3;k++)color.array[v+k]=tints[v+k]*light;
    }
    position.needsUpdate=color.needsUpdate=true;
    head.geometry.computeVertexNormals();
  }
  render(now){
    requestAnimationFrame(this.render);
    if(document.hidden)return;
    const dt=Math.min(.15,(now-this.last)/1000);
    if(!this.needsPaint&&((motion.matches&&!this.manual)||dt<(this.ascii?.031:this.frameInterval)))return;
    this.last=now;this.needsPaint=false;
    if(!motion.matches||this.manual)this.time+=dt;
    const t=this.time;
    if(this.nextCycle!=null&&t>=this.nextCycle){
      this.startGrowth();
      this.nextCycle=t+cycle;
    }
    if(this.manual&&t-this.opened>4)this.manual=false;
    if(!this.drag&&this.velocity){
      this.angle+=dt*this.velocity;
      this.velocity*=Math.exp(-7*dt);
      if(Math.abs(this.velocity)<.007){this.velocity=0;this.onTurn()}
    }
    const yaw=this.angle+.035*sin(t*.63);
    this.world.rotation.set(this.pitch+.017*sin(t*.83),yaw,.014*sin(t*.91),this.ascii?'XYZ':'YXZ');
    // The front lily leans toward the viewer. Keep it and its stamens in
    // frame as they sweep to either side on a narrow portrait screen.
    const turn=this.ascii?sin(yaw):0;
    this.world.position.x=-.88*turn**5;
    const diagonal=Math.abs(sin(2*yaw));
    const tilt=Math.abs(this.pitch);
    const margin=this.ascii?.047*turn**2+.057*diagonal:.035*diagonal+.166*tilt*diagonal;
    this.world.scale.setScalar(1-margin);
    this.world.position.y=.047*sin(t*1.34);
    if(this.leaves){
      const age=t-(this.opened??-8);
      const progress=this.ascii?1-(1-T.MathUtils.clamp(age/1.06,0,1))**2.3:smoothstep(age,0,1.18);
      this.leaves.scale.setScalar(progress);
      this.leaves.position.y=(this.ascii?binding:knot)*(1-progress);
      this.leaves.visible=progress>0;
      if(this.ascii){
        const buds=smoothstep(age,1.08,2.14);
        for(const bud of this.leaves.children){
          bud.visible=buds>0;
          bud.scale.setScalar(buds);
        }
        const bow=.44*smootherstep(age,.77,1.64);
        this.bow.visible=bow>0;
        this.bow.scale.setScalar(bow);
        this.bow.position.y=binding-knot*bow;
      }
    }
    this.blooms.forEach((item,i)=>{
      const {group,head,base,at}=item;
      const wave=t*.94+i*2.32;
      group.rotation.z=.009*cos(wave)+.012*sin(.97*t+.4);
      group.rotation.x=.008*sin(.71*wave);
      const age=t-at;
      if(this.ascii){
        this.growFlower(item,i,age*item.speed);
        return;
      }
      group.visible=age>0;
      const k=T.MathUtils.clamp(age*1.75,0,1);
      const growth=1+2.5*(k-1)**3+1.5*(k-1)**2;
      group.scale.setScalar(.06+.94*growth);
      head.scale.setScalar(base*(.85+.15*growth));
    });
    this.halos.uniforms.clock.value=t;
    this.paintDust(t);
    if(this.ascii)this.letters.render(this.scene,this.camera,t);
    else this.renderer.render(this.scene,this.camera);
  }
}
