// textures.html を描き出して build/tex/*.png に保存する。 使い方: node textures.cjs <node_modules> <出力先>
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');const[nm,out]=process.argv.slice(2);
const T={'.css':'text/css','.html':'text/html','.woff2':'font/woff2','.woff':'font/woff'};
const s=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=u.startsWith('/npm/')?path.join(nm,u.slice(5)):path.join(__dirname,u);fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(d)})}).listen(0,async()=>{
const b=await chromium.launch(),p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(`http://localhost:${s.address().port}/textures.html`);const m=await p.evaluate(()=>run());fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/signs.json',JSON.stringify(m.signs));
for(const n of await p.evaluate(()=>Object.keys(OUT))){const d=await p.evaluate(n=>OUT[n].toDataURL('image/png'),n);fs.writeFileSync(`${out}/${n}.png`,Buffer.from(d.split(',')[1],'base64'))}
await b.close();s.close()});
