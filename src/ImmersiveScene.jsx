import React,{useEffect,useRef} from 'react';

const VERTEX=`attribute vec3 aPosition;
attribute vec3 aNormal;
uniform mat4 uMvp;
uniform mat4 uModel;
varying vec3 vNormal;
void main(){vNormal=mat3(uModel)*aNormal;gl_Position=uMvp*vec4(aPosition,1.0);}`;
const FRAGMENT=`precision mediump float;
uniform vec3 uColor;
varying vec3 vNormal;
void main(){vec3 n=normalize(vNormal);float light=.42+.58*max(dot(n,normalize(vec3(-.45,.8,.65))),0.0);float rim=pow(1.0-max(dot(n,vec3(0.0,0.0,1.0)),0.0),2.0)*.16;gl_FragColor=vec4(uColor*(light+rim),1.0);}`;
function sphereGeometry(segments=18,rings=12){
 const data=[];
 for(let y=0;y<rings;y++)for(let x=0;x<segments;x++){
  const a=x/segments*Math.PI*2,b=(x+1)/segments*Math.PI*2;
  const p=y/rings*Math.PI-Math.PI/2,q=(y+1)/rings*Math.PI-Math.PI/2;
  const point=(u,v)=>[Math.cos(v)*Math.cos(u),Math.sin(v),Math.cos(v)*Math.sin(u)];
  const v1=point(a,p),v2=point(b,p),v3=point(b,q),v4=point(a,q);
  [v1,v2,v3,v1,v3,v4].forEach(v=>data.push(...v,...v));
 }
 return new Float32Array(data);
}
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function identity(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])}
function translate(x,y,z){const m=identity();m[12]=x;m[13]=y;m[14]=z;return m}
function rotateY(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1])}
function rotateX(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1])}
function rotateZ(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1])}
function scale(x,y,z){const m=identity();m[0]=x;m[5]=y;m[10]=z;return m}
function model(x,y,z,sx,sy,sz,rz=0,ry=0,rx=0){return multiply(translate(x,y,z),multiply(rotateY(ry),multiply(rotateZ(rz),multiply(rotateX(rx),scale(sx,sy,sz)))))}
const people=[
 {x:-1.75,z:-.15,skin:[.72,.43,.29],shirt:[.89,.48,.34],pants:[.18,.22,.34],hair:[.12,.09,.1],lean:-.12},
 {x:-.9,z:.12,skin:[.92,.68,.49],shirt:[.94,.72,.38],pants:[.22,.32,.42],hair:[.2,.12,.1],lean:.08},
 {x:0,z:-.2,skin:[.48,.28,.2],shirt:[.48,.55,.82],pants:[.16,.2,.3],hair:[.09,.08,.1],lean:0},
 {x:.9,z:.1,skin:[.84,.57,.4],shirt:[.56,.68,.46],pants:[.25,.2,.32],hair:[.16,.1,.09],lean:-.08},
 {x:1.75,z:-.12,skin:[.64,.39,.27],shirt:[.83,.49,.67],pants:[.2,.24,.34],hair:[.1,.08,.09],lean:.12}
];
export default function ImmersiveScene({variant='home'}){
 const canvasRef=useRef(null);
 useEffect(()=>{
  const canvas=canvasRef.current;if(!canvas)return;
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});if(!gl)return;
  let program,buffer,raf=0,disposed=false,pointerX=0,pointerY=0,targetX=0,targetY=0;
  try{
   program=gl.createProgram();gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const geometry=sphereGeometry();gl.bufferData(gl.ARRAY_BUFFER,geometry,gl.STATIC_DRAW);
   const pos=gl.getAttribLocation(program,'aPosition'),normal=gl.getAttribLocation(program,'aNormal');gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(normal);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);
   const uMvp=gl.getUniformLocation(program,'uMvp'),uModel=gl.getUniformLocation(program,'uModel'),uColor=gl.getUniformLocation(program,'uColor');
   gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   const draw=(now)=>{
    if(disposed)return;
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),dpr=Math.min(window.devicePixelRatio||1,1.75);
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height)}
    pointerX+=(targetX-pointerX)*.025;pointerY+=(targetY-pointerY)*.025;
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const projection=perspective(.78,width/height,.1,30);
    const view=multiply(translate(pointerX*.13,-.08+pointerY*.08,-7.8),rotateY(Math.sin(now*.00016)*.035+pointerX*.045));
    const drawPart=(m,color)=>{gl.uniformMatrix4fv(uModel,false,m);gl.uniformMatrix4fv(uMvp,false,multiply(projection,multiply(view,m)));gl.uniform3fv(uColor,color);gl.drawArrays(gl.TRIANGLES,0,geometry.length/6)};
    drawPart(model(0,-1.28,-.35,3.35,.22,.78),[.19,.17,.25]);
    drawPart(model(0,-.63,-1.05,2.55,.48,.28),[.28,.22,.32]);
    drawPart(model(0,-.3,-1.2,2.35,.28,.24),[.36,.27,.36]);
    people.forEach((p,i)=>{
      const sway=Math.sin(now*.00055+i*1.4)*.035;
      const x=p.x,y=-.1+sway,z=p.z;
      drawPart(model(x-.17,y-.77,z,.17,.52,.19,p.lean*.3),p.pants);
      drawPart(model(x+.17,y-.77,z,.17,.52,.19,-p.lean*.3),p.pants);
      drawPart(model(x,y-.02,z,.36,.56,.25,p.lean),p.shirt);
      drawPart(model(x-.43,y-.05,z,.14,.48,.15,-.48+p.lean),p.skin);
      drawPart(model(x+.43,y-.05,z,.14,.48,.15,.48+p.lean),p.skin);
      drawPart(model(x,y+.7,z,.3,.34,.29),p.skin);
      drawPart(model(x,y+.91,z-.015,.31,.17,.3),p.hair);
    });
    drawPart(model(-2.8,1.15,-2.2,.12,.12,.12),[.98,.66,.38]);
    drawPart(model(2.8,1.25,-2.1,.1,.1,.1),[.98,.76,.5]);
    raf=requestAnimationFrame(draw);
   };
   const move=e=>{const r=canvas.getBoundingClientRect();targetX=((e.clientX-r.left)/r.width-.5)*2;targetY=((e.clientY-r.top)/r.height-.5)*2};
   const leave=()=>{targetX=0;targetY=0};
   canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerleave',leave);
   const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   if(reduced){draw(0);cancelAnimationFrame(raf)}else raf=requestAnimationFrame(draw);
   const visibility=()=>{if(document.hidden)cancelAnimationFrame(raf);else if(!reduced)raf=requestAnimationFrame(draw)};
   document.addEventListener('visibilitychange',visibility);
   return()=>{disposed=true;cancelAnimationFrame(raf);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerleave',leave);document.removeEventListener('visibilitychange',visibility);gl.deleteBuffer(buffer);gl.deleteProgram(program)};
  }catch(error){console.warn('3D scene unavailable:',error);return()=>{disposed=true;if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program)}}
 },[variant]);
 return <div className={'gc-3d-scene gc-3d-scene-'+variant} aria-hidden="true"><canvas ref={canvasRef}/><span className="gc-3d-scene-label">{variant==='game'?'TOGETHER IS THE WHOLE POINT':'FAMILY & FRIENDS · GOOD COMPANY'}</span></div>;
}
