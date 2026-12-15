// Optional local integration test. Only run against a trusted Whale Girl installation.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {JavaScriptPlugins}=require(path.resolve(process.argv[2],'src/services/javascriptPlugins.js'));
const meta=require('../plugin.json');
const javascript=fs.readFileSync(path.join(__dirname,'../dist/plugin.js'),'utf8');
async function main(){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'wd-host-'));
 const dir=path.join(root,'plugins');
 fs.mkdirSync(dir);
 const id=meta.Id;
 const data=JSON.stringify({id,api:meta.Api,kind:meta.Kind,hooks:meta.Hooks,permissions:meta.Permissions,javascript});
 const write=(suffix,text)=>fs.writeFileSync(path.join(dir,id+suffix),text);
 write('.flow.json',data);
 write('.enabled','1');
 write('.flow-grant.json',JSON.stringify({hash:createHash('sha256').update(data).digest('hex'),enabled:true,fullAccess:true,settings:{split:true}}));
 const runtime=new JavaScriptPlugins({dataDir:root,logger:{warn:console.warn}});
 try{
  assert.equal(runtime.installed().length,1);
  const ctx={key:'example',system:'initial',message:{platform:'wechat',senderId:'a',chatId:'room',chatType:'group',atMe:true,text:'你怎么看这场电竞决赛的团队配合？'}};
  const prompt=await runtime.run('chat.prompt',ctx);
  assert.match(prompt.system,/鲸语/);
  const result=await runtime.run('chat.reply',{...ctx,text:'关键在第二波。\n有人给队友争取了时间。'});
  assert.equal(result.text,'关键在第二波。\n\n\n有人给队友争取了时间。');
  const diagnostic=await runtime.runTool(id,{text:'哈哈，但我还是有点想哭'});
  assert.equal(diagnostic.data.tone,'quiet');
  console.log('Host passed',diagnostic.data.version,diagnostic.data.techniques);
 }finally{
  await runtime.stop();
  if(path.dirname(root)===os.tmpdir()&&path.basename(root).startsWith('wd-host-'))
   fs.rmSync(root,{recursive:true,force:true,maxRetries:3});
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
