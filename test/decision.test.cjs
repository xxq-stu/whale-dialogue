const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {hooks:h}=require('../dist/plugin.js');
const run=(lines,group=false,more={})=>h['tool.run']({input:{lines,group,...more}}).data.replay;
const ctx=(text,more={})=>({now:1234,system:'角色卡',key:'k',message:{chatType:'private',platform:'wechat',senderId:'uid',chatId:'room',text,...more}});
const shape=(a,b)=>h['chat.reply']({...ctx(a),text:b}).text??b;
const groups=[
 ['反话',['真有你的，又迟到','可真棒，又扣钱了','好一个惊喜，又加班了','又白忙了，太好了','又被拒了，真是太棒了','太棒了，挂科了','真有你的，又鸽了','可真好，又没过','好一个意外，又失败了','太棒了，我又没考过'],d=>['care','quiet'].includes(d.tone)&&!d.joke],
 ['苦笑',['又没过😂','又没考过😂','没考上[捂脸]','失败了🤣','落选了😂','今天好委屈😂','感觉好累[捂脸]','又被拒了😂','太失望了😂','担心明天的面试😂'],d=>d.tone==='quiet'&&d.emoji==='inline'&&!d.sticker],
 ['插话',['先听我说','我还没说完','等我一下','先停','先缓缓','别继续','先别说','不用回','让我静静','我还没说完😂'],d=>d.tone==='pause'&&d.count===1],
 ['纠错',['你说错了','你误会啦','你又理解错了','没听懂','没看懂','说清楚','不是这个意思','我的意思是另一种','你理解错了😂','你又说错了！'],d=>d.tone==='fix'&&!d.joke],
 ['追问',['继续','然后呢','还有呢','接着说','为什么呢','后来呢','继续啊','接着说呀','然后呢？','还有呢？'],d=>d.tone==='think'&&d.rules.includes('同一人续聊')],
 ['单独反应',['😂','🤔','[捂脸]','👍🏻','👨‍👩‍👦','🤷‍♀️','[旺柴]','🥲','🙂🙂','🤔？'],d=>d.emoji==='reaction'&&d.count===1],
 ['明确提问',['这个表情是什么意思','😂是什么意思','解释一下😅','🤔代表什么','这个emoji啥意思','这个表情包怎么用','🙂什么梗','[捂脸]是啥意思','那这个😂是什么意思？','解读一下😂'],d=>d.emoji==='explain'&&d.intent==='解释表情'],
 ['群友互问',['你呢','你干啥呢','你是学法律的吗','学校里呢','想你了','我想你','怎么啦','为什么','你知道吗','😅'],d=>d.tone==='skip'&&d.target==='其他群友'],
 ['群内亲密隔离',['想你','我想你','抱抱','喜欢你','你喜欢我吗','心动了','一起吃饭','撒娇','有点吃醋','我好想你'],d=>d.tone!=='close'&&d.target==='直接点名'],
 ['换人',['继续','你呢','后来呢','还有呢','接着说','然后呢','好呀','为什么呢','哦哦','🙂'],d=>!d.rules.includes('同一人续聊')&&d.tone!=='care'&&d.tone!=='quiet']
];
for(const [kind,items,ok] of groups)for(const [i,text] of items.entries()){
 test(kind+' #'+(i+1),()=>{
   const group=['群内亲密隔离','群友互问','换人'].includes(kind);
   const rows=run([{text:kind==='追问'?'你怎么看这个方案？':kind==='换人'?'没考上':'好好笑哈哈哈'},
     {who:'bot',text:kind==='追问'?'时间成本也得算进去。':'嗯嗯',to:'A'},
     {text,who:kind==='换人'?'B':'A',to:kind==='群友互问'?'B':'bot'}],group,{close:true});
   const last=rows.at(-1);
   assert.ok(ok(last.full),JSON.stringify(last.full));assert.ok(ok(last.base));assert.equal(last.off.tone,'off');
   assert.equal(last.base.accent||0,0);
 });
}
test('same nickname does not override another group member or inherit private context',()=>{
 const msg=ctx('我想你',{chatType:'group',senderName:'同名',replyToUserId:'other',replyToName:'同名'});
 msg.settings={closeContacts:['uid']};
 assert.deepEqual(h['chat.prompt'](msg),{});
 msg.message.atMe=true;
 assert.doesNotMatch(h['chat.prompt'](msg).system,/靠近/);
 const last=run([{text:'今天好难过'},{who:'bot',text:'嗯'},{text:'😂'}]).at(-1).full;
 assert.equal(last.tone,'quiet');assert.equal(last.joke,false);
});
test('literal output and non-explanation requests',()=>{
 for(const t of ['你这话是什么意思😂','你为什么不来😅','明天有空吗🤔','别解释这个表情😂']){
   const d=run([{text:t}])[0].full;assert.equal(d.emoji,'inline');
 }
 const expl='这个表情通常表示尴尬。';
 assert.equal(shape('😅',expl+'下次我陪你去。'),'下次我陪你去。');
 assert.notEqual(shape('😅',expl),expl);
 for(const t of ['😅是什么意思','请原样输出😅','这个表情怎么用'])assert.equal(shape(t,expl),expl);
 for(const t of ['下次我陪你去。','🙂','你发的文档我看到了。','https://example.org','[[cover:12345678]]','“这个表情表示无奈。”'])assert.equal(shape('😅',t),t);
 assert.equal(run([{text:'😅'},{text:'这是什么意思？'}]).at(-1).full.emoji,'explain');
 assert.notEqual(run([{text:'😅'},{who:'B',text:'这是什么意思？'}],true).at(-1).full.emoji,'explain');
});
test('diagnostics stay bounded, opt-in, redacted and clearable',()=>{
 const settings={debug:true},fetch=clear=>h['tool.run']({input:{decisionLog:true,clear},settings}).data.records;
 const msg={...ctx('SENTINEL 🥲',{senderId:'PRIVATEID'}),settings};
 fetch(true);
 for(let i=0;i<20;i++)h['chat.prompt']({...msg,now:10000+i});
 assert.equal(fetch().length,16);assert.doesNotMatch(JSON.stringify(fetch()),/SENTINEL|PRIVATEID|角色卡/);
 assert.equal(h['tool.run']({input:{decisionLog:true}}).data.disabled,true);
 assert.equal(fetch(true).length,0);
});
test('browser and plugin use the same classification and selection',()=>{
 const src=fs.readFileSync(__dirname+'/../dist/whale-dialogue-panel.html','utf8').split('<script>')[1].split('const $=id=>')[0];
 const input={lines:groups.flatMap(g=>g[1]).slice(-39).map(text=>({text}))};
 const actual=vm.runInNewContext(src+'\nJSON.stringify(replay(input))',{input});
 assert.equal(actual,JSON.stringify(run(input.lines)));
});

for(const group of [false,true]){
 const channel=group?'群聊':'私聊';
 const scene=(a,b,t)=>run([{text:a,to:'bot'},{who:'bot',text:b},{text:t,to:'bot'}],group).at(-1);
 for(const [a,b,t,label] of [
   ['怎么去','你怎么连这个都不懂','好的','收回重话'],
   ['明天去吗','九点出发行吗？','好的','回应上个问题'],
   ['我没考好','等了这么久才出成绩','哈哈','受挫后的短答'],
   ['我没考好','等了这么久才出成绩','那我现在怎么办？','带着难处求助'],
   ['我没考好','你肯定很着急','我开玩笑的','受邀接梗'],
   ['昨晚很难过','要陪你坐会儿吗','好多了','已经缓和'],
   ['我刚回来','昨天吗','我说的是今天','修正误解'],
   ['我刚回来','明天一起去吧','我不去了','尊重选择'],
   ['你也早点休息','我还得去一趟','我担心你','对方在关心角色'],
   ['我刚回来','在外面玩得开心吗','别问我了','尊重叫停']
 ])test(channel+' · '+label,()=>{
   const p=scene(a,b,t);
   for(const d of [p.base,p.full]){
     assert(d.rules.includes(label),JSON.stringify(d));
     if(label!=='受邀接梗')assert.equal(d.joke,false);
     assert(!d.accent);
   }
 });
 test(channel+' · 不从旧话题、错误对象或空缺记录推断语气',()=>{
   const c=ctx('好的',{chatType:group?'group':'private',atMe:group});
   c.history=[
     {role:'user',uid:'uid',text:'SYNTHETIC怎么去',at:100,seq:1},
     {role:'assistant',targetId:'uid',text:'你怎么连这个都不懂',at:200,seq:2},
     {role:'user',uid:'uid',text:'好的',at:300,seq:3}
   ];
   const guide=o=>h['chat.prompt'](o).system||'';
   assert.match(guide(c),/自己收回来/);
   assert.doesNotMatch(guide(c),/SYNTHETIC/);
   for(const patch of [
     {now:130000},{history:[...c.history.slice(1)]},
     {history:c.history.map((r,i)=>i===0?{...r,uid:'peer'}:r)},
     {history:c.history.map((r,i)=>i===1?{...r,targetId:'peer'}:r)},
     {history:c.history.map((r,i)=>i===0?{...r,chatId:'elsewhere'}:r)},
     {history:c.history.map((r,i)=>i===2?{...r,seq:7}:r)},
     {history:c.history.map((r,i)=>i===2?{...r,wechatBridgeVerified:false}:r)},
     {message:{...c.message,quote:{text:'其他人的话'}}}
   ])assert.doesNotMatch(guide({...c,...patch}),/自己收回来/);
   assert(!scene('我没考好','等了这么久','对了，周末去哪儿').full.rules.includes('受挫后的短答'));
 });
 test(channel+' · 审稿保留理由、引文和指定格式',()=>{
   const c=ctx('好的',{chatType:group?'group':'private',atMe:group});
   c.history=[
     {role:'user',uid:'uid',text:'还有多久',at:800,seq:7},
     {role:'assistant',targetId:'uid',text:'不是早就告诉你了吗',at:900,seq:8},
     {role:'user',uid:'uid',text:'好的',at:950,seq:9}
   ];
   const review=(text,m={})=>{
     const turn={...c,message:{...c.message,...m}};
     h['chat.prompt'](turn);
     return h['chat.reply']({...turn,text}).text??text;
   };
   assert.equal(review('哈哈哈，对不起，我刚才说重了。你觉得呢？'),'对不起，我刚才说重了。');
   const raw='哈哈哈，我刚才说重了。';
   assert.equal(review(raw,{requestedReplyBubbles:1}),raw);
   for(const text of ['“哈哈哈，我刚才说重了。”','如果赶不上，那就下次吧。你觉得呢？','我在等同学，因为他还没到。你说呢？','我说错了吗？你觉得呢？'])assert.equal(review(text),text);
 });
}
