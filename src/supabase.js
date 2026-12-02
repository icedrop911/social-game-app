import { createClient } from '@supabase/supabase-js';
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_ANON_KEY;
export const hasBackend=Boolean(url&&key&&!url.includes('YOUR_PROJECT')&&!key.includes('YOUR_SUPABASE'));
export const supabase=hasBackend?createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},realtime:{params:{eventsPerSecond:10}}}):null;

export async function gameRpc(name,args={}){
  if(!supabase)return {data:null,error:{message:'The game service is not configured.'}};
  const {data,error}=await supabase.functions.invoke('game-gateway',{body:{rpc:name,args}});
  if(error){
    let message=error.message||'The game service could not complete the request.';
    if(error.context&&typeof error.context.clone==='function'){
      try{const body=await error.context.clone().json();if(body?.error)message=body.error}catch{}
    }
    return {data:null,error:{message}};
  }
  if(data?.error)return {data:null,error:{message:data.error}};
  return {data:data?.data??null,error:null};
}

export function getClientId(){const key='gc-client-id';let id=localStorage.getItem(key);if(!id){id=crypto.randomUUID();localStorage.setItem(key,id)}return id}
export function randomRoomCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let out='';for(let i=0;i<6;i++)out+=chars[Math.floor(Math.random()*chars.length)];return out}
