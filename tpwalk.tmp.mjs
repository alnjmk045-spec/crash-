import { spawn } from 'node:child_process';
import fs from 'node:fs';
const tok = fs.readFileSync('/tmp/sess_p.txt','utf8').trim().split(' ').pop();
const chrome = spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--remote-debugging-port=9411','--user-data-dir=/tmp/cdptp','about:blank'],{stdio:'ignore'});
let list=null; for(let i=0;i<30;i++){try{list=await (await fetch('http://localhost:9411/json')).json();break;}catch{await new Promise(r=>setTimeout(r,1000));}}
const ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m.result);pend.delete(m.id);}};
const send=(m,p)=>new Promise(r=>{const i=++id;pend.set(i,r);ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.result?r.result.value:null;};
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1200,deviceScaleFactor:1,mobile:false});
await send('Network.setCookie',{name:'fortress_session',value:tok,domain:'fortress-play.vercel.app',path:'/',secure:true,httpOnly:true});

async function visit(url, shot, grab){
  await send('Page.navigate',{url});
  await wait(8000);
  const txt = await ev("document.body.innerText.replace(/\\s+/g,' ')");
  const s=await send('Page.captureScreenshot',{format:'jpeg',quality:82});
  fs.writeFileSync(shot, Buffer.from(s.data,'base64'));
  console.log('== '+url+' :: '+(grab? await ev(grab) : (txt||'').slice(0,700)));
}
await visit('https://fortress-play.vercel.app/admin/topups','/downloads/rev/_topups_admin.jpg',"document.querySelector('main')?document.querySelector('main').innerText.replace(/\\s+/g,' ').slice(0,900):document.body.innerText.slice(0,900)");
await visit('https://fortress-play.vercel.app/topup','/downloads/rev/_topup_member.jpg',"document.querySelector('main')?document.querySelector('main').innerText.replace(/\\s+/g,' ').slice(0,900):document.body.innerText.slice(0,900)");
chrome.kill();ws.close();process.exit(0);
