function reply(message,status){return new Response(message,{status,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}})}
async function relay(request,env){
 if(request.method!=='POST')return reply('请使用 POST',405)
 if(request.headers.get('Origin')!==new URL(request.url).origin||request.headers.get('Content-Type')!=='application/json')return reply('仅限本站请求',403)
 const client=request.headers.get('CF-Connecting-IP')||'local'
 if(!(await env.READ_LIMITER.limit({key:client})).success)return reply('读取过于频繁，请稍后重试',429)
 if(Number(request.headers.get('content-length'))>16384)return reply('地址过长',413)
 let url
 try{url=new URL((await request.json()).url)}catch{return reply('无效链接',400)}
 const host=url.hostname.toLowerCase().replace(/\.$/,'')
 if(!['http:','https:'].includes(url.protocol)||url.port||url.username||url.password||url.href.length>8192||!host.includes('.')||!/[a-z]$/i.test(host)||!/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(host)||/\.(local|internal|localhost|lan|home|invalid|test|arpa)$/.test(host)||host===new URL(request.url).hostname)return reply('仅支持公开域名的标准 HTTP(S) 链接',400)
 try{
 const r=await fetch(url.href,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json, application/vnd.apple.mpegurl, audio/x-mpegurl, text/plain, */*'}})
 if(r.status>=300&&r.status<400)return reply('源站重定向，请填写最终直链',422)
 if(!r.ok||!r.body)return reply('源站响应 HTTP '+r.status,502)
 if(/text\/html|video\/|image\//i.test(r.headers.get('Content-Type')||''))return reply('需要配置或列表直链',422)
 const reader=r.body.getReader(),parts=[];let total=0
 while(true){const {done,value}=await reader.read();if(done)break
 total+=value.byteLength;if(total>5242880){await reader.cancel();return reply('文件超过 5 MB',413)}parts.push(value)}
 const body=await new Blob(parts).text()
 if(!/^\s*(?:[\[{]|#EXTM3U|#EXTINF)/i.test(body)&&!/^.{1,256}[,，]\s*(?:#genre#|(?:https?|rtmps?|rtsp|udp|rtp):\/\/)/im.test(body))return reply('未识别 JSON、M3U 或 TXT 列表',422)
 return reply(body,200)
 }catch{return reply('代理无法读取源站或请求超时',502)}
}
export default {async fetch(request,env){
 const u=new URL(request.url)
 if(u.pathname.startsWith('/live/'))return dynamicLive(request,env)
 if(u.pathname==='/api/read')return relay(request,env)
 if(u.pathname==='/box.json')return Response.json({urls:['config','study'].map((x,i)=>({name:['综合直播','知识频道'][i],url:u.origin+'/'+x+'.json'}))},{headers:{'Access-Control-Allow-Origin':'*'}})
 if(u.pathname.startsWith('/api/'))return reply('Not found',404)
 if(u.pathname==='/')return env.ASSETS.fetch(new Request(new URL('/index.html',u),request))
 return env.ASSETS.fetch(request)
}}

function normal(s){
 const v=s.normalize('NFKC').trim().replace(/(?:[ _-]*(?:高清|超清|标清|HD|FHD))+$/i,'').trim()||s.trim()
 const m=v.match(/^(?:CCTV|央视)[\s_-]*0?(\d{1,2})(\+|PLUS)?(?:[\s_-]*[\u4e00-\u9fa5]+)?$/i)
 return m?'CCTV-'+m[1]+(m[2]?'+':''):v
}
const chanKey=s=>normal(s).replace(/\s/g,'').toUpperCase()
function parseList(text,base='',defaultUA=''){
 let group='',meta=null,ua=defaultUA,rows=[]
 const attr=(s,k)=>s.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i'))?.[1]||''
 function add(name,url,props){
 url=url.trim().replace(/\$[^/?&]*$/,'')
 if(!/^[a-z][\w+.-]*:\/\//i.test(url)){if(!base||!url)return;try{url=new URL(url,base).href}catch{return}}
 if(!/^(https?|rtmps?|rtsp|udp|rtp):\/\//i.test(url)||!name.trim())return
 rows.push({name:normal(name),group:group||'',ua,url,...props})}
 for(let line of text.split(/\r?\n/)){
 line=line.trim();if(!line)continue
 if(/^#EXTINF:/i.test(line)){
 const name=line.slice(line.lastIndexOf(',')+1).trim()
 meta={name,group:attr(line,'group-title'),logo:attr(line,'tvg-logo'),id:attr(line,'tvg-id')}
 ua=attr(line,'http-user-agent')||defaultUA;continue}
 const opt=line.match(/^(?:#EXTVLCOPT:http-user-agent|ua)=(.*)$/i)
 if(opt){ua=opt[1].trim();continue}
 if(line.startsWith('#'))continue
 if(meta){add(meta.name,line,meta);meta=null;ua=defaultUA;continue}
 const pos=line.indexOf(',');if(pos<1)continue
 const n=line.slice(0,pos).trim(),urls=line.slice(pos+1).trim()
 if(urls==='#genre#'){group=n;ua=defaultUA;continue}
 for(const u of urls.split(/#(?=[a-z]+:\/\/)/i))add(n,u,{})
 }
 return rows
}
﻿function obj(x){return x!==null&&typeof x==="object"&&!Array.isArray(x)}
function stable(v){
 if(Array.isArray(v))return v.map(stable)
 return obj(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v
}

﻿async function dynamicLive(request,env){
 const u=new URL(request.url)
 if(!env.LIVE_KEY||env.LIVE_KEY.length<24||u.pathname!=='/live/'+encodeURIComponent(env.LIVE_KEY)+'.json'||request.method!=='GET')return reply('Not found',404)
 if(!(await env.READ_LIMITER.limit({key:'live:'+request.headers.get('CF-Connecting-IP')})).success)return reply('Too many requests',429)
 try{
 const config=JSON.parse(env.LIVE_CONFIG),sources=Array.isArray(config)?config:config.lives
 if(!Array.isArray(sources)||!sources.length)return reply('Missing lives',503)
 const results=[]
 async function read(x){
 if(Array.isArray(x.groups))return x.groups
 const url=new URL(x.url)
 if(!['http:','https:'].includes(url.protocol)||url.hostname===u.hostname)return null
 const headers=new Headers(x.header||{})
 if(x.ua)headers.set('User-Agent',x.ua)
 if(x.referer)headers.set('Referer',x.referer)
 if(x.origin)headers.set('Origin',x.origin)
 const r=await fetch(url.href,{headers,redirect:'error',signal:AbortSignal.timeout(10000),cache:'no-store'})
 if(!r.ok||!r.body)return null
 const parts=[];let size=0
 for await(const part of r.body){size+=part.byteLength;if(size>5242880)return null;parts.push(part)}
 const text=await new Blob(parts).text()
 if(/^\s*[\[{]/.test(text)){const j=JSON.parse(text);return Array.isArray(j)?j:j.groups}
 if(/#EXT-X-(?:TARGETDURATION|STREAM-INF)/i.test(text))return null
 return parseList(text,url.href,x.ua).filter(r=>!r.name.startsWith('更新时间')).map(r=>({name:r.group,channel:[{name:r.name,urls:[r.url],ua:r.ua||undefined,logo:r.logo||x.logo,tvgId:r.id||undefined}]}))
 }
 let next=0
 async function run(){while(next<sources.length){const i=next++;try{const groups=await read(sources[i]);if(Array.isArray(groups))results[i]=groups.filter(g=>!g.pass&&Array.isArray(g.channel)&&g.channel.every(c=>c.name&&Array.isArray(c.urls)&&c.urls.length))}catch{}}}
 await Promise.all(Array.from({length:Math.min(4,sources.length)},run))
 const buckets=new Map(),index=new Map(),fallback=[]
 let count=0
 sources.forEach((x,i)=>{
 if(!results[i]){fallback.push(x);return}
 const defaults={}
 for(const f of ['ua','referer','origin','header','epg','logo','click','catchup','parse','format'])if(x[f]!=null)defaults[f]=x[f]
 for(const g of results[i])for(const c of g.channel){
 const name=normal(String(c.name)),group=g.name||(/^CCTV-/.test(name)?'央视':name.includes('卫视')?'卫视':'其他')
 const props={...defaults,...c}
 for(const f of Object.keys(defaults))if(!props[f])props[f]=defaults[f]
 const {name:unused,urls,logo,tvgId,number,tvgName,...opts}=props
 const id=chanKey(name),sig=JSON.stringify(stable(opts))
 if(!index.has(id))index.set(id,new Map())
 const variants=index.get(id)
 if(!variants.has(sig)){
 const entry={...props,name:variants.size?name+' · '+(variants.size+1):name,urls:[]}
 if(!buckets.has(group))buckets.set(group,{name:group,channel:[]})
 buckets.get(group).channel.push(entry);variants.set(sig,{entry,seen:new Set()});count++
 }
 const {entry,seen}=variants.get(sig)
 for(const u of urls){const key=String(u).split('$')[0];if(!seen.has(key)){seen.add(key);entry.urls.push(u)}}
 }
 })

 if(!count)return reply('No channels available',502)
 const out=Array.isArray(config)?{}:config
 out.lives=[{name:'全部直播',groups:[...buckets.values()]}]
 return Response.json(out,{headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}})
 }catch{return reply('Check LIVE_CONFIG',503)}
}
