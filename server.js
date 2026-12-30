// SignBridge Clinic — Sign-Speak IRIS 5 hackathon prototype
// Zero-dependency Node server. API key stays server-side (env SIGN_SPEAK_API_KEY).
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8787;
const API = process.env.SIGN_SPEAK_API_BASE || 'https://api.sign-speak.com/v1';
const KEY = process.env.SIGN_SPEAK_API_KEY || '';

const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml' };

function send(res, code, body, type='application/json') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > 60*1024*1024) { reject(new Error('file too large (60MB max)')); req.destroy(); } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function api(pathname, opts={}) {
  if (!KEY) { const e = new Error('SIGN_SPEAK_API_KEY not set on server'); e.code = 'NO_KEY'; throw e; }
  const r = await fetch(API + pathname, {
    ...opts,
    headers: { 'Authorization': `Bearer ${KEY}`, ...(opts.headers||{}) },
  });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = { raw: text }; }
  if (!r.ok) { const e = new Error(`Sign-Speak API ${r.status}: ${text.slice(0,400)}`); e.status = r.status; e.data = data; throw e; }
  return data;
}

// Triage keyword extraction — turns a translation into a clinic-ready card.
const TRIAGE = [
  ['pain', /\b(pain|hurt|ache|sore|burning|sharp|throbbing)\b/i],
  ['chest/breathing', /\b(chest|breath|breathing|shortness|wheez)/i],
  ['fever', /\b(fever|hot|temperature|chills|sweat)/i],
  ['allergy', /\b(allerg|rash|swell|itch|hives)/i],
  ['medication', /\b(medicine|medication|pill|dose|prescription|refill)/i],
  ['emergency', /\b(emergency|urgent|bleeding|faint|dizzy|vomit|severe)\b/i],
  ['appointment', /\b(appointment|schedule|reschedule|visit|follow.?up)/i],
  ['duration', /\b(\d+\s*(day|week|month|hour)s?|since|yesterday|today|last night)\b/i],
];
function triage(text) {
  // Strip negated mentions ("no chest pain", "not allergic") so they do not false-alarm staff.
  const clean = (text||'').replace(/\b(no|not|never|without|denies?)\b[^.,;]{0,24}/gi, ' ');
  const flags = TRIAGE.filter(([,re]) => re.test(clean)).map(([k]) => k);
  const W = { emergency:50, 'chest/breathing':50, pain:20, allergy:20, fever:15, medication:10, duration:5, appointment:5 };
  const score = flags.reduce((a,f)=>a+(W[f]||0),0);
  const urgent = flags.includes('emergency') || flags.includes('chest/breathing');
  const level = urgent ? 'URGENT' : score>=25 ? 'PRIORITY' : 'ROUTINE';
  return { flags, urgent, score, level };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/api/health') {
      return send(res, 200, { ok:true, apiKeyConfigured: !!KEY, apiBase: API, model:'iris.5.view', version:'1.1.0', features:['translate','triage','speak','avatar'] });
    }
    // Clearly-labelled SAMPLE (no API): lets judges see triage layer if key/demo clip unavailable. NOT an IRIS translation.
    if (url.pathname === '/api/sample-triage' && req.method === 'GET') {
      const text = 'I have sharp chest pain and trouble breathing since last night.';
      return send(res, 200, { sample:true, source:'SAMPLE text, not IRIS 5 output', text, triage: triage(text) });
    }
    if (url.pathname === '/api/triage' && req.method === 'POST') {
      const j = JSON.parse((await readBody(req)).toString() || '{}');
      if (!j.text) return send(res, 400, { error:'text required' });
      return send(res, 200, { text:j.text, triage: triage(j.text) });
    }
    // Patient signs (uploaded/recorded clip) -> IRIS 5 translation job
    if (url.pathname === '/api/translate' && req.method === 'POST') {
      const body = await readBody(req);
      const ct = req.headers['content-type'] || '';
      let payload;
      if (ct.includes('application/json')) {
        const j = JSON.parse(body.toString() || '{}');
        if (j.videoUrl) payload = { model: j.model || 'iris.5.view', input: { url: j.videoUrl }, response_format:'vtt' };
        else if (j.data) payload = { model: j.model || 'iris.5.view', input: { data: j.data, mime_type: j.mimeType || 'video/webm' }, response_format:'vtt' };
        else return send(res, 400, { error:'videoUrl or data required' });
      } else {
        // multipart upload -> /files (purpose part must precede file; browser sends in that order)
        const up = await api('/files', { method:'POST', headers:{'Content-Type':ct}, body });
        return send(res, 202, { file: up, next: 'poll /api/files/'+up.id+' then POST /api/translate-file' });
      }
      const data = await api('/sign/translations', {
        method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload),
      });
      return send(res, 202, data);
    }
    if (url.pathname === '/api/translate-file' && req.method === 'POST') {
      const j = JSON.parse((await readBody(req)).toString() || '{}');
      if (!j.fileId) return send(res, 400, { error:'fileId required' });
      const data = await api('/sign/translations', { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ model: j.model || 'iris.5.view', input:{ file_id: j.fileId }, response_format:'vtt' }) });
      return send(res, 202, data);
    }
    const fileMatch = url.pathname.match(/^\/api\/files\/([\w-]+)$/);
    if (fileMatch && req.method === 'GET') return send(res, 200, await api(`/files/${fileMatch[1]}`));
    // Poll a background job (translation / generation / transcription)
    const jobMatch = url.pathname.match(/^\/api\/jobs\/(sign\/translations|sign\/generations|audio\/transcriptions)\/([\w-]+)$/);
    if (jobMatch && req.method === 'GET') {
      const data = await api(`/${jobMatch[1]}/${jobMatch[2]}`);
      const text = data.text || data.transcript || (data.segments||[]).map(s=>s.text).join(' ');
      if (text) data.triage = triage(text);
      return send(res, 200, data);
    }
    // Staff types -> signing avatar video
    if (url.pathname === '/api/generate' && req.method === 'POST') {
      const j = JSON.parse((await readBody(req)).toString() || '{}');
      if (!j.text) return send(res, 400, { error:'text required' });
      const data = await api('/sign/generations', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ text: j.text }),
      });
      return send(res, 202, data);
    }
    // Staff/patient text -> spoken MP3 (synchronous endpoint)
    if (url.pathname === '/api/speak' && req.method === 'POST') {
      const j = JSON.parse((await readBody(req)).toString() || '{}');
      if (!j.text) return send(res, 400, { error:'text required' });
      if (!KEY) return send(res, 503, { error:'SIGN_SPEAK_API_KEY not set on server' });
      const r = await fetch(API + '/audio/speech', {
        method:'POST',
        headers:{ 'Authorization':`Bearer ${KEY}`, 'Content-Type':'application/json' },
        body: JSON.stringify({ input: j.text, voice:'default-female' }),
      });
      if (!r.ok) return send(res, r.status, { error: (await r.text()).slice(0,400) });
      return send(res, 200, Buffer.from(await r.arrayBuffer()), r.headers.get('content-type') || 'audio/mpeg');
    }
    // Static
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const fp = path.join(__dirname, 'public', path.normalize(file));
    if (!fp.startsWith(path.join(__dirname,'public')) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory())
      return send(res, 404, { error:'not found' });
    return send(res, 200, fs.readFileSync(fp), MIME[path.extname(fp)] || 'application/octet-stream');
  } catch (e) {
    return send(res, e.status || (e.code==='NO_KEY' ? 503 : 500), { error: e.message });
  }
});
server.listen(PORT, () => console.log(`SignBridge Clinic http://localhost:${PORT} key=${KEY?'set':'MISSING'}`));
// (sample triage route is registered above via /api/health check in tests)
