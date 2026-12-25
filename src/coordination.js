// SPDX-License-Identifier: AGPL-3.0-only
// Local conditional frequencies only. The next two messages are never runtime inputs.
const reactionStats=(()=>{
 const data=contextProfile;
 const rx=Object.fromEntries(data.order.map(k=>[k,new RegExp(data.patterns[k],'u')]));
 const clean=t=>typeof t==='string'?t.replace(/\s+/gu,''):'';
 return function reactionStats(a='',b='',c=''){
  a=clean(a);b=clean(b);c=clean(c);
  const kind=data.order.find(k=>rx[k].test(c))||([...c].length<=6?'short':'plain');
  const context=rx.hurt.test(a)||rx.hurt.test(b)?'hurt':
   rx.warm.test(a)||rx.warm.test(b)?'warm':
   rx.play.test(b)?'play':rx.ask.test(b)?'asked':[...b].length>=22?'long':'plain';
  const p=data.cells;
  return {kind,context,...(p[kind+'|'+context]||p[kind]||p.all)};
 };
})();

// Only fixed advice and category names leave this function.
const coordinateTurn=(()=>{
 const len=t=>Array.from(t.trim()).length;
 const question=/[?？]|[吗呢么][嘛呀啊。！~～]*$|怎么|咋办|几个|几点|哪(?:里|儿|个|天)|多久|多少|要不要|为啥|为什么|什么|能不能|有没有|是不是/u;
 const concrete=/怎么(?:去|回|办|弄|走|做|操作|处理|买|过来|找|选|解)|咋办|能不能|可不可以|能否|为啥|为什么|什么时候|还要多久|几点|几天|几号|多少|在哪|哪里|哪儿|哪天|怎么办|具体|有没有办法|能赶上|来得及|要不要先|要怎么|多少钱|多大|哪一班|什么意思|有办法|要去哪|买了吗|回去没/u;
 const askedBack=/忘了我|还有我吗|没我什么事|不在乎我|真想我|爱不爱我|你想我|你会想我|会不会想我|舍得我|舍不得我|谁还记得我|你还记得我|你呢|想不想我|会不会舍不得|有没有想我|你还要我|想见我/u;
 const exactStop=/^(?:啊|哎|好了|好啦|行了|算了|算啦|这事|这个|你)?[，, ]*(?:别|不要|不用|不许|不必)(?:再)?(?:追问|问下去|问了|问我|提了|提这事|说了|说这个了|开(?:我|这个|这种)?玩笑|逗(?:我)?|拿我开玩笑|笑(?:话)?我|劝(?:我)?|闹|猜了|起哄|继续了|追着问)(?:啦|了|吧|呀|啊|好不好|行吗|好吗|可以吗)?[!！?？。… ~～]*$/u;
 const stop=/别再(?:笑|闹|逗|追问|猜|开)|别拿.{0,10}开玩笑|不许(?:再)?笑|这不好笑|不好笑|别闹|认真点|别这样叫我|别这么叫|不喜欢你(?:这样|拿)|别逗|别笑我|不想聊(?:了|这个)|玩笑开过|别转移话题/u;
 const retract=/那我走|我走就是|当我没说|不需要我|是不是多余|又没我|打扰你了|不打扰了|不碍你|就不烦|我算什么|没空理我|你忙你的|不想理我|不理我|不给面子|存在感|不带我|嫌我烦|忘了我|懒得理我|你也不叫我|你都不|你不爱我|不欢迎|不重要|你忙吧|还得我主动|不主动找我/u;
 const ache=/委屈|得不到|没考过|没过|不甘心|失败|失落|被拒|落选|难受|伤心|心酸|难过|想哭|愧疚|怪我|太累|好累|心累|很累|很烦|熬不住|好困|难熬|失眠|白忙|不容易|不开心|失望|压力|考砸|没考好|考不上|没考上|好烦|没人理|白跑|没人懂|不在乎我|自责|心塞|心情(?:很差|不好|极差)|白费|没等到|没赶上|好害怕|好绝望|不想待下去|哭了|难受死了|心疼死|生气了/u;
 const eased=/已经(?:没事|好了|解决)|没事了|好多了|不(?:伤心|难受|难过|生气|担心|委屈|在意|烦)了|我(?:真|真的)?没(?:有)?(?:难过|生气|事|哭|怪你)|好些了|不怪你|过去了|放下了|没生气|其实没什么|心情好了|解决啦/u;
 const change=/不说这|换个话题|说正事|题外话|对了[，, ]|话说回来|说点别的|先不说|不聊这个|翻篇/u;
 const laugh=/哈哈|笑死|233|hhh|开个?玩笑|开涮|嘿嘿|嘻嘻|逗(?:你|我)|笑哭|你才|被发现|被你发现|略略|哼哼|想得美|骗你的|打趣|开个玩笑/iu;
 const humorRequest=/求逗|你逗逗我|讲个笑话|来个笑话|讲个段子|逗我笑|想听.{0,3}玩笑|哄我开心|开个玩笑吧|我开玩笑的|我就是开玩笑|接着玩|逗你的/u;
 const weak=/^(?:[嗯哦啊唉诶哎喔噢哈呵嗷哟嘿嘻嘤嘤…~～ 。!！]+|好(?:的|吧|啦|了|嘞|哒)?|知道了|算了|行吧|行|哦哦|随便|无所谓|没什么|好好好|对了?|也是|没事|是啊|是的|是呀|收到|这样啊|就这样|不清楚|不知道|懂了|谢谢|没关系|是吗|不用了|就这|我知道|明白了)[。!！~～… ，,]*$/u;
 const harsh=/跟你说(?:过)?了几遍|不(?:是|都)(?:早就|早|已经|刚才)?(?:跟你|和你|对你)?(?:说|告诉你?|解释|讲|提)(?:过|了)|我都说过|你自己不会|你就不能|还要我说|你怎么(?:总|又|连)|你又没|跟你说不清|还用问|你有完没完|谁叫你|你是不是傻|懒得理你|看不懂吗|听不懂吗|自己想去|我哪知道|懂不懂|谁让你|早干嘛|你还好意思|还问|我不管你|少来这套|你活该/u;
 const apologize=/对不起|抱歉|我刚才(?:太|说重)|怪我|是我(?:不好|说错|误会|没听清)|说重了|是我不对|打住了|我收回/u;
 const initiative=/下次|改天|有机会|有时间|等你|一起|约|见面|请你|陪我|陪你|来找我|等我|回来了|回去|放假|专程|特意|帮你|带你|给我留|给你留|来玩|一块儿|再来|来不来/u;
 const deny=/不想|没空|没办法|不去了|去不了|不必|算了|不需要|不用了|拒绝|不要了|不好意思|不了吧|我还是|就不|不想去|不愿意|别等我/u;
 const hint={
  stop:'照他的意思收住。若刚才玩笑过头，自己把话收回来，不追问，不要他体谅你。',
  repair:'先看清他改的是谁、哪件事。改口就改那一点，接着回他本来要说的。别再拿原先的误解逗他。',
  temper:'想想刚才你是不是把他的问话顶回去了。确实语气重就自己收回来，把漏答的事说清。别逼他给你台阶。',
  ease:'按他现在的说法来。要是他想翻篇就让他翻篇，别再问他到底怎么了。',
  comfort:'他刚才在意的那件事还悬着。一个笑或短答说不准他的心情。接住他已经说过的难处，给他留点余地，别接梗、揭穿或追问。',
  listen:'听他卡在哪儿，把心疼放在那个具体的细节上。说一句他听了能松口气的话，让他愿意就接着说。',
  two:'两种心情都可以是真的。听听这次他更放不下哪一点，别把难处说成好事。',
  help:'他有难处，也有件事真的要问。先回那个能帮上忙的答案，步骤与前提别丢。别光劝他。',
  toward:'对方在替你操心。那一点体贴你怎么会没注意到？直接让他知道，问你感受就说自己的。',
  closeness:'留意他前面有没有觉得自己被落下了。你还想和他做什么？把真心放进那件小事里，别光回最后几个字，也别说破他的心思。',
  giveRoom:'听清他现在的意愿，别再劝。舍不得可以承认，决定留给他。',
  answer:'把他等的答案放前面，用最管用的那个细节说清。别猜缺的事实、原因、日期或数字。',
  answered:'刚问他的那件事有了下文。这下你是放心了、有点失望，还是有了主意？只让他听出真的那一点，不把原问题再抛给他。',
  stand:'你自己会怎么选？留一个让你偏心的细节当理由。理解朋友的选择也不用和他选一样。',
  riff:'两个人都在逗。接回刚才那个人或物，顺势给自己讨点小便宜也行。点到就停，别另造梗。',
  softJoke:'听听他到底在笑哪件事。有分寸地顺一下，怕让朋友难堪就拿自己开涮，别解释笑点。',
 };
 // Work on consecutive turns in this host context only. Never assume that a
 // group reply or an intervening message was meant for the current speaker.
 function lastPair(ctx,x){
   const m=ctx.message;
   if(!Array.isArray(ctx.history)||x.fast||m.quote||m.directedElsewhere||
      (x.group&&!m.atMe&&!m.replyToBot))return;
   const [a,b,c]=ctx.history.slice(-3);
   if(!a||!b||!c||a.role!=='user'||b.role!=='assistant'||c.role!=='user'||
      a.uid!==m.senderId||c.uid!==m.senderId||c.text!==m.text||
      (b.targetId?b.targetId!==m.senderId:x.group))return;
   if([a,b,c].some(r=>r.error||r.wechatBridgeVerified===false||r.quote||
      r.directedElsewhere||r.replyToName||r.mentionedNames?.length||
      (r.role==='user'&&r.targetId&&!r.replyToBot)||
      (r.chatId&&r.chatId!==ctx.key&&r.chatId!==m.chatId)||
      typeof r.text!=='string'||!r.text.trim()||r.text.length>1200||
      !Number.isFinite(r.at)||r.at>x.now||x.now-r.at>120000))return;
   if(a.at>b.at||b.at>c.at||isCommand.test(a.text)||change.test(b.text))return;
   if([a,b,c].every(r=>Number.isSafeInteger(r.seq))&&
      (b.seq!==a.seq+1||c.seq!==b.seq+1))return;
   return [a.text,b.text];
 }
 const labels={
   stop:['pause','尊重叫停'],repair:['fix','修正误解'],temper:['fix','收回重话'],
   ease:['plain','已经缓和'],comfort:['quiet','受挫后的短答'],listen:['care','听出难处'],
   two:['quiet','情绪交错'],help:['think','带着难处求助'],toward:['warm','对方在关心角色'],
   closeness:['warm','顾及同伴'],giveRoom:['plain','尊重选择'],answer:['think','回答具体问题'],
   answered:['plain','回应上个问题'],stand:['think','保留自己选择'],riff:['play','延续共同玩笑'],
   softJoke:['play','受邀接梗']
 };
 return (ctx,x,z)=>{
   const t=x.input;
   if(z.harm||z.quoted||z.conflict||['pause','formal','close'].includes(z.tone)||
      x.emoji.only||x.emoji.mode==='explain'||ctx.message.quote||
      change.test(t)||/歌词|点歌|清唱|翻唱|文件|代码|语音|复述|逐字|详细|展开|翻译|原样|别改/u.test(t))return;
   function choose(action,short=false){
     const [tone,label]=labels[action];
     const limit=action==='answer'||action==='help'?'先答清楚，保留理由和条件。':
       x.group&&['answered','stand','riff','softJoke'].includes(action)?
       '通常一句就够，先试着用'+(short?10:14)+'字说到点上。':'';
     return {action,tone,label,guide:hint[action]+limit,guarded:tone!=='play'};
   }
   if(exactStop.test(t))return choose('stop');
   if(z.serious)return;
   const pair=lastPair(ctx,x);
   if(!pair)return;
   const [a,b]=pair, r=reactionStats(a,b,t);
   const light=weak.test(t)||r.kind==='ack'||(laugh.test(t)&&len(t)<13);
   const resolved=s=>eased.test(s)&&!/(?:但|其实|还是|可我|不过).*(?:难受|想哭|舍不得|委屈|生气|害怕)/u.test(s);
   const hurtBefore=!resolved(a)&&(ache.test(a)||['care','quiet'].includes(x.priorTone));
   const ask=question.test(t);
   if(z.repair||/你听错|理解错|不是这个意思|我说的是|你误会|搞反了|我问的是|纠正一下|说反了/u.test(t))return choose('repair');
   if(stop.test(t)&&!ask&&/^(?:你|请|先|这|玩笑|别|不要|不许|不想|不喜欢)/u.test(t))return choose('stop');
   if(light&&!ask&&harsh.test(b)&&!apologize.test(b))return choose('temper');
   if(resolved(t)&&!ask)return choose('ease');
   if(concrete.test(t)&&ask&&!askedBack.test(t))
     return choose(z.sadness||z.stress||hurtBefore?'help':'answer');
   if(/担心你|怕你|心疼你|替你担心|为你着想|别太累|你要好好|我陪你|我在呢/u.test(t)&&
      !/不担心|别怕你|不想陪|不陪|我不在/u.test(t))return choose('toward');
   if(z.mixed)return choose('two');
   if(z.sadness||z.stress||ache.test(t))return choose('listen');
   if(z.angry||z.guarded)return;
   if(humorRequest.test(t))return choose('softJoke');
   if(hurtBefore&&!ask&&(light||r.kind==='unsure'))return choose('comfort');
   if(!ask&&deny.test(t)&&initiative.test(b))return choose('giveRoom');
   if(!x.group&&retract.test(t))return choose('closeness');
   if(question.test(b)&&!ask&&light&&r.callback>.10)return choose('answered',r.brief>.58);
   if(laugh.test(t)&&laugh.test(b)&&r.play>=.15&&!hurtBefore)return choose('riff',r.brief>.58);
   if(x.group&&/你更喜欢|你自己呢|你怎么看|你会选|你觉得呢/u.test(t))return choose('stand');
 };
})();

// Only edit optional, independent fragments. A condition, attribution or
// requested format takes precedence even when a shorter line would fit.
function reviewTurn(text,action,x,m){
  if(!action||typeof text!=='string'||text.length>260||x.single||m.requestedReplyBubbles||
     /[\n@"“”‘’「」『』()（）#<>\[\]{}\x60]|https?:\/\/|复述|重说|问我|引用|模仿|原话|逐字|照着说/u.test(x.input+text))return text;
  let out=text;
  if(['stop','temper','repair','comfort','listen'].includes(action)){
    out=out.replace(/^(?:哈哈+|嘿嘿+|嘻嘻+|笑死我了)[ ，,。！!~～…]+(?=.{4})(?=对不起|抱歉|我刚才|是我|我收回|我说错)/u,'');
  }
  if(['temper','comfort','stop'].includes(action)&&
     !/[?？]|如果|但是|不过|要是|只要|因为|所以|你呢|问问|反问|互相|猜猜/u.test(x.input+out.slice(0,-1))){
    out=out.replace(/^(.{6,}?[。！!])(?:你觉得呢|你说呢|你觉得我说得对吗|还要我继续吗|你还有什么想说的吗)[?？]$/u,'$1');
  }
  return out;
}
