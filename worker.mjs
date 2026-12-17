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
 if(u.pathname==='/api/read')return relay(request,env)
 if(u.pathname==='/box.json')return Response.json({urls:['config','study'].map((x,i)=>({name:['综合直播','知识频道'][i],url:u.origin+'/'+x+'.json'}))},{headers:{'Access-Control-Allow-Origin':'*'}})
 if(u.pathname.startsWith('/api/'))return reply('Not found',404)
 if(u.pathname==='/')return env.ASSETS.fetch(new Request(new URL('/index.html',u),request))
 return env.ASSETS.fetch(request)
}}
