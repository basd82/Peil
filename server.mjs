import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {parse} from './status.mjs'
const base=process.env.ICINGA_URL

if(base && new URL(base).protocol!=='https:')throw Error('Gebruik HTTPS')
const types={'/index.html':'text/html','/app.js':'text/javascript','/style.css':'text/css','/sw.js':'text/javascript','/app.webmanifest':'application/manifest+json','/icon.png':'image/png','/small.png':'image/png'}
async function load(service,auth,base,db){
 const obj=service?'service':'host', path=(db?'icingadb/':'monitoring/list/')+obj+'s'
 const u=new URL(base.replace(/\/+$/,'')+'/'+path)
 const cols=db?['host.name',...(service?['service.name']:[]),...['soft_state','output','is_acknowledged','in_downtime'].map(x=>obj+'.state.'+x)]:['host_name',...(service?['service_description']:[]),...['state','output','acknowledged','in_downtime'].map(x=>obj+'_'+x)]
 u.searchParams.set('format','json')
 u.searchParams.set('columns',cols.join(','))
 const r=await fetch(u,{headers:{Accept:'application/json',Authorization:auth},redirect:'manual',signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw Error('Icinga HTTP '+r.status+' · controleer module, rechten en Basic Auth')
 return parse(await r.json(),service)
}
http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'")
 const path=req.url==='/'?'/index.html':req.url
 try{
 
 if(path==='/status' && req.method==='POST' && req.headers['x-peil']==='1' && req.headers.authorization?.startsWith('Basic ')){
 const url=new URL(decodeURIComponent(req.headers['x-url']))
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||base&&url.href!==new URL(base).href)return res.writeHead(403).end('Controleer het toegestane HTTPS-adres.')
 const db=req.headers['x-module']==='db'
 const rows=(await Promise.all([load(false,req.headers.authorization,url.href,db),load(true,req.headers.authorization,url.href,db)])).flat()
 return res.end(JSON.stringify(rows))
 }
 if(!Object.hasOwn(types,path))return res.writeHead(404).end()
 const data=await readFile(new URL('./public'+path,import.meta.url))
 res.writeHead(200,{'Content-Type':types[path]}).end(data)
 }catch(e){res.writeHead(502).end(/^(Icinga HTTP|Onbekend)/.test(e.message)?e.message:'Geen geldige respons. Controleer HTTPS, JSON-export en aanmelding.')}
}).listen(8791,'127.0.0.1',()=>console.log('Peil http://127.0.0.1:8791'))
