import {DurableObject} from 'cloudflare:workers';
const G=['ولد','بنت'],C='EG SA AE MA DZ IQ JO SY LB PS SD LY TN YE KW QA BH OM UN'.split(' ');
export class Lobby extends DurableObject{
 all=new Set();waiting=[];online=new Map();timer=null;
 send(c,m){try{c&&c.ws.send(JSON.stringify(m))}catch{}}
 leave(s){this.waiting=this.waiting.filter(x=>x!==s);const p=s.peer;if(p){s.peer=p.peer=null;this.send(p,{t:'left'})}}
 find(s){this.leave(s);const i=this.waiting.findIndex(x=>x.id!==s.id&&!s.blocked.has(x.id)&&!x.blocked.has(s.id));
  if(i<0){this.waiting.push(s);return this.send(s,{t:'wait'})}
  const p=this.waiting.splice(i,1)[0];s.peer=p;p.peer=s;s.keep=p.keep=false;
  for(const a of[s,p])this.send(a,{t:'match',id:a.peer.id,gender:a.peer.gender,country:a.peer.country,first:a===s})}
 drop(s){if(!this.all.delete(s))return;this.leave(s);if(this.online.get(s.id)===s)this.online.delete(s.id);
  if(!this.all.size){clearInterval(this.timer);this.timer=null}}
 async fetch(req){
  if(req.headers.get('Upgrade')!=='websocket')return new Response('websocket only',{status:426});
  const [client,ws]=Object.values(new WebSocketPair());ws.accept();
  const s={ws,last:0};this.all.add(s);
  this.timer??=setInterval(()=>{for(const c of this.all)this.send(c,{t:'n',n:this.all.size})},5000);
  ws.addEventListener('message',e=>this.message(s,e.data).catch(console.error));
  ws.addEventListener('close',()=>this.drop(s));ws.addEventListener('error',()=>this.drop(s));
  return new Response(null,{status:101,webSocket:client})}
 async message(s,raw){
  if(typeof raw!=='string'||raw.length>400000)return;let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if(m.t==='start'){if(!G.includes(m.gender)||!C.includes(m.country)||m.adult!==true||typeof m.secret!=='string'||m.secret.length<20)return;
   const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(m.secret));
   s.id=[...new Uint8Array(h)].slice(0,8).map(x=>x.toString(16).padStart(2,'0')).join('');
   s.gender=m.gender;s.country=m.country;s.blocked=new Set(Array.isArray(m.blocked)?m.blocked:[]);this.online.set(s.id,s);return this.find(s)}
  if(!s.id||Date.now()-s.last<150)return;s.last=Date.now();const p=s.peer,text=String(m.text).slice(0,500);
  if(m.t==='fm'){const f=this.online.get(m.to),ok=!!f&&!f.blocked.has(s.id);
   if(ok)this.send(f,{t:'fm',from:s.id,key:m.key,text});return this.send(s,{t:'fmr',ok,to:m.to,text})}
  if(m.t==='next')return this.find(s);
  if(!p)return;
  if(m.t==='report'){s.blocked.add(p.id);console.log('report',p.id);return this.find(s)}
  if(m.t==='msg')return this.send(p,{t:'msg',text});
  if(m.t==='voice'){if(typeof m.a==='string'&&m.a.startsWith('data:audio/'))this.send(p,{t:'voice',a:m.a,d:Math.min(+m.d||0,60)});return}
  if(m.t==='g')return this.send(p,{t:'g',k:m.k,v:m.v});
  if(m.t==='keep'){s.keep=true;if(!p.keep)return this.send(p,{t:'asked'});
   const key=crypto.randomUUID();for(const a of[s,p])this.send(a,{t:'kept',id:a.peer.id,key})}}
}
export default{fetch(req,env){
 if(new URL(req.url).pathname==='/ws')return env.LOBBY.get(env.LOBBY.idFromName('main')).fetch(req);
 return env.ASSETS.fetch(req)}};
