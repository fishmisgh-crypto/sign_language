import fs from 'fs';
const b=fs.readFileSync('assets/fonts/NotoSansEthiopic-VF.ttf');
const n=b.readUInt16BE(4); let cmapOff;
for(let i=0;i<n;i++){const o=12+i*16;if(b.toString('ascii',o,o+4)==='cmap')cmapOff=b.readUInt32BE(o+8);}
const nSub=b.readUInt16BE(cmapOff+2); let best=null;
for(let i=0;i<nSub;i++){const o=cmapOff+4+i*8;const off=b.readUInt32BE(o+4);const fmt=b.readUInt16BE(cmapOff+off);
 if(fmt===4&&!best)best=cmapOff+off; if(fmt===12)best=cmapOff+off;}
function gid(cp){const fmt=b.readUInt16BE(best);
 if(fmt===12){const c=b.readUInt32BE(best+12);for(let i=0;i<c;i++){const o=best+16+i*12;const s=b.readUInt32BE(o),e=b.readUInt32BE(o+4),g=b.readUInt32BE(o+8);if(cp>=s&&cp<=e)return g+(cp-s);}return 0;}
 const segX2=b.readUInt16BE(best+6),seg=segX2/2,endO=best+14,startO=endO+segX2+2,deltaO=startO+segX2,rangeO=deltaO+segX2;
 for(let i=0;i<seg;i++){const end=b.readUInt16BE(endO+i*2);if(cp<=end){const st=b.readUInt16BE(startO+i*2);if(cp<st)return 0;
  const d=b.readInt16BE(deltaO+i*2),ro=b.readUInt16BE(rangeO+i*2);
  if(ro===0)return (cp+d)&0xffff;
  const g=b.readUInt16BE(rangeO+i*2+ro+(cp-st)*2);return g===0?0:(g+d)&0xffff;}}
 return 0;}

let html=fs.readFileSync('index.html','utf8');

html=html.replace(/<!--[\s\S]*?-->/g,' ').replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ');
html=html.replace(/&nbsp;/g,'\u00A0').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#\d+;/g,'');
const missing=new Map(), seen=new Set();
for(const ch of html){
  const cp=ch.codePointAt(0);
  if(cp<0x20||seen.has(cp))continue; seen.add(cp);
  if(gid(cp)===0) missing.set(cp,ch);
}
console.log(`Distinct characters on the page: ${seen.size}`);
if(missing.size===0){ console.log('ALL COVERED by NotoSansEthiopic-VF — no fallback, no tofu.'); }
else{ console.log('MISSING from the bundled font:');
  for(const [cp,ch] of missing) console.log(`  U+${cp.toString(16).toUpperCase().padStart(4,'0')}  "${ch}"`); }
process.exit(missing.size?1:0);
