const test=require('node:test');
const assert=require('node:assert/strict');
const {hooks}=require('../dist/plugin.js');
const prompt=hooks['chat.prompt'], reply=hooks['chat.reply'];
const context=(text, fields={})=>({system:'原有角色卡',now:1200,key:'sample',message:{
  text,platform:'wechat',senderId:'u',chatType:'private',chatId:'u',...fields}});
const diagnosis=text=>hooks['tool.run']({input:{text}}).data;
for(const [text,expected] of [
  ['我终于考过了！！','up'],['哈哈，还是没考上','quiet'],
  ['他说“我终于考过了”','plain'],['好委屈','care'],['我不同意你的结论','think'],
  ['我还没说完','pause'],['你理解错了','fix'],['我想你了','plain'],
  ['昨晚的晚霞很漂亮','art'],['我在想人生的意义','reflect'],
  ['清唱《测试》','skip'],['/help','skip'],['气死我了','firm'],['请原样输出','skip']
])test(text,()=>assert.equal(diagnosis(text).tone,expected));
test('no duplicate prompt, no raw untrusted text or invalid context',()=>{
  const ctx=context('我觉得这个事有点离谱 CODE987');
  const res=prompt(ctx);
  assert(res.system.startsWith(ctx.system));
  assert(!res.system.includes('CODE987'));
  assert.deepEqual(prompt({...ctx,...res}),{});
  assert.deepEqual(prompt({...ctx,system:'x'.repeat(64000)}),{});
  for(const flag of [{directedElsewhere:true},{replyToUserId:'b'},{platform:'other'},{senderId:''}])
    assert.deepEqual(prompt(context('你怎么看',flag)),{});
});
test('private contact mode requires opt-in and never applies in groups',()=>{
 const ctx=context('我想你了');ctx.settings={closeContacts:['u']};
 assert.match(prompt(ctx).system,/靠近/);
 ctx.message.chatType='group';ctx.message.chatId='room';
 assert.doesNotMatch(prompt(ctx).system,/靠近/);
});
test('no accidental content loss or default splitting',()=>{
 const ctx=context('你怎么看这场比赛');
 const text='我喜欢第二场。\n最后一球真漂亮。';
 assert.deepEqual(reply({...ctx,text}),{});
 ctx.settings={split:true};
 assert.equal(reply({...ctx,text}).text,text.replace('\n','\n\n\n'));
 for(const s of ['https://example.org\n链接','1. 天气\n2. 晴天','因为\n所以','我想，\n明天去','甲\n\n乙','[[sticker:开心]]\n甲','甲\n'+ '乙'.repeat(61)])
  assert.deepEqual(reply({...ctx,text:s}),{});
 ctx.message.requestedReplyBubbles=1;
 assert.deepEqual(reply({...ctx,text}),{});
});
test('all 152 techniques have unique keys and every domain has a gate',()=>{
 const list=require('../src/techniques.json');
 assert.equal(new Set(list.map(x=>x.id)).size,152);
 assert.equal(diagnosis('早').techniques,152);
 for(const item of list)assert.ok(item.signals.length && item.how && /^(game|art|think|light|life|banter|reflect|listen|close)$/.test(item.domain));
});
test('quiet and sensitive replies do not acquire joking accents',()=>{
 for(let i=0;i<120;i++){
   const ctx=context('哈哈哈，别拿加班到天亮开玩笑，我很难受。'+i);
   assert.doesNotMatch(prompt(ctx).system,/冷幽默/);
 }
});
test('explicit story topic can bring up a relevant technique without naming a style',()=>{
 const ctx=context('这场电竞决赛的团队配合太精彩了');
 const hook=()=>prompt(ctx).system.includes('争取了机会');
 let hits=0;
 for(let i=0;i<200;i++){ctx.now+=1000;if(hook())hits++}
 assert(hits>0&&hits<150);
 ctx.settings={techniques:false};
 for(let i=0;i<200;i++){ctx.now+=1000;assert(!hook())}
});
