const express=require('express'),http=require('http'),{WebSocketServer}=require('ws');
const app=express();app.use(express.static(__dirname+'/public'));
const server=http.createServer(app),wss=new WebSocketServer({server,maxPayload:4096});
const G=['ولد','بنت'],C=['مصر','السعودية','الإمارات','المغرب','الجزائر','العراق','الأردن','سوريا','لبنان','فلسطين','السودان','ليبيا','تونس','اليمن','الكويت','قطر','البحرين','عمان','بلد تانية'];
let waiting=[];
const send=(s,m)=>s&&s.readyState===1&&s.send(JSON.stringify(m));
function leave(s){waiting=waiting.filter(x=>x!==s);const p=s.peer;if(p){s.peer=p.peer=null;send(p,{t:'left'});}}
function find(s){leave(s);
 const i=waiting.findIndex(x=>!s.blocked.has(x.id)&&!x.blocked.has(s.id));
 if(i<0){waiting.push(s);return send(s,{t:'wait'});}
 const p=waiting.splice(i,1)[0];s.peer=p;p.peer=s;s.board=p.board=Array(9).fill('');s.mark='X';p.mark='O';s.turn=p.turn='X';
 for(const a of[s,p])send(a,{t:'match',gender:a.peer.gender,country:a.peer.country,mark:a.mark});}
let n=0;
wss.on('connection',s=>{s.id=++n;s.blocked=new Set();let last=0;
 s.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if(m.t==='start'){if(!G.includes(m.gender)||!C.includes(m.country)||m.adult!==true)return;s.gender=m.gender;s.country=m.country;return find(s);}
  if(!s.gender)return;const p=s.peer;
  if(m.t==='next')return find(s);
  if(!p)return;
  if(m.t==='report'){s.blocked.add(p.id);console.log('report',new Date().toISOString(),p.id);return find(s);}
  if(m.t==='msg'&&Date.now()-last>300){last=Date.now();return send(p,{t:'msg',text:String(m.text).slice(0,500)});}
  if(m.t==='move'&&Number.isInteger(m.i)&&s.board[m.i]===''&&s.turn===s.mark){
   s.board[m.i]=s.mark;s.turn=p.turn=p.mark;
   const b=s.board,won=['012','345','678','036','147','258','048','246'].some(l=>[...l].every(k=>b[k]===s.mark));
   for(const a of[s,p])send(a,{t:'board',b,turn:s.turn,won:won?s.mark:'',draw:!won&&!b.includes('')});
   if(won||!b.includes('')){s.board.fill('');s.turn=p.turn='X';}}
 });
 s.on('close',()=>leave(s));});
server.listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
