import * as T from './vendor/three.js';
import {SoftwareRenderer} from './software.js';
import {plant,bloom,foliage,ribbon,botanicalMaterial,palettes,haloMaterial,petalLights} from './flowers.js';

const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos;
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
    this.canvas=canvas;this.angle=angle;this.pitch=0;this.onTurn=onTurn;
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
    this.renderer.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    const span=Math.max(7.67,7.38*h/w),side=w/h*span/2;
    Object.assign(this.camera,{left:-side,right:side,top:span/2-.10,bottom:-span/2-.10});
    this.camera.updateProjectionMatrix();
    const dust=this.dust.canvas;
    this.w=dust.clientWidth;this.h=dust.clientHeight;
    dust.width=this.w*ratio;dust.height=this.h*ratio;
    this.dust.setTransform(ratio,0,0,ratio,0,0);
    this.needsPaint=true;
  }
  set(flowers,index,animate=false){
    const pal=palettes[index];
    document.documentElement.style.setProperty('--glow','#'+pal.glow);
    if(this.palette!==index){
      dispose(this.world);this.world.clear();this.blooms=[];this.palette=index;
      this.leaves=this.bow=null;
    }
    while(this.blooms.length>flowers.length){
      const old=this.blooms.pop();
      this.world.remove(old.group);dispose(old.group)
    }
    flowers.forEach((type,i)=>{
      if(!this.blooms[i]){
        const item=plant(this.material,type,i,pal);
        item.at=animate&&!motion.matches?this.time:-2;
        item.base=item.head.scale.x;
        item.head.add(petalLights(this.halos,type,i,pal));
        this.blooms.push(item);this.world.add(item.group)
      }
    });
    if(this.leaves){
      this.world.remove(this.leaves,this.bow);dispose(this.leaves);dispose(this.bow);
      this.leaves=this.bow=null;
    }
    if(flowers.length){
      this.leaves=foliage(this.material,flowers.length);
      this.bow=ribbon(this.material,pal);
      this.world.add(this.leaves,this.bow)
    }
    this.needsPaint=true;
  }
  turning(){
    const c=this.canvas;
    let start,last;
    c.onpointerdown=e=>{
      if(e.button||this.drag)return;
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
      e.preventDefault();this.velocity=0;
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
    const n=Math.min(this.particles.length,Math.round(w*h/6700)+30);
    for(let i=0;i<n;i++){
      const p=this.particles[i],phase=p.phase+t*p.speed;
      const x=p.x*w+24*sin(phase),y=p.y*h+18*cos(phase)+12*sin(.32*t+p.phase);
      ctx.globalAlpha=.45+.32*sin(2*phase)+.21*cos(phase*3);
      fleck(ctx,x,y,p.r*(w<640?.81:1),glowColors[i%4],p.star)
    }
    ctx.globalAlpha=1;
  }
  render(now){
    requestAnimationFrame(this.render);
    if(document.hidden)return;
    const dt=Math.min(.15,(now-this.last)/1000);
    if(!this.needsPaint&&(motion.matches||dt<this.frameInterval))return;
    this.last=now;this.needsPaint=false;
    if(!motion.matches)this.time+=dt;
    const t=this.time;
    if(!this.drag&&this.velocity){
      this.angle+=dt*this.velocity;
      this.velocity*=Math.exp(-7*dt);
      if(Math.abs(this.velocity)<.007){this.velocity=0;this.onTurn()}
    }
    this.world.rotation.set(this.pitch+.017*sin(t*.83),this.angle+.035*sin(t*.63),.014*sin(t*.91),'YXZ');
    this.world.position.y=.047*sin(t*1.34);
    this.blooms.forEach(({group,head,base,at},i)=>{
      const wave=t*.94+i*2.32;
      group.rotation.z=.009*cos(wave)+.012*sin(.97*t+.4);
      group.rotation.x=.008*sin(.71*wave);
      const k=Math.min(1,(t-at)*1.75);
      const growth=1+2.5*(k-1)**3+1.5*(k-1)**2;
      group.scale.setScalar(.06+.94*growth);
      head.scale.setScalar(base*(.85+.15*growth));
    });
    this.halos.uniforms.clock.value=t;
    this.paintDust(t);
    this.renderer.render(this.scene,this.camera);
  }
}
