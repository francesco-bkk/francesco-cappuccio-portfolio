const {isIP} = require('node:net');
const recipient = 'francesco@francescocappuccio.com';
const buckets = new Map();
const windowMs = 600000;
// Per-instance backstop. Also enforce a deployment-wide rule at the edge.
function limited(ip) {
  const now = Date.now();
  if (buckets.size >= 4096) {
    for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
    if (!buckets.has(ip) && buckets.size >= 4096) return true;
  }
  let b = buckets.get(ip);
  if (!b || b.until <= now) {
    b = {count: 0, until: now + windowMs};
    buckets.set(ip, b);
  }
  return ++b.count > 5;
}
module.exports = async function contact(req, res) {
  res.setHeader('Cache-Control','no-store');
  const end = code => { res.statusCode = code; res.end(); };
  if (req.method !== 'POST') {res.setHeader('Allow','POST'); return end(405);}
  if (req.headers.origin && req.headers.origin !== 'https://' + req.headers.host && !(process.env.NODE_ENV === 'test' && /^127\.0\.0\.1:\d+$/.test(req.headers.host) && req.headers.origin === 'http://' + req.headers.host)) return end(403);
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return end(415);
  if (Number(req.headers['content-length']) > 32768) return end(413);
  let data;
  try {
    data = req.body;
    if (typeof data === 'string' || Buffer.isBuffer(data)) data = JSON.parse(data.toString());
    if (!data || typeof data !== 'object' || Array.isArray(data)) return end(400);
    if (Buffer.byteLength(JSON.stringify(data)) > 32768) return end(413);
  } catch { return end(400); }
  if (data.website) return end(204);
  const ip = String(req.headers['x-vercel-forwarded-for'] || '').split(',')[0].trim();
  if (limited(isIP(ip) ? ip : req.socket?.remoteAddress || 'unknown')) return end(429);
  const fields = {};
  for (const [k,max] of Object.entries({name:120,email:160,project:60,location:120,message:5000})) {
    const v = data[k] ?? '';
    if (typeof v !== 'string' || v.length > max || (k !== 'message' && /[\x00-\x1f\x7f]/.test(v))) return end(400);
    fields[k] = v.trim();
  }
  const {name,email,project,location,message} = fields;
  if (!name || !message || email.includes("..") || email.startsWith(".") || email.includes(".@") || !/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) return end(400);
  if (!['','Hotel','Restaurant or bar','Façade or exterior','Bespoke luminaire','Other'].includes(project)) return end(400);
  const mail = {
    to: recipient, replyTo: email,
    subject: 'Portfolio enquiry' + (project ? ' - '+project : ''),
    text: ['Name: '+name,'Email: '+email,'Project: '+(project||'-'),'Location: '+(location||'-'),'',message].join('\n')
  };
  const {GOOGLE_CLIENT_ID,GOOGLE_CLIENT_SECRET,GOOGLE_REFRESH_TOKEN} = process.env;
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !GOOGLE_REFRESH_TOKEN) return end(503);
  try {
    const auth = await fetch('https://oauth2.googleapis.com/token',{
      method:'POST', redirect:'error',signal:AbortSignal.timeout(6000),
      body:new URLSearchParams({client_id:GOOGLE_CLIENT_ID,client_secret:GOOGLE_CLIENT_SECRET,
        refresh_token:GOOGLE_REFRESH_TOKEN,grant_type:'refresh_token'})
    });
    if (!auth.ok) return end(503);
    const {access_token} = await auth.json();
    if (!access_token) return end(503);
    const mime = [
      'From: Portfolio <'+recipient+'>','To: '+mail.to,'Reply-To: '+mail.replyTo,
      'Subject: =?UTF-8?B?'+Buffer.from(mail.subject).toString('base64')+'?=',
      'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64','',
      Buffer.from(mail.text).toString('base64').match(/.{1,76}/g).join('\r\n')
    ].join('\r\n');
    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},
      body:JSON.stringify({raw:Buffer.from(mime).toString('base64url')})
    });
    return end(response.ok && (await response.json()).id ? 204 : 502);
  } catch {return end(502);}
};
