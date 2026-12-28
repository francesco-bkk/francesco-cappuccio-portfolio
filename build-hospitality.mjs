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
// Those four original files are served as they are. Nothing else of public/ is published.
const oldFalcons = {1:null, 2:null, 3:'falcons-wing.webp', 4:null, 5:'falcons-silver.webp', 6:'falcons-three.webp', 7:null, 8:'falcons-shadow.webp'};
const moves = JSON.parse(await readFile('vercel.json', 'utf8')).redirects;
await rm(join(out, 'images'), {recursive:true, force:true});
await mkdir(join(out, 'images'), {recursive:true});
for (const [n, file] of Object.entries(oldFalcons)) {
  const old = '/images/falcons-' + n + '.png', rule = moves.filter(r => r.source === old);
  if (file) {
    if (!assets.has(file) || rule.length !== 1 || rule[0].destination !== '/assets/' + file || rule[0].permanent !== true) throw new Error('Check the redirect of ' + old);
  } else {
    if (rule.length) throw new Error(old + ' is served as a file: remove its redirect');
    await cp(join('public/images', 'falcons-' + n + '.png'), join(out, 'images', 'falcons-' + n + '.png'));
  }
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
// recorded for their originals in lib/image-metadata.json. For the lit frame of the film and for the sketch only the
// design of Kasir is credited (about): no source in the project says who made those two pictures.
const credits = JSON.parse(await readFile('lib/image-metadata.json', 'utf8'));
const originals = {'falcons-shahin.webp':1, 'falcons-nova.webp':2, 'falcons-wing.webp':3, 'falcons-silver.webp':5, 'falcons-three.webp':6, 'falcons-shadow.webp':8};
const named = {'falcons-shahin.webp':'Shahin', 'falcons-nova.webp':'Nova'};
const designer = {'@type':'Person', '@id':personRef['@id'], name};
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
function metadata(view, title, description, photo, url, project) {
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
    graph.push(work);
  } else if (view==='work') {
    // Selected Work is a collection of the seven projects, not a page about the person.
    page.mainEntity = {'@type':'ItemList',numberOfItems:projects.length,itemListElement:projects.map((p,i)=>({'@type':'ListItem',position:i+1,
      item:{'@type':'CreativeWork','@id':workId(p),name:p.t,url:base+paths.get('#/work/'+p.s)}}))};
    page.about = personRef;
  } else page.mainEntity = personRef;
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
    .replace(/<title>.*?<\/title>\n<meta name="description"[^>]*>/,()=>metadata(view,title,description,photo,base+path,p))
    .replace(/<nav id="nav"[\s\S]*?<\/nav>/,nav=>nav.replace('href="'+active+'"','href="'+active+'" aria-current="page"'));
  let content = blocks.get(view);
  if (view==='work') content = content.replace('id="idx"></ul>',()=> 'id="idx">'+index+'</ul>').replace('id="stage"></div>',()=> 'id="stage">'+stage+'</div>');
  if (p) content = content.replace('id="v-project"></div>',()=> 'id="v-project">'+p.markup+'</div>');
  const doc = [head,content,footer,runtime(view,p)].join('\n')
    .replace(/href="(#\/[^"]*)"/g,(_,hash)=>{
      if(!paths.has(hash)) throw new Error('Unknown path '+hash);
      return 'href="'+paths.get(hash)+'"';
    }).replace(/(["'(]|, )assets\//g,'$1/assets/');
  if (!doc.includes('<h1') || (p && !doc.includes('class="shot ')) || (view==='work' && !doc.includes('id="stage"><img'))) throw new Error('Missing content for ' + path);
  if (view==='home' || p || view==='profile') {
    const photos = new Set([...doc.matchAll(/<img [^>]*?\bsrc="(\/assets\/[^"]+\.webp)"/g)].map(m=>m[1]));
    images.set(path,[...photos].map(src=>'<image:image><image:loc>'+base+src+'</image:loc></image:image>').join(''));
  }
  await emit(path,doc);
}
const urls = [...paths.values()];
for (const path of ['/privacy/','/terms/']) {
  const legal = await readFile(join('hospitality',path,'index.html'),'utf8');
  await emit(path,legal.replace('<style>', '<link rel="canonical" href="'+base+path+'">\n<style>'));
  urls.push(path);
}
const terms = await readFile('hospitality/terms/index.html','utf8');
await writeFile(join(out,'404.html'),terms.slice(0,terms.indexOf('<main>')).replace('<title>Terms','<meta name="robots" content="noindex">\n<title>Page not found').replace(/<meta name="description"[^>]*>\s*/,'')+
  '<main><h1>Page not found</h1><p>This page is no longer available.</p><p><a href="/work/">Selected work</a></p></main></html>\n');
await writeFile(join(out,'robots.txt'),'User-agent: *\nAllow: /\n\nSitemap: '+base+'/sitemap.xml\n');
await writeFile(join(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
  urls.map(u=>'  <url><loc>'+base+u+'</loc>'+(images.get(u)||'')+'</url>').join('\n')+'\n</urlset>\n');
console.log('Built '+urls.length+' URLs and '+assets.size+' referenced assets.');
console.log('Old addresses of GIO’ and The Bird and the Silk Thread: '+Object.keys(oldWork).length+' permanent redirects to the same pictures.');
console.log('Old Falcons addresses: '+Object.values(oldFalcons).filter(f=>!f).length+' original files in /images/, '+Object.values(oldFalcons).filter(Boolean).length+' permanent redirects.');
