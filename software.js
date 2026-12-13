import {Matrix4} from './vendor/three.js';

// Orthographic, double-sided triangle renderer for browsers without WebGL 2.
// It projects the same Three.js meshes, with simpler per-vertex lighting.
export class SoftwareRenderer {
  constructor(canvas){
    this.ctx=canvas.getContext('2d');
    this.cameraMatrix=new Matrix4();
    this.modelMatrix=new Matrix4();
    this.viewMatrix=new Matrix4();
    this.cache=new WeakMap();
  }
  setSize(w,h){
    const factor=Math.min(1,720/h,Math.sqrt(1150000/(w*h)));
    const width=this.ctx.canvas.width=Math.round(w*factor);
    const height=this.ctx.canvas.height=Math.round(h*factor);
    this.image=this.ctx.createImageData(width,height);
    this.depth=new Float32Array(width*height);
  }
  render(scene,cam){
    scene.updateMatrixWorld();cam.updateMatrixWorld();
    this.image.data.fill(0);this.depth.fill(Infinity);
    this.cameraMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    const halos=[];
    scene.traverseVisible(obj=>{
      if(!obj.isMesh)return;
      if(obj.material.transparent){halos.push(obj);return}
      const matrix=this.modelMatrix.multiplyMatrices(this.cameraMatrix,obj.matrixWorld);
      const view=this.viewMatrix.multiplyMatrices(cam.matrixWorldInverse,obj.matrixWorld);
      this.draw(obj.geometry,matrix.elements,view.elements);
    });
    this.ctx.putImageData(this.image,0,0);
    this.ctx.globalCompositeOperation='lighter';
    for(const mesh of halos)this.glow(mesh,cam);
    this.ctx.globalCompositeOperation='source-over';
  }
  draw(geometry,m,v){
    const {width,height,data}=this.image;
    const zBuffer=this.depth;
    const {position,color,normal,surface}=geometry.attributes;
    const pos=position.array,col=color.array,n=normal.array,uv=surface.array;
    const indices=geometry.index.array;
    let verts=this.cache.get(geometry);
    if(!verts){verts=new Float32Array(pos.length*2);this.cache.set(geometry,verts)}
    const length=1/Math.hypot(v[0],v[1],v[2]);
    for(let i=0;i<pos.length;i+=3){
      const x=pos[i],y=pos[i+1],z=pos[i+2],o=2*i;
      verts[o]=(m[0]*x+m[4]*y+m[8]*z+m[12]+1)*width*.5;
      verts[o+1]=(1-m[1]*x-m[5]*y-m[9]*z-m[13])*height*.5;
      verts[o+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
      const nx=n[i],ny=n[i+1],nz=n[i+2];
      const facing=(v[2]*nx+v[6]*ny+v[10]*nz)*length;
      const sign=facing<0?-length:length;
      const a=(v[0]*nx+v[4]*ny+v[8]*nz)*sign;
      const b=(v[1]*nx+v[5]*ny+v[9]*nz)*sign;
      const c=Math.abs(facing),kind=uv[i+2];
      const lambert=.82+.27*(-.46*a+.72*b+.55*c)+.06*Math.max(0,a);
      const rim=(1-c)*(1-c);
      const petal=kind>=1&&kind<=3;
      const edge=petal&&uv[i+1]===1?.14:0;
      const shine=kind===5?.24*Math.pow(Math.max(0,.9*c+.4*b-.21*a),10):0;
      const add=edge+shine+rim*(petal?.12:.045);
      verts[o+3]=255*(col[i]*(lambert+(petal?.07:0))+add);
      verts[o+5]=255*(col[i+2]*lambert+add*.82);
      verts[o+4]=255*(col[i+1]*(lambert-(petal?.04:0))+add*.9);
    }
    for(let n=0;n<indices.length;n+=3){
      const a=indices[n]*6,b=indices[n+1]*6,c=indices[n+2]*6;
      const ax=verts[a],ay=verts[a+1],bx=verts[b],by=verts[b+1],cx=verts[c],cy=verts[c+1];
      const l=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),r=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
      if(l>r)continue;
      const t=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
      if(t>bottom)continue;
      const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(det)<1e-7)continue;
      const du=(by-cy)/det,dv=(cy-ay)/det,eu=(cx-bx)/det,ev=(ax-cx)/det;
      for(let y=t;y<=bottom;y++){
        let u=du*(l-cx)+eu*(y-cy),v=dv*(l-cx)+ev*(y-cy);
        for(let x=l,p=y*width+l;x<=r;x++,p++,u+=du,v+=dv){
          const w=1-u-v;
          if(u<0||v<0||w<0)continue;
          const z=u*verts[a+2]+v*verts[b+2]+w*verts[c+2];
          if(z>=zBuffer[p])continue;
          zBuffer[p]=z;
          const o=p*4;
          data[o]=u*verts[a+3]+v*verts[b+3]+w*verts[c+3];
          data[o+1]=u*verts[a+4]+v*verts[b+4]+w*verts[c+4];
          data[o+2]=u*verts[a+5]+v*verts[b+5]+w*verts[c+5];
          data[o+3]=255;
        }
      }
    }
  }
  glow(mesh,cam){
    const m=this.modelMatrix.multiplyMatrices(this.cameraMatrix,mesh.matrixWorld).elements;
    const ctx=this.ctx,{width,height}=this.image;
    const at=mesh.geometry.attributes,p=at.position.array,c=at.hue.array,light=at.light.array;
    const scale=height*mesh.matrixWorld.getMaxScaleOnAxis()/(cam.top-cam.bottom);
    for(let i=0,j=0;i<p.length;i+=12,j+=16){
      const x=(m[0]*p[i]+m[4]*p[i+1]+m[8]*p[i+2]+m[12]+1)*width*.5;
      const y=(1-m[1]*p[i]-m[5]*p[i+1]-m[9]*p[i+2]-m[13])*height*.5;
      const z=m[2]*p[i]+m[6]*p[i+1]+m[10]*p[i+2]+m[14];
      const hidden=z>this.depth[Math.round(y)*width+Math.round(x)];
      const r=scale*light[j],alpha=light[j+1]*(hidden?.065:.65);
      const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
      const rgb=[c[i],c[i+1],c[i+2]].map(value=>Math.round(255*value)).join(',');
      gradient.addColorStop(0,'rgba('+rgb+','+alpha+')');
      gradient.addColorStop(.42,'rgba('+rgb+','+alpha*.22+')');
      gradient.addColorStop(1,'rgba('+rgb+',0)');
      ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
  }
}
