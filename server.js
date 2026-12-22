const express=require('express'),http=require('http'),crypto=require('crypto'),{WebSocketServer}=require('ws');
const app=express();app.use(express.static(__dirname+'/public'));
const server=http.createServer(app),wss=new WebSocketServer({server,maxPayload:16384});
const G=['ولد','بنت'],C='EG SA AE MA DZ IQ JO SY LB PS SD LY TN YE KW QA BH OM UN'.split(' ');
let waiting=[];const online=new Map();
const send=(s,m)=>s&&s.readyState===1&&s.send(JSON.stringify(m));
function leave(s){waiting=waiting.filter(x=>x!==s);const p=s.peer;if(p){s.peer=p.peer=null;send(p,{t:'left'});}}
function find(s){leave(s);const i=waiting.findIndex(x=>x.id!==s.id&&!s.blocked.has(x.id)&&!x.blocked.has(s.id));
 if(i<0){waiting.push(s);return send(s,{t:'wait'});}
 const p=waiting.splice(i,1)[0];s.peer=p;p.peer=s;s.keep=p.keep=false;
 for(const a of[s,p])send(a,{t:'match',id:a.peer.id,gender:a.peer.gender,country:a.peer.country,first:a===s});}
wss.on('connection',s=>{let last=0;
 s.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if(m.t==='start'){if(!G.includes(m.gender)||!C.includes(m.country)||m.adult!==true||typeof m.secret!=='string'||m.secret.length<20)return;
   s.id=crypto.createHash('sha256').update(m.secret).digest('hex').slice(0,16);s.gender=m.gender;s.country=m.country;
   s.blocked=new Set(Array.isArray(m.blocked)?m.blocked:[]);online.set(s.id,s);return find(s);}
  if(!s.id||Date.now()-last<150)return;last=Date.now();const p=s.peer;
  if(m.t==='fm'){const f=online.get(m.to),ok=f&&f.readyState===1&&!f.blocked.has(s.id);
   if(ok)send(f,{t:'fm',from:s.id,key:m.key,text:String(m.text).slice(0,500)});return send(s,{t:'fmr',ok:!!ok,to:m.to,text:String(m.text).slice(0,500)});}
  if(m.t==='next')return find(s);
  if(!p)return;
  if(m.t==='report'){s.blocked.add(p.id);console.log('report',new Date().toISOString(),p.id);return find(s);}
  if(m.t==='msg')return send(p,{t:'msg',text:String(m.text).slice(0,500)});
  if(m.t==='g')return send(p,{t:'g',k:m.k,v:m.v});
  if(m.t==='keep'){s.keep=true;if(!p.keep)return send(p,{t:'asked'});
   const key=crypto.randomBytes(16).toString('hex');
   for(const a of[s,p])send(a,{t:'kept',id:a.peer.id,key});}
 });
 s.on('close',()=>{leave(s);if(online.get(s.id)===s)online.delete(s.id)});});
setInterval(()=>{for(const c of wss.clients)send(c,{t:'n',n:wss.clients.size})},5000);
server.listen(process.env.PORT||3000,()=>console.log('running'));
