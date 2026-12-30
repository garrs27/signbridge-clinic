// Smoke test: node test.js (spawns server on 8799, no API key needed)
const {spawn}=require('child_process');
const srv=spawn('node',['server.js'],{env:{...process.env,PORT:'8799',SIGN_SPEAK_API_KEY:''}});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{ await wait(600); let fail=0;
  const chk=(n,c)=>{console.log((c?'PASS':'FAIL')+' '+n); if(!c)fail++;};
  const h=await (await fetch('http://localhost:8799/api/health')).json();
  chk('health ok, key honestly missing', h.ok===true && h.apiKeyConfigured===false);
  const ui=await fetch('http://localhost:8799/'); chk('UI 200', ui.status===200);
  const s=await (await fetch('http://localhost:8799/api/sample-triage')).json();
  chk('sample triage urgent+chest/pain/duration', s.sample===true && s.triage.urgent===true && s.triage.flags.includes('chest/breathing') && s.triage.flags.includes('pain'));
  const t=await fetch('http://localhost:8799/api/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({videoUrl:'https://example.com/x.mp4'})});
  chk('translate without key = honest 503', t.status===503);
  const n=await (await fetch('http://localhost:8799/api/triage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'No chest pain, just a refill appointment'})})).json();
  chk('negation: no false URGENT', n.triage.urgent===false && !n.triage.flags.includes('chest/breathing'));
  const p=await (await fetch('http://localhost:8799/api/triage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'I have fever and pain for 3 days, allergic to penicillin'})})).json();
  chk('priority scoring PRIORITY', p.triage.level==='PRIORITY' && p.triage.score>=25);
  srv.kill(); console.log(fail?fail+' FAIL':'ALL PASS'); process.exit(fail?1:0);
})();
