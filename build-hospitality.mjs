// Render the reviewed portable portfolio as individually addressable HTML pages.
// Only the seven selected projects, two further works reached from Profile, the portfolio assets and supporting pages are public.
import { access, cp, rm, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

const out = 'dist/live';
const base = 'https://www.francescocappuccio.com';
const name = 'Francesco Cappuccio';
const html = (await readFile('hospitality/index.html', 'utf8')).replaceAll('\r\n', '\n');
const localMedia = html.replace(/href="https?:\/\/[^"]*"/gi, '');
const assets = new Set([...localMedia.matchAll(/([\w.-]+\.(?:jpg|png|webp|woff2|mp4))/g)].map(m => m[1]));
await Promise.all([...assets].map(file => access(join('hospitality/assets', file))));
await mkdir(out, { recursive: true });
await cp('hospitality/assets', join(out, 'assets'), {recursive:true});
const cv = 'francesco-cappuccio-lighting-design-cv.pdf';
await rm(join(out, cv), {force:true}); // Older builds included a CV with a personal address.

// R10. The eight original Falcons pictures answer again at their old addresses, /images/falcons-N.png.
// 3, 5, 6 and 8 are the pictures the Falcons page shows whole: vercel.json sends each old address to that file, for good.
// 1 and 2 are shown on the page cut above the name and the signature drawn on them; 4 and 7 are not shown.
// Those four original files are served with their pixels as they are (R15 writes who made them inside each file, further down).
// Nothing else of public/ is published.
const oldFalcons = {1:null, 2:null, 3:'falcons-wing.webp', 4:null, 5:'falcons-silver.webp', 6:'falcons-three.webp', 7:null, 8:'falcons-shadow.webp'};
const moves = JSON.parse(await readFile('vercel.json', 'utf8')).redirects;
await rm(join(out, 'images'), {recursive:true, force:true});
await mkdir(join(out, 'images'), {recursive:true});
for (const [n, file] of Object.entries(oldFalcons)) {
  const old = '/images/falcons-' + n + '.png', rule = moves.filter(r => r.source === old);
  if (file) {
    if (!assets.has(file) || rule.length !== 1 || rule[0].destination !== '/assets/' + file || rule[0].permanent !== true) throw new Error('Check the redirect of ' + old);
  } else if (rule.length) throw new Error(old + ' is served as a file: remove its redirect');
}

// R11. GIO' and The Bird and the Silk Thread have their pages again. Their five original pictures are among the assets,
// whole and at the same size: vercel.json sends each old address to that file, for good. No file is copied for them.
const oldWork = {'project7.jpg':'gio-front.webp', 'gio-detail-1.jpg':'gio-detail-1.webp', 'gio-detail-2.jpg':'gio-detail-2.webp',
  'bird-silk-thread-1.png':'bird-silk-thread-1.webp', 'bird-silk-thread-2.png':'bird-silk-thread-2.webp'};
for (const [old, file] of Object.entries(oldWork)) {
  const rule = moves.filter(r => r.source === '/images/' + old);
  if (!assets.has(file) || rule.length !== 1 || rule[0].destination !== '/assets/' + file || rule[0].permanent !== true) throw new Error('Check the redirect of /images/' + old);
}

function part(src, from, to) {
  const start = src.indexOf(from), end = src.indexOf(to, start + from.length);
  if (start < 0 || end < 0) throw new Error('Missing template section ' + from + ' … ' + to);
  return src.slice(start, end);
}
// Use the same local project data and renderer as the original. No external input.
const js = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
const {index, stage, projects, extras} = runInNewContext([
  'const ' + part(js, "L='LIT Lighting", 'const views='),
  'const VP={}, els={}, $=s=>els[s]??(els[s]={});',
  part(js, '/* index and project views */', '/* selected work'),
  "({index:els['#idx'].innerHTML, stage:els['#stage'].innerHTML, projects:P.map(p=>{render(p);return {...p,markup:VP.innerHTML}}), extras:X.map(p=>{render(p);return {...p,markup:VP.innerHTML}})})"
].join('\n'), Object.create(null), {timeout:1000, contextCodeGeneration:{strings:false,wasm:false}});

const paths = new Map([['#/', '/'], ['#/work', '/work/'], ['#/profile', '/about/'],
  ['#/contact', '/contact/'], ['#/recognition','/recognition/']]);
const projectInfo = {
  'pavilion-crown': ['damansara', 'Façade lighting for the entrance and drop-off at Pavilion Damansara Heights, Kuala Lumpur. Hand-blown glass diamonds light the façade after dark.', 2],
  'akuna': ['akuna-lighting-experience', 'For Akuna at Le Méridien Saigon, Francesco Cappuccio integrated narrow-beam spotlights into the canopy of Waves, a chandelier of 1,100 Murano glass tubes.', 5],
  'scacco-matto': ['scacco-matto', 'Scacco Matto, Italian for checkmate, is a portable lamp by Francesco Cappuccio: three magnetic elements make five lamps. Archiproducts Design Awards 2024 winner.'],
  'mandarin-oriental-bangkok': ['mandarin-oriental-riverside-bangkok', 'Francesco Cappuccio designed the Salice chandelier and Murano glass wall sconces for a riverside dining suite at Mandarin Oriental, Bangkok.'],
  'wai': ['wai', 'WAI at Sofitel Bangkok Sukhumvit. Two steel orchid petals and 1,200 suspended glass droplets form a chandelier inspired by the Thai greeting.'],
  'harvest-of-light': ['harvest', 'A fishing net in steel inspired Harvest of Light, a suspended light sculpture for the lobby of SOMA Riverside Hotel in Phnom Penh. LIT Lighting Design Awards 2025.'],
  'falcons': ['falcons', 'Falcons, a light sculpture study by Francesco Cappuccio: illuminated falcons in laser-cut aluminium, cast brass and crystal for museum galleries and hotel lobbies.', 'kasir-lit.webp'],
  // R11. The two works outside the seven, at their original addresses.
  'gio': ['gio', 'GIO’, a wall light by Francesco Cappuccio for Stonehill Golf Club: two orbs of frosted glass on a geometric metal backplate, in homage to Gio Ponti.'],
  'the-bird-and-the-silk-thread': ['the-bird-and-the-silk-thread', 'The Bird and the Silk Thread, a light sculpture by Francesco Cappuccio: a suspended bird in precision-cut crystal carries a ribbon, a tribute to the Silk Road.']
};
for (const p of [...projects, ...extras]) paths.set('#/work/' + p.s, '/work/' + projectInfo[p.s][0] + '/');
if (projects.length !== 7 || extras.length !== 2 || new Set(paths.values()).size !== 14) throw new Error('Check the seven project URLs and the two further works');
// Their addresses are pages: no redirect may stand on them, with or without the closing slash (trailingSlash adds it).
for (const p of extras) for (const old of [paths.get('#/work/' + p.s), paths.get('#/work/' + p.s).slice(0, -1)])
  if (moves.some(r => r.source === old)) throw new Error('Remove the redirect of ' + old);
const cover = 'pavilion-crown-1.webp';
const projectTitles = {
  'pavilion-crown':'The Pavilion Crown | Façade Lighting in Kuala Lumpur',
  'akuna':'Akuna Restaurant Lighting at Le Méridien Saigon',
  'scacco-matto':'Scacco Matto | Modular Portable Lamp',
  'mandarin-oriental-bangkok':'Mandarin Oriental, Bangkok | Murano Glass Chandelier',
  'wai':'WAI Chandelier at Sofitel Bangkok Sukhumvit',
  'harvest-of-light':'Harvest of Light | Hotel Lobby Lighting in Phnom Penh',
  'falcons':'Falcons | Illuminated Falcon Light Sculptures',
  'gio':'GIO’ Wall Light | Homage to Gio Ponti',
  'the-bird-and-the-silk-thread':'The Bird and the Silk Thread | Crystal Light Sculpture'
};
const pages = [
  ['home', 'Architectural Lighting Designer', html.match(/name="description" content="([^"]+)"/)[1], cover],
  ['work', 'Selected Work: Façade, Hotel and Restaurant Lighting', 'Seven projects: façade lighting in Kuala Lumpur, hotel chandeliers and light sculptures in Bangkok and Phnom Penh, a restaurant in Saigon, a lamp, falcons.', cover],
  ['profile', 'Italian Architect and Lighting Designer', 'Italian architect and independent lighting designer between Italy and Bangkok: hotel lighting, bespoke chandeliers, sourcing and quality control.', 'francesco-at-work.webp'],
  ['recognition', 'Lighting and Product Design Awards', 'Selected international awards for Francesco Cappuccio, including Red Dot, LIT Lighting Design Awards and the Archiproducts Design Awards.', cover],
  ['contact', 'Contact', 'Contact Francesco Cappuccio about architectural lighting design, hotel and restaurant projects, bespoke fixtures and consulting worldwide.', 'francesco-at-work.webp'],
  ...[...projects, ...extras].map(p => {
    const [,description,photo] = projectInfo[p.s];
    return ['project',projectTitles[p.s] ?? p.t,description,typeof photo==='string' ? photo : p.im[photo ?? p.th ?? 0][0],p];
  })
];
const header = html.slice(0,html.indexOf('<main>')+6);
const blocks = new Map([...part(html,'<main>','</main>').matchAll(/<div class="view" id="v-(\w+)"[^>]*>[\s\S]*?(?=<div class="view"|$)/g)].map(m=>[m[1],m[0].trim().replace(' hidden>', '>')]));
const footer = html.slice(html.indexOf('</main>'),html.lastIndexOf('<script>'));
const escape = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const linkedin = 'https://www.linkedin.com/in/francesco-cappuccio-532a6644/';
// One graph per page: the same WebSite and Person, by stable @id, on every page.
const website = {'@type':'WebSite','@id':base+'/#website',url:base+'/',name,inLanguage:'en'};
const personRef = {'@id':base+'/#francesco'};
const workId = p => base+paths.get('#/work/'+p.s)+'#work';
// R10. Falcons is Francesco Cappuccio's own design: there the Person is the creator of the work, not a contributor.
// Every picture of the page is listed with what is known of it. The six pictures of the collection carry the credit
// recorded for their originals in lib/image-metadata.json. The lit frame of the film and the sketch are of Kasir (about);
// since R15 they carry his statement too, on his own word (lib/image-rights.json, "confirmed").
const credits = JSON.parse(await readFile('lib/image-metadata.json', 'utf8'));
const originals = {'falcons-shahin.webp':1, 'falcons-nova.webp':2, 'falcons-wing.webp':3, 'falcons-silver.webp':5, 'falcons-three.webp':6, 'falcons-shadow.webp':8};
const named = {'falcons-shahin.webp':'Shahin', 'falcons-nova.webp':'Nova'};
const designer = {'@type':'Person', '@id':personRef['@id'], name};
// R14. Who made each published picture, and what the site may say of it. lib/image-rights.json names, for every picture
// file, the original it comes from; lib/image-metadata.json holds the credit recorded for that original.
// "own": his picture by that record. It carries author, credit and copyright notice, the page of its terms and the
// place on that page that says how to ask. "credited": another author's picture by that record: name and credit only.
// Everything else (no record, a frame of a film, a sketch with no record, an award logo, a brand mark) carries no statement.
// R15. "confirmed": his by his own word. The words, their date and what they cover are kept in the same file; the picture or
// film carries the statement of "own".
const rights = JSON.parse(await readFile('lib/image-rights.json', 'utf8'));
const usage = {license:base + rights.license, acquireLicensePage:base + rights.acquireLicensePage};
const pictureOf = file => file.replace(/\.(?:webp|jpg|png|svg)$/, '').replace(/-(?:800|1400|2200|2745)$/, '');
function statement(file) {
  const r = rights.pictures[pictureOf(file)];
  if (!r) throw new Error('No rights record for ' + file + ': add it to lib/image-rights.json');
  return stated(r, file);
}
function stated(r, file) {
  if (r.status === 'confirmed') {
    const word = rights.confirmed[r.confirmed];
    if (!word || word.by !== name || !word.words || !word.date || !word.covers) throw new Error('Check the confirmation of ' + file);
    return {creator:designer, creditText:name, copyrightNotice:'© ' + name, ...usage};
  }
  if (r.status !== 'own' && r.status !== 'credited') return null;
  const c = credits[r.original];
  if (!c || !c.creator || !c.creatorType || !c.creditText) throw new Error('Check the credit of ' + r.original);
  if (r.status === 'own') {
    if (c.creator !== name || c.creatorType !== 'Person' || !c.copyrightNotice) throw new Error(file + ' is not his by the record of ' + r.original);
    return {creator:designer, creditText:c.creditText, copyrightNotice:c.copyrightNotice, ...usage};
  }
  if (c.creator === name || c.copyrightNotice) throw new Error(file + ' reads as his in the record of ' + r.original + ': mark it own');
  return {creator:{'@type':c.creatorType, name:c.creator}, creditText:c.creditText};
}
// R15. The four original Falcons files served at their old addresses say, inside the file, who made them and where to ask.
// One XMP packet in one iTXt chunk, put before the picture data. Every chunk of the original stays as it is, in its order:
// taking the new chunk out gives the original file back, byte for byte. Nothing in the packet grants a licence.
const crcTable = Int32Array.from({length:256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = bytes => { let c = -1; for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunks(png, file) {
  if (png.length < 8 || !png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error(file + ' is not a PNG');
  const list = [];
  for (let at = 8; at < png.length;) {
    if (at + 12 > png.length) throw new Error('Cut chunk in ' + file);
    const type = png.toString('latin1', at + 4, at + 8), end = at + 12 + png.readUInt32BE(at);
    if (end > png.length || crc(png.subarray(at + 4, end - 4)) !== png.readUInt32BE(end - 4)) throw new Error('Damaged chunk ' + type + ' in ' + file);
    list.push({type, at, end});
    at = end;
  }
  if (list[0]?.type !== 'IHDR' || list.at(-1).type !== 'IEND' || !list.some(c => c.type === 'IDAT')) throw new Error('Check the chunks of ' + file);
  return list;
}
const xmpKey = 'XML:com.adobe.xmp';
function withPacket(png, text, file) {
  const list = chunks(png, file);
  if (list.some(c => /^[itz]TXt$/.test(c.type) && png.toString('latin1', c.at + 8, c.at + 8 + xmpKey.length) === xmpKey)) throw new Error(file + ' already carries a packet');
  // keyword, its end, no compression (flag, method), no language, no translated keyword, then the text in UTF-8
  const data = Buffer.concat([Buffer.from(xmpKey + '\0\0\0\0\0', 'latin1'), Buffer.from(text, 'utf8')]);
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write('iTXt', 4, 'latin1');
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc(chunk.subarray(4, 8 + data.length)), 8 + data.length);
  const first = list.find(c => c.type === 'IDAT').at;
  return Buffer.concat([png.subarray(0, first), chunk, png.subarray(first)]);
}
const xml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const alt = text => '<rdf:Alt><rdf:li xml:lang="x-default">' + xml(text) + '</rdf:li></rdf:Alt>';
const packet = o => [
  '<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>',
  '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
  ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
  '  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/">',
  '   <dc:title>' + alt(o.title) + '</dc:title>',
  '   <dc:description>' + alt(o.description) + '</dc:description>',
  '   <dc:creator><rdf:Seq><rdf:li>' + xml(o.creator) + '</rdf:li></rdf:Seq></dc:creator>',
  '   <dc:rights>' + alt(o.copyrightNotice) + '</dc:rights>',
  '   <dc:source>' + xml(o.work) + '</dc:source>',
  '   <photoshop:Credit>' + xml(o.creditText) + '</photoshop:Credit>',
  '   <xmpRights:Marked>True</xmpRights:Marked>',
  '   <xmpRights:WebStatement>' + xml(o.license) + '</xmpRights:WebStatement>',
  '   <xmpRights:UsageTerms>' + alt(o.ask + ' ' + o.acquireLicensePage) + '</xmpRights:UsageTerms>',
  '   <plus:Licensor><rdf:Seq><rdf:li rdf:parseType="Resource"><plus:LicensorName>' + xml(o.creator) + '</plus:LicensorName><plus:LicensorURL>' + xml(o.acquireLicensePage) + '</plus:LicensorURL></rdf:li></rdf:Seq></plus:Licensor>',
  '  </rdf:Description>',
  ' </rdf:RDF>',
  '</x:xmpmeta>',
  '<?xpacket end="r"?>'
].join('\n');
const kept = Object.entries(oldFalcons).filter(([, file]) => !file).map(([n]) => 'falcons-' + n + '.png');
if (kept.join() !== Object.keys(rights.served.files).join() || !paths.has('#/work/falcons') || paths.get('#/work/falcons') !== rights.served.work) throw new Error('lib/image-rights.json must describe the original files served: ' + kept.join(', '));
for (const [file, o] of Object.entries(rights.served.files)) {
  const c = credits[o.original], original = await readFile(join('public/images', file));
  if (o.original !== '/images/' + file || !o.title || !o.description) throw new Error('Check what is written inside ' + file);
  if (!c || c.creator !== name || c.creatorType !== 'Person' || !c.creditText || !c.copyrightNotice) throw new Error(file + ' is not his by the record of ' + o.original);
  if (original.readUInt32BE(16) !== c.width || original.readUInt32BE(20) !== c.height) throw new Error(file + ' is not the picture of the record');
  await writeFile(join(out, 'images', file), withPacket(original, packet({title:o.title, description:o.description, creator:c.creator,
    creditText:c.creditText, copyrightNotice:c.copyrightNotice, work:base + rights.served.work, ask:rights.served.ask, ...usage}), file));
}
// R15. What a film file says of itself: its weight, its length, the size of its picture, whether it has sound.
async function filmFacts(file) {
  const b = await readFile(join('hospitality/assets', file));
  const boxes = (from, to) => {
    const list = [];
    for (let at = from; at + 8 <= to;) {
      let size = b.readUInt32BE(at), head = 8;
      if (size === 1) { size = Number(b.readBigUInt64BE(at + 8)); head = 16; } else if (size === 0) size = to - at;
      if (size < head || at + size > to) throw new Error('Check the boxes of ' + file);
      list.push({type:b.toString('latin1', at + 4, at + 8), from:at + head, to:at + size});
      at += size;
    }
    return list;
  };
  const one = (list, type) => { const found = list.filter(x => x.type === type); if (found.length !== 1) throw new Error('Check ' + type + ' in ' + file); return found[0]; };
  const top = boxes(0, b.length), moov = boxes(one(top, 'moov').from, one(top, 'moov').to), mvhd = one(moov, 'mvhd'), long = b[mvhd.from] === 1;
  const seconds = (long ? Number(b.readBigUInt64BE(mvhd.from + 24)) : b.readUInt32BE(mvhd.from + 16)) / b.readUInt32BE(mvhd.from + (long ? 20 : 12));
  const tracks = moov.filter(x => x.type === 'trak').map(trak => {
    const inside = boxes(trak.from, trak.to), tkhd = one(inside, 'tkhd'), hdlr = one(boxes(one(inside, 'mdia').from, one(inside, 'mdia').to), 'hdlr');
    return {kind:b.toString('latin1', hdlr.from + 8, hdlr.from + 12), width:b.readUInt32BE(tkhd.to - 8) / 65536, height:b.readUInt32BE(tkhd.to - 4) / 65536};
  });
  const picture = tracks.filter(t => t.kind === 'vide');
  if (picture.length !== 1 || !(seconds > 0) || b.toString('latin1', 4, 8) !== 'ftyp') throw new Error('Check the tracks of ' + file);
  return {bytes:b.length, seconds, width:picture[0].width, height:picture[0].height, sound:tracks.some(t => t.kind === 'soun')};
}
const films = new Map();
for (const file of assets) if (file.endsWith('.mp4') && !rights.films[file]) throw new Error('No rights record for ' + file + ': add it to lib/image-rights.json');
for (const [file, r] of Object.entries(rights.films)) {
  if (!assets.has(file)) throw new Error('lib/image-rights.json names a film the site does not have: ' + file);
  if (stated(r, file)) films.set(file, await filmFacts(file));
}
function authored(work, p) {
  const piece = k => ({'@id':work['@id'].replace('#work', '#' + k.toLowerCase())});
  const record = (file, width, height, description, more) => ({'@type':'ImageObject', contentUrl:base + '/assets/' + file, url:base + '/assets/' + file, width, height, description, ...more});
  delete work.contributor;
  work.creator = designer;
  work.hasPart = ['Kasir', 'Shahin', 'Nova'].map(k => ({'@type':'CreativeWork', ...piece(k), name:k, creator:designer}));
  work.image = [
    record(p.reel.still, p.reel.w, p.reel.h, p.reel.sa, {name:'Kasir', about:piece('Kasir')}),
    ...p.im.map(m => {
      const n = originals[m[0]], caption = m[4] ? {caption:m[4]} : {};
      if (!n) {
        if (!m[0].startsWith('kasir-')) throw new Error('No credit on record for ' + m[0]);
        return record(m[6] || m[0], m[1], m[2], m[3], {...caption, about:piece('Kasir')});
      }
      const c = credits['/images/falcons-' + n + '.png'];
      if (!c || c.creator !== name || c.creatorType !== 'Person' || !c.creditText || !c.copyrightNotice) throw new Error('Check the credit of falcons-' + n + '.png');
      const k = named[m[0]];
      return record(m[0], m[1], m[2], m[3], {...(k ? {name:k, about:piece(k)} : {}), ...caption, creator:designer, creditText:c.creditText, copyrightNotice:c.copyrightNotice});
    })
  ];
  // R15. The film of Kasir is his by his own word. Its record says only what the page and the file say: the name the page
  // gives the film, the sentence the page writes of it, and the file's own type, length, picture size and weight.
  const filmSaid = stated(rights.films[p.reel.src], p.reel.src), film = films.get(p.reel.src), told = p.tx.at(-1);
  if (filmSaid) {
    if (!film || film.width !== p.reel.w || film.height !== p.reel.h || p.reel.time !== '00:' + String(Math.round(film.seconds)).padStart(2, '0') || !told.includes('film') || !told.includes(p.reel.nm)) throw new Error('Check the film ' + p.reel.src);
    work.video = {'@type':'VideoObject', '@id':work['@id'].replace('#work', '#' + p.reel.nm.toLowerCase() + '-film'), name:p.reel.label, description:told,
      contentUrl:base + '/assets/' + p.reel.src, url:base + '/assets/' + p.reel.src, encodingFormat:'video/mp4', duration:'PT' + film.seconds + 'S', width:film.width, height:film.height,
      contentSize:film.bytes + ' B', thumbnailUrl:base + '/assets/' + p.reel.poster, about:piece(p.reel.nm), ...filmSaid};
  }
  // The collection was published under his name by Designooor; the date is the one printed on that article.
  work.subjectOf = {'@type':'Article', headline:'Falcons', url:'https://designooor.com/falcons/', datePublished:'2024-12-27',
    publisher:{'@type':'Organization', name:'Designooor', url:'https://designooor.com/'}};
}
// R11. GIO' and The Bird and the Silk Thread are his own designs: the Person is the creator of each work. Every picture of
// the page is one of the five originals; it carries the credit recorded for that original in lib/image-metadata.json.
const ownWork = {
  'gio': {material:['Frosted glass', 'Metal'], producer:{'@type':'Organization', name:'Lightsculptures'}},
  'the-bird-and-the-silk-thread': {material:'Precision-cut crystal', about:{'@type':'Thing', name:'Silk Road'}}
};
const firstAddress = Object.fromEntries(Object.entries(oldWork).map(([old, file]) => [file, '/images/' + old]));
function own(work, p) {
  delete work.contributor;
  work.creator = designer;
  Object.assign(work, ownWork[p.s]);
  work.image = p.im.map(m => {
    const c = credits[firstAddress[m[0]]];
    if (!c || c.creator !== name || c.creatorType !== 'Person' || !c.creditText || !c.copyrightNotice || c.width !== m[1] || c.height !== m[2]) throw new Error('Check the credit of ' + m[0]);
    return {'@type':'ImageObject', contentUrl:base + '/assets/' + m[0], url:base + '/assets/' + m[0], width:m[1], height:m[2], description:m[3],
      creator:designer, creditText:c.creditText, copyrightNotice:c.copyrightNotice};
  });
}
function metadata(view, title, description, photo, url, project, used) {
  if (!assets.has(photo)) throw new Error('Unknown cover ' + photo);
  const image = base + '/assets/' + photo;
  const person = {'@type':'Person','@id':personRef['@id'],name,url:base+'/about/',
    jobTitle:'Architectural Lighting Designer',image:base+'/assets/francesco-at-work.webp',sameAs:[linkedin,'https://www.instagram.com/francescocappucciodesign/']};
  const page = {'@type':({work:'CollectionPage',profile:'ProfilePage',contact:'ContactPage'})[view] || 'WebPage','@id':url+'#webpage',
    url,name:title,description,image,inLanguage:'en',isPartOf:{'@id':website['@id']}};
  const graph = [page, website, person];
  if (project) {
    page.mainEntity = {'@id':workId(project)};
    const work = {'@type':'CreativeWork','@id':workId(project),name:project.t,url,description,image,contributor:personRef};
    if (project.s === 'falcons') authored(work, project);
    else if (ownWork[project.s]) own(work, project);
    // R14. The other six projects list their photographs too, each with what the record says of it.
    else work.image = project.im.map(m => ({'@type':'ImageObject', contentUrl:base + '/assets/' + m[0], url:base + '/assets/' + m[0], width:m[1], height:m[2], description:m[3], ...(m[4] ? {caption:m[4]} : {})}));
    for (const picture of work.image) Object.assign(picture, statement(picture.contentUrl.slice(base.length + 8)));
    graph.push(work);
  } else if (view==='work') {
    // Selected Work is a collection of the seven projects, not a page about the person.
    page.mainEntity = {'@type':'ItemList',numberOfItems:projects.length,itemListElement:projects.map((p,i)=>({'@type':'ListItem',position:i+1,
      item:{'@type':'CreativeWork','@id':workId(p),name:p.t,url:base+paths.get('#/work/'+p.s)}}))};
    page.about = personRef;
  } else page.mainEntity = personRef;
  // R14. Every picture file the page calls, at each size, carries the statement of its picture.
  const told = new Set(graph.flatMap(node => Array.isArray(node.image) ? node.image.map(picture => picture.contentUrl) : []));
  // R15. A page that shows a confirmed picture speaks for every size of it the site serves, also one no page calls
  // (kasir-lit-800.webp).
  const sizes = used.flatMap(file => { const r = rights.pictures[pictureOf(file)]; return r?.status === 'confirmed' ? r.files : []; });
  for (const file of new Set([...used, ...sizes])) {
    const said = statement(file), address = base + '/assets/' + file;
    if (said && !told.has(address)) graph.push({'@type':'ImageObject', contentUrl:address, ...said});
  }
  const meta = {'og:title':title,'og:description':description,'og:url':url,'og:image':image,
    'og:site_name':name,'og:type':'website','twitter:card':'summary_large_image','twitter:title':title,
    'twitter:description':description,'twitter:image':image};
  return [
    '<title>'+escape(title)+'</title>',
    '<meta name="description" content="'+escape(description)+'">',
    '<link rel="canonical" href="'+url+'">',
    ...Object.entries(meta).map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+escape(v)+'">'),
    '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replaceAll('<','\\u003c')+'</script>'
  ].join('\n');
}
function runtime(view,p) {
  const bits = [
    "(()=>{const root=document.documentElement,st=root.style,$=s=>document.querySelector(s),VP=$('#v-project'),bar=$('#bar'),mb=$('#menuBtn'),rm=matchMedia('(prefers-reduced-motion: reduce)'),view=root.dataset.view,flows=[];let passing=false;",
    part(js, '/* menu */','/* index and project views */'),
    "bar.addEventListener('click',e=>{if(e.target.closest('a'))menu(false)});",
    part(js, '/* selected work','/* viewer */')
  ];
  if(view==='home') bits.push("let queued=false,sig='';",part(js,'/* the dimmer:','/* menu */'),
    "update();addEventListener('pageshow',request);");
  if(p) bits.push('const proj='+JSON.stringify({im:p.im})+';',part(js,'/* viewer */','/* films'));
  if((p && (p.reel || p.film)) || view==='recognition') bits.push(part(js,'/* films','/* contact form */'));
  if(view==='contact') bits.push(part(js,'/* contact form */','/* passages'));
  bits.push(part(js,'/* passages','/* views */'));
  // #ready closes the page: the first frame waits for it (link rel=expect in the head), so a passage finds its photograph.
  return '<script>\n'+bits.join('\n')+'\n})();\n</script>\n<i id="ready" hidden></i>\n</body>\n</html>\n';
}

async function emit(path,source) {
  if (source.includes('#/')) throw new Error('Unresolved hash navigation on ' + path);
  await mkdir(join(out,path), {recursive:true});
  // Measure only the public site. Skip local previews and alternate deployment URLs.
  const analytics = `<script>
if(location.origin === '${base}') {
  window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
  const analytics = document.createElement('script');
  analytics.src = '/_vercel/insights/script.js';
  analytics.defer = true;
  document.head.appendChild(analytics);
}
</script>`;
  await writeFile(join(out,path,'index.html'),source.replace('<style>',analytics+'\n<style>'));
}
const images = new Map();
for (const [view,label,description,photo,p] of pages) {
  const active = '#/' + (p?extras.includes(p)?'profile':'work':view==='home'?'':view);
  const path = paths.get(p?'#/work/'+p.s:active);
  const tone = p?.tone || (view==='recognition'?'night':'day');
  const title = view==='home'?name+' — '+label:label+' — '+name;
  const head = header.replace('<html lang="en">','<html lang="en" data-view="'+view+'" data-tone="'+tone+'">')
    .replace(/<title>.*?<\/title>\n<meta name="description"[^>]*>/,()=>'<!--metadata-->')
    .replace(/<nav id="nav"[\s\S]*?<\/nav>/,nav=>nav.replace('href="'+active+'"','href="'+active+'" aria-current="page"'));
  let content = blocks.get(view);
  if (view==='work') content = content.replace('id="idx"></ul>',()=> 'id="idx">'+index+'</ul>').replace('id="stage"></div>',()=> 'id="stage">'+stage+'</div>');
  if (p) content = content.replace('id="v-project"></div>',()=> 'id="v-project">'+p.markup+'</div>');
  let doc = [head,content,footer,runtime(view,p)].join('\n')
    .replace(/href="(#\/[^"]*)"/g,(_,hash)=>{
      if(!paths.has(hash)) throw new Error('Unknown path '+hash);
      return 'href="'+paths.get(hash)+'"';
    }).replace(/(["'(]|, )assets\//g,'$1/assets/');
  // R14. The pictures of the page: in its markup at every size, in its viewer, and as its share picture.
  const used = [...new Set([photo, ...[...doc.matchAll(/\/assets\/([\w.-]+\.(?:webp|jpg|png|svg))/g)].map(m => m[1]),
    ...(p ? p.im.flatMap(m => m[6] ? [m[0], m[6]] : [m[0]]) : [])])];
  if (!doc.includes('<!--metadata-->')) throw new Error('No place for the metadata of ' + path);
  doc = doc.replace('<!--metadata-->', () => metadata(view,title,description,photo,base+path,p,used));
  if (!doc.includes('<h1') || (p && !doc.includes('class="shot ')) || (view==='work' && !doc.includes('id="stage"><img'))) throw new Error('Missing content for ' + path);
  if (view==='home' || p || view==='profile') {
    const photos = new Set([...doc.matchAll(/<img [^>]*?\bsrc="(\/assets\/[^"]+\.webp)"/g)].map(m=>m[1]));
    images.set(path,[...photos].map(src=>'<image:image><image:loc>'+base+src+'</image:loc></image:image>').join(''));
  }
  await emit(path,doc);
}
const urls = [...paths.values()];
for (const path of ['/privacy/','/terms/','/copyright/']) {
  const legal = await readFile(join('hospitality',path,'index.html'),'utf8');
  await emit(path,legal.replace('<style>', '<link rel="canonical" href="'+base+path+'">\n<style>'));
  urls.push(path);
}
if (!urls.includes(rights.license) || !(await readFile(join('hospitality', rights.license, 'index.html'), 'utf8')).includes('id="' + rights.acquireLicensePage.split('#')[1] + '"')) throw new Error('The page of the terms, or the place that says how to ask, is missing');
// The page of a missing address has no footer: its sheet stays as it was.
const terms = (await readFile('hospitality/terms/index.html','utf8')).replace(/footer\{[^}]*\}footer>\*\{[^}]*\}/, '');
await writeFile(join(out,'404.html'),terms.slice(0,terms.indexOf('<main>')).replace('<title>Terms','<meta name="robots" content="noindex">\n<title>Page not found').replace(/<meta name="description"[^>]*>\s*/,'')+
  '<main><h1>Page not found</h1><p>This page is no longer available.</p><p><a href="/work/">Selected work</a></p></main></html>\n');
await writeFile(join(out,'robots.txt'),'User-agent: *\nAllow: /\n\nSitemap: '+base+'/sitemap.xml\n');
await writeFile(join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  urls.map(u=>'  <url><loc>'+base+u+'</loc>'+(images.get(u)||'')+'</url>').join('\n')+'\n</urlset>\n');
console.log('Built '+urls.length+' URLs and '+assets.size+' referenced assets.');
console.log('Old addresses of GIO’ and The Bird and the Silk Thread: '+Object.keys(oldWork).length+' permanent redirects to the same pictures.');
console.log('Old Falcons addresses: '+Object.values(oldFalcons).filter(f=>!f).length+' original files in /images/, '+Object.values(oldFalcons).filter(Boolean).length+' permanent redirects.');
