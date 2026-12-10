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
void main(){vec3 n=normalize(vNormal);float light=0.48+0.52*max(dot(n,normalize(vec3(-0.4,0.8,0.6))),0.0);gl_FragColor=vec4(uColor*light,1.0);}`;
const cube=[];
const faces=[
 [[-1,-1,1],[1,-1,1],[1,1,1],[-1,-1,1],[1,1,1],[-1,1,1],[0,0,1]],
 [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,-1,-1],[-1,1,-1],[1,1,-1],[0,0,-1]],
 [[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,-1,-1],[-1,1,1],[-1,1,-1],[-1,0,0]],
 [[1,-1,1],[1,-1,-1],[1,1,-1],[1,-1,1],[1,1,-1],[1,1,1],[1,0,0]],
 [[-1,1,1],[1,1,1],[1,1,-1],[-1,1,1],[1,1,-1],[-1,1,-1],[0,1,0]],
 [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,-1],[1,-1,1],[-1,-1,1],[0,-1,0]]
];
faces.forEach(face=>face.slice(0,6).forEach(p=>cube.push(...p,...face[6])));
function shader(gl,type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
function multiply(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(fovy,aspect,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far);return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0])}
function translate(x,y,z){const m=identity();m[12]=x;m[13]=y;m[14]=z;return m}
function identity(){return new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])}
function rotateY(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1])}
function rotateX(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1])}
function scale(x,y,z){const m=identity();m[0]=x;m[5]=y;m[10]=z;return m}
function model(x,y,z,sx,sy,sz,ry,rx=0){return multiply(translate(x,y,z),multiply(rotateY(ry),multiply(rotateX(rx),scale(sx,sy,sz))))}
export default function ImmersiveScene({variant='home'}){
 const canvasRef=useRef(null);
 useEffect(()=>{
  const canvas=canvasRef.current;if(!canvas)return;
  const gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'});if(!gl)return;
  let program,buffer,raf=0,disposed=false,pointerX=0,pointerY=0,targetX=0,targetY=0;
  try{
   program=gl.createProgram();gl.attachShader(program,shader(gl,gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,shader(gl,gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(program);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
   gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cube),gl.STATIC_DRAW);
   const pos=gl.getAttribLocation(program,'aPosition'),normal=gl.getAttribLocation(program,'aNormal');gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(normal);
   gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);
   const uMvp=gl.getUniformLocation(program,'uMvp'),uModel=gl.getUniformLocation(program,'uModel'),uColor=gl.getUniformLocation(program,'uColor');
   gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   const objects=variant==='game'?[
    [0,-1.05,-1.4,2.9,.07,1.7,0,0,[.18,.19,.23]],
    [-1.15,.25,-2.2,.72,.95,.08,-.16,.08,[.48,.37,.82]],
    [0,.45,-2.6,.72,.95,.08,.08,-.08,[.83,.55,.72]],
    [1.15,.25,-2.2,.72,.95,.08,.2,.1,[.48,.62,.34]],
    [0,-.05,-1.25,.22,.22,.22,.4,.3,[.94,.77,.46]]
   ]:[
    [0,-1.12,-1.5,3.8,.08,2.0,0,0,[.13,.16,.2]],
    [-1.25,.15,-2.5,.68,.95,.09,-.18,.12,[.49,.38,.82]],
    [0,.45,-2.9,.72,1.05,.09,.06,-.08,[.83,.56,.72]],
    [1.25,.15,-2.5,.68,.95,.09,.18,.1,[.5,.65,.38]],
    [-2.4,-.45,-3.2,.22,.22,.22,.4,.2,[.9,.72,.43]],
    [2.35,-.45,-3.1,.25,.25,.25,-.4,.3,[.9,.72,.43]]
   ];
   const draw=(now)=>{
    if(disposed)return;
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),dpr=Math.min(window.devicePixelRatio||1,2);
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height)}
    pointerX+=(targetX-pointerX)*.035;pointerY+=(targetY-pointerY)*.035;
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const projection=perspective(.82,width/height,.1,30);
    const view=multiply(translate(pointerX*.22,-.05+pointerY*.12,-6.7),rotateY(Math.sin(now*.00022)*.08+pointerX*.09));
    objects.forEach((o,i)=>{
     const bob=i===0?0:Math.sin(now*.0007+i*1.7)*.08;
     const m=model(o[0],o[1]+bob,o[2],o[3],o[4],o[5],o[6]+Math.sin(now*.00035+i)*.025,o[7]);
     gl.uniformMatrix4fv(uModel,false,m);gl.uniformMatrix4fv(uMvp,false,multiply(projection,multiply(view,m)));gl.uniform3fv(uColor,o[8]);gl.drawArrays(gl.TRIANGLES,0,36);
    });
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
 return <div className={'gc-3d-scene gc-3d-scene-'+variant} aria-hidden="true"><canvas ref={canvasRef}/><span className="gc-3d-scene-label">{variant==='game'?'LIVE GAME SPACE':'GOOD COMPANY · 3D WORLD'}</span></div>;
}
