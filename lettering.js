import {SoftwareRenderer} from './software.js';

// A type case of monospace glyphs. Cache coverage once and reuse it at
// every frame, so frame time is independent of the browser's text layout.
const alphabet=".:;!|=+*cyrlx+=cYrn%&8@MWH#";
function typecase(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w*alphabet.length;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='bold '+Math.round(h*1.13)+'px monospace';
  const masks=[];
  for(let k=0;k<alphabet.length;k++){
    ctx.clearRect(0,0,w,h);
    ctx.fillText(alphabet[k],w/2,h*.51,w);
    const rgba=ctx.getImageData(0,0,w,h).data;
    const mask=new Uint8Array(w*h);
    for(let i=0;i<mask.length;i++){
      mask[i]=i>=w*(h-1)?13:Math.min(255,52+rgba[4*i+3]*1.3);
    }
    masks.push(mask);
  }
  return masks;
}

export class Lettering extends SoftwareRenderer{
  constructor(canvas){
    super(document.createElement('canvas'));
    this.output=canvas.getContext('2d');
  }
  resize(width,height){
    const canvas=this.output.canvas;
    canvas.style.width=width+'px';
    this.rows=Math.min(212,Math.max(122,Math.round(height/3.63)));
    this.cols=Math.round(this.rows*1.5*width/height);
    const scale=height*devicePixelRatio/this.rows>9?2:1;
    this.cw=scale===2?8:6;this.ch=scale===2?12:9;
    this.masks=typecase(this.cw,this.ch);
    canvas.width=this.cols*this.cw;canvas.height=this.rows*this.ch;
    this.frame=this.output.createImageData(canvas.width,canvas.height);
    this.setSize(this.cols*2,this.rows*2);
  }
  render(scene,cam,time){
    scene.updateMatrixWorld();cam.updateMatrixWorld();
    this.image.data.fill(0);this.depth.fill(Infinity);
    this.cameraMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    scene.traverseVisible(obj=>{
      if(!obj.isMesh||obj.material.transparent)return;
      const matrix=this.modelMatrix.multiplyMatrices(this.cameraMatrix,obj.matrixWorld);
      const view=this.viewMatrix.multiplyMatrices(cam.matrixWorldInverse,obj.matrixWorld);
      this.draw(obj.geometry,matrix.elements,view.elements);
    });
    this.print(time);
  }
  print(time){
    const {frame,rows,cols,cw,ch,masks}=this;
    const src=this.image.data,dst=frame.data,z=this.depth;
    dst.fill(0);
    const stride=cols*8;
    const crest=(time*.26%2.3)-.22;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const start=j*stride*2+i*8;
      let r=0,g=0,b=0,n=0,front=Infinity;
      // Resolve a two-by-two patch of the depth buffer to a single character.
      for(let k=0;k<4;k++){
        const p=start+(k%2)*4+(k>>1)*stride;
        if(!src[p+3])continue;
        r+=src[p];g+=src[p+1];b+=src[p+2];n++;
        front=Math.min(front,z[p>>2]);
      }
      if(!n)continue;
      const seed=Math.imul((i*6271+j*1231)^(j<<4),2654435761)>>>0;
      const noise=(seed%1024)/1024;
      const wave=1-j/rows+i/cols*.23-crest;
      const pulse=.15*Math.exp(-220*wave*wave);
      const value=Math.max(r,g,b)/(255*n);
      const level=Math.floor(Math.min(1,Math.max(0,value*.87+noise*.27-.08+pulse))*19);
      const index=Math.min(alphabet.length-1,level+(seed>>12&7));
      const mask=masks[index];
      // Small depth discontinuities cast a shadow on the next petals,
      // separating overlapping flowers even within a single colour palette.
      const sample=start>>2,up=cols*2;
      let shadow=0;
      for(let d=2;d<=6;d+=4){
        const cut=front-.004-d*.00072;
        if(z[sample-d*up]<cut)shadow+=.09;
        if(z[sample-d]<cut)shadow+=.075;
        if(z[sample+d]<cut)shadow+=.055;
        if(z[sample+d*up]<cut)shadow+=.042;
      }
      const leaf=g>r*1.15&&g>b*1.2;
      const coverage=leaf?.52+.142*n:.22+.199*n;
      const gain=coverage*(1+.107*noise+pulse)*(1-shadow)/n;
      const red=Math.min(255,r*gain),green=Math.min(255,g*gain),blue=Math.min(255,b*gain);
      for(let y=0;y<ch;y++){
        let p=((j*ch+y)*frame.width+i*cw)*4;
        for(let x=0;x<cw;x++,p+=4){
          dst[p]=red;dst[p+1]=green;dst[p+2]=blue;dst[p+3]=mask[y*cw+x];
        }
      }
    }
    this.output.putImageData(frame,0,0);
  }
}
