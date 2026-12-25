// SPDX-License-Identifier: AGPL-3.0-only
// Optional, separate readout process. No library, cookies, file API or generic proxy.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {randomBytes}=require('node:crypto');
const {spawn}=require('node:child_process');
const {Id:id,Version:version}=require('../plugin.json');
const page=fs.readFileSync(path.resolve(__dirname,'../dist/whale-dialogue-panel.html'));
const dir='/'+randomBytes(24).toString('hex')+'/';
let url;
const server=http.createServer(async(req,res)=>{
  const respond=(status,body='',type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'});
    res.end(body);
  };
  if(req.headers.host!==url.host)return respond(403);
  if(req.method==='GET' && req.url===dir)return respond(200,page,'text/html');
  if(req.method!=='POST'||req.url!==dir+'records'||req.headers.origin!==url.origin||
     req.headers['x-whale-panel']!=='1'||!['4','5'].includes(req.headers['content-length']))return respond(403);
  try{
    let op='';
    for await (const chunk of req)op+=chunk;
    if(!['read','clear'].includes(op))return respond(400);
    const up=await fetch('http://127.0.0.1:8787/api/plugins/run',{method:'POST',redirect:'error',signal:AbortSignal.timeout(6000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify({id,input:{decisionLog:true,clear:op==='clear'}})});
    const data=(await up.json()).result?.data;
    if(!up.ok||data?.version!==version||!Array.isArray(data.records))throw Error();
    const keys=['at','target','channel','counterpart','own','intent','tone','intensity','joke','sticker','emoji','count','multi','accent','rules'];
    const records=data.records.slice(0,16).map(r=>Object.fromEntries(keys.map(k=>[k,r[k]])));
    return respond(200,JSON.stringify({records,version:data.version,disabled:!!data.disabled}),'application/json');
  }catch{return respond(503)}
});
server.listen(0,'127.0.0.1',()=>{
  url=new URL('http://127.0.0.1:'+server.address().port+dir);
  console.log('鲸语调试台 · Ctrl+C 关闭\n'+url.href);
  if(process.argv.includes('--open')&&process.platform==='win32')
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',url.href],{windowsHide:true,stdio:'ignore'}).unref();
});
