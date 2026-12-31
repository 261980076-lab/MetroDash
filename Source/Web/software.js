// Canvas 2D software renderer. Use the same meshes, camera, HUD and rig without a GPU.
// Face lighting is averaged from the baked vertex colours. The depth buffer holds 1/z.
function softwareRenderer(canvas,models){
 const surface=canvas.getContext('2d',{alpha:false})
 let width,height,frame,pixels,depth,view,ox,oy,oz,focal,cx,cy
 const N=65536
 const X=new Float32Array(N),Y=new Float32Array(N),Z=new Float32Array(N)
 const U=new Float32Array(N),V=new Float32Array(N),D=new Float32Array(N)
 const visibility=new Uint8Array(N)
 const near=.24
 function resize(w,h){
  width=w;height=h;cx=w*.5;cy=h*.5
  frame=surface.createImageData(w,h)
  pixels=new Uint32Array(frame.data.buffer)
  depth=new Float32Array(w*h)
 }
 function Camera(x,y,z,yaw,pitch,fov){
  view=rotation(pitch,yaw,0,1,1,1,true)
  ox=x;oy=y;oz=z;focal=cy/Math.tan(fov*deg*.5)
  depth.fill(0)
  for(let row=0;row<height;row++){
   const a=Math.max(0,Math.min(1,((cy-row)/focal-Math.tan(pitch*deg)+.043)*3.7))
   const color=0xff000000|((180+23*a)<<16)|((219-76*a)<<8)|(245-198*a)|0
   pixels.fill(color,row*width,row*width+width)
  }
 }
 // Split on the middle vertex. Both halves use the same depth plane.
 function triangle(x0,y0,d0,x1,y1,d1,x2,y2,d2,color){
  const area=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
  if(area<.045)return
  const dzdx=((d1-d0)*(y2-y0)-(d2-d0)*(y1-y0))/area
  const dzdy=((x1-x0)*(d2-d0)-(x2-x0)*(d1-d0))/area
  let t
  if(y0>y1){t=y0;y0=y1;y1=t;t=x0;x0=x1;x1=t;t=d0;d0=d1;d1=t}
  if(y0>y2){t=y0;y0=y2;y2=t;t=x0;x0=x2;x2=t;t=d0;d0=d2;d2=t}
  if(y1>y2){t=y1;y1=y2;y2=t;t=x1;x1=x2;x2=t}
  const top=Math.max(0,Math.ceil(y0)),bottom=Math.min(height,Math.ceil(y2))
  if(top>=bottom)return
  const ab=(x1-x0)/(y1-y0),ac=(x2-x0)/(y2-y0),bc=(x2-x1)/(y2-y1)
  for(let y=top;y<bottom;y++){
   const a=x0+(y-y0)*ac,b=y<y1?x0+(y-y0)*ab:x1+(y-y1)*bc
   let left=Math.max(0,Math.ceil(Math.min(a,b))),right=Math.min(width,Math.ceil(Math.max(a,b)))
   let d=d0+dzdy*(y-y0)+dzdx*(left-x0)
   const end=y*width+right
   for(let i=y*width+left;i<end;i++,d+=dzdx){
    if(d>=depth[i]){depth[i]=d;pixels[i]=color}
   }
  }
 }
 const clipX=new Float32Array(4),clipY=new Float32Array(4),clipD=new Float32Array(4)
 function clip(a,b,c,col){
  let n=0,prev=c
  for(let j=0;j<3;j++){
   const next=j===0?a:j===1?b:c
   if((Z[prev]>=near)!==(Z[next]>=near)){
    const fraction=(near-Z[prev])/(Z[next]-Z[prev])
    clipX[n]=cx+focal*(X[prev]+(X[next]-X[prev])*fraction)/near
    clipY[n]=cy-focal*(Y[prev]+(Y[next]-Y[prev])*fraction)/near
    clipD[n++]=1/near
   }
   if(Z[next]>=near){clipX[n]=U[next];clipY[n]=V[next];clipD[n++]=D[next]}
   prev=next
  }
  for(let i=2;i<n;i++)triangle(clipX[0],clipY[0],clipD[0],clipX[i-1],clipY[i-1],clipD[i-1],clipX[i],clipY[i],clipD[i],col)
 }
 function Model(id,x,y,z,p,r,t,sx,sy,sz){
  if(id==='sky')return
  const m=models[id],vertex=m.v,indices=m.e,rgb=m.rgb
  const R=rotation(p,r,t,sx,sy,sz),B=view
  const tx=x-ox,ty=y-oy,tz=z-oz
  const dx=tx*B[0]+ty*B[3]+tz*B[6],dy=tx*B[1]+ty*B[4]+tz*B[7],dz=tx*B[2]+ty*B[5]+tz*B[8]
  const rad=m.radius*Math.max(sx,sy,sz)
  if(dz+rad<=near||Math.abs(dx)>rad+cx*(dz+rad)/focal||Math.abs(dy)>rad+cy*(dz+rad)/focal)return
  const ax=B[0]*R[0]+B[3]*R[1]+B[6]*R[2],ay=B[1]*R[0]+B[4]*R[1]+B[7]*R[2],az=B[2]*R[0]+B[5]*R[1]+B[8]*R[2]
  const bx=B[0]*R[3]+B[3]*R[4]+B[6]*R[5],by=B[1]*R[3]+B[4]*R[4]+B[7]*R[5],bz=B[2]*R[3]+B[5]*R[4]+B[8]*R[5]
  const ex=B[0]*R[6]+B[3]*R[7]+B[6]*R[8],ey=B[1]*R[6]+B[4]*R[7]+B[7]*R[8],ez=B[2]*R[6]+B[5]*R[7]+B[8]*R[8]
  let shared=31
  for(let i=0,j=0;j<vertex.length;i++,j+=4){
   const px=vertex[j],py=vertex[j+1],pz=vertex[j+2]
   const h=X[i]=dx+ax*px+bx*py+ex*pz
   const v=Y[i]=dy+ay*px+by*py+ey*pz
   const w=Z[i]=dz+az*px+bz*py+ez*pz
   let out=16
   if(w>=near){
    const d=D[i]=1/w
    const u=U[i]=cx+h*focal*d, q=V[i]=cy-v*focal*d
    out=(u<0?1:u>=width?2:0)|(q<0?4:q>=height?8:0)
   }
   shared&=out; visibility[i]=out
  }
  if(shared)return
  for(let j=0;j<indices.length;j+=3){
   const a=indices[j],b=indices[j+1],c=indices[j+2]
   if(visibility[a]&visibility[b]&visibility[c])continue
   const clipped=(visibility[a]|visibility[b]|visibility[c])&16
   if(!clipped&&(U[b]-U[a])*(V[c]-V[a])-(U[c]-U[a])*(V[b]-V[a])<.045)continue
   const fog=Math.min(1,Math.max(0,(Z[a]+Z[b]+Z[c]-12)/333))
   const f=fog*fog*(3-2*fog)*.76,g=(1-f)/3
   const red=(rgb[a*16+12]+rgb[b*16+12]+rgb[c*16+12])*g+184*f
   const green=(rgb[a*16+13]+rgb[b*16+13]+rgb[c*16+13])*g+204*f
   const blue=(rgb[a*16+14]+rgb[b*16+14]+rgb[c*16+14])*g+214*f
   const col=0xff000000|(blue<<16)|(green<<8)|red
   if(clipped)clip(a,b,c,col)
   else triangle(U[a],V[a],D[a],U[b],V[b],D[b],U[c],V[c],D[c],col)
  }
 }
 return {resize,Camera,Model,finish:()=>surface.putImageData(frame,0,0)}
}
