// SPDX-License-Identifier: AGPL-3.0-only
// Inputs are host-supplied messages. Never copy untrusted chat text into system instructions.
const marker = '【鲸语 · 本轮表达】';
const joke = /哈哈|笑死|冷笑话|开玩笑|绷不住|玩梗|吐槽|整活|🤣|😂/u;
const ongoing = /^(?:继续|然后呢|还有呢|接着说|为什么呢|后来呢)[呀啊呢？?。]*$/u;
const isCommand = /^(?:[/／]|(?:请|麻烦)?(?:你)?(?:给我|帮我|我想听你|我想让你)?(?:清唱|翻唱|点歌|续唱|发语音|唱一首|唱《)|拍了拍)|https?:\/\/|\[\[|<msg\b|逐字|照抄|原样|代码块|照着念|系统提示/iu;
const slots = new Map();

const valid = x => typeof x === 'string' && x.length > 0 && x.length < 512;
const int = (v,max) => Number.isSafeInteger(v) && v>0 ? Math.min(v,max) : 0;

function contextOf(ctx) {
  const m = ctx.message;
  if (!m || m.platform!=='wechat' || !['group','private'].includes(m.chatType) ||
      !valid(m.senderId) || m.senderId==='unknown' || !valid(m.chatId) || recipient(m)==='其他群友' || ctx.search?.lyric || ctx.search?.meme ||
      typeof m.text!=='string' || m.text.length>1200) return null;
  const t = m.text.trim().replace(/^(?:[@＠][^\s]{1,48}\s+)+/u,'').trim();
  if (!t || isCommand.test(t)) return null;
  const group = m.chatType==='group';
  const scope = digest([ctx.key,m.chatType,m.chatId,m.senderId]);
  const owner = !group && Array.isArray(ctx.settings?.closeContacts) &&
    ctx.settings.closeContacts.includes(m.senderId);
  const now = Number.isFinite(ctx.now) ? ctx.now : Date.now();
  const history = Array.isArray(ctx.history) ? ctx.history.slice(-12).filter(
    r=>r && typeof r.text==='string' && !r.error && Number.isFinite(r.at) && r.at<=now && now-r.at<=120000) : [];
  const current = history.findLast(r=>r.role==='user');
  const same = current?.uid===m.senderId && current.text===m.text;
  const seq = same ? (int(current.seq,Number.MAX_SAFE_INTEGER)||current.at) : now;
  const peers = new Set(history.filter(r=>r.role==='user' && now-r.at<=25000).map(r=>r.uid));
  const fast = group && peers.size>=3;
  const here = (ctx.memory||slots).get(scope);
  const prev = here?.seq===seq ? here.prev : here;
  const reply = history.findLast(r=>r.role==='assistant' && (!group || r.targetId===m.senderId));
  const prior = history.findLast(r=>(!same || r!==current) && r.role==='user' && r.uid===m.senderId && !r.targetId && !r.replyToName && !r.mentionedNames?.length);
  const emoji=emojiContext(t,prior && (!group||!history.some(r=>r.at>prior.at && r.role==='user' && r.uid!==m.senderId)) ? prior.text : '');
  const priorTone=prior&&(!group || reply && reply.at>=prior.at && !history.some(h=>h.at>prior.at&&h.role==='user'&&h.uid!==m.senderId)) && typeof prior.text==='string' && !changedSubject.test(t)
    ? assess({input:prior.text,emoji:{mode:'none'}}).tone:null;
  const continuing = Boolean(same && prev && prev.seq<seq && now>=prev.at && now-prev.at<=120000 &&
    reply && reply.at>=prev.at && reply.at<=current.at && prior && prior.at===prev.at &&
    !changedSubject.test(t) && !fast);
  const mutual = continuing && joke.test(prior.text) && joke.test(reply.text) && joke.test(t);
  const single = m.requestedReplyBubbles===1 || /别分|不要分|一条消息|一句话|别刷屏|短一点/u.test(t);
  return {input:t, emoji, priorTone, group, owner, scope, now, seq, continuing, fast, single,
    at:same?current.at:now, previous:continuing?prev:null,
    atmosphere:{pace:fast?'fast':'normal',style:mutual?'mutual-banter':'neutral'},
    emotion:{},delivery:{mode:single?'single':'auto'},
    late:(new Date(now).getUTCHours()+10)%24<7};
}

function assess(x) {
  const t=x.emoji?.only?'':x.emoji?.mode==='inline'?x.input.replace(icon,' ').trim():x.input;
  const irony=/可真(?:棒|行|好)|好一个|真有你的|又.{0,6}(?:失败|扣钱|迟到|加班|鸽了|被拒|挂了|白忙|没过|挨骂)/u.test(t);
  const quoted=/^(?:他说|她说|我朋友说|有人说|假如|假设)|[“「『"]/u.test(t);
  const harm=/去世|离世|丧亲|被骚扰|事故|住院|自残|轻生|不想活|被欺负|抑郁|崩溃/u.test(t);
  const repair=/你.{0,4}(?:理解错|说错|误会)|没听懂|没看懂|说清楚|不是这个意思|我的意思是/u.test(t);
  const pause=/先听我说|我还没说完|先别说|先停|先缓缓|别继续|不用回|等我一下|让我静静/u.test(t);
  const serious=/认真点|别开玩笑|别逗|说正事|不要开玩笑|严肃|好好说/u.test(t);
  const formal=/书面语|正式通知|公事公办|正式一点/u.test(t);
  const conflict=/你必须听我的|又失约|强迫我|不尊重我|越界|你答应过|别再这样/u.test(t);
  const angry=/气死我了|气炸|太过分|好生气|气得发抖|火冒三丈/u.test(t);
  const sadness=irony||/没考上|没(?:考|通|面试|答辩)?过|挂科|失败了|被拒了|被裁了|落选|分手|失落|难受|委屈|难过|想哭|失望|好累|不(?:太|怎么|是很)?开心|白高兴|笑不出来|睡不着|自责|愧疚/u.test(t);
  const stress=/焦虑|紧张|担心|忐忑|害怕|有点怕|很慌|心里没底/u.test(t);
  const mixed=(sadness||stress)&&/哈哈|开心|上岸|录取|高兴|拿到|笑死|过了|舍不得/u.test(t) || (sadness||stress)&&x.emoji?.cue==='玩笑';
  const practical=/怎么做|该怎么|怎么办|怎么学|如何学|怎么练|如何做/u.test(t);
  const think=practical||/为什么|怎么看|你觉得|什么看法|怎么想|逻辑|证据|辩论|不同意|不认同|前提|机会成本|有什么区别/u.test(t);
  const reflect=/人生|意义|怀念|长大以后|后来才|有时候我|回忆|后悔|代价|舍不得|自由意志/u.test(t);
  const art=/晚霞|落日|诗意|夜色|海边的风|电影里的|深夜|文学|告别时|临别/u.test(t);
  const joy=!irony&&!/[？?]|才怪|没能|没中|没那么|并不|说反话/u.test(t) &&
    /终于.{0,16}(?:考过|成功|拿到|通过|上岸|过了)|太开心|太棒了|录取了|中奖啦|拿到票|夺冠|好高兴|我考过了/u.test(t);
  const close=x.owner && /我想你|我好想你|抱抱|一起吃饭|你喜欢我|喜欢你|心动|撒娇|有点吃醋/u.test(t) &&
    !/拒绝|不想|讨厌|别再|不喜欢|别撩/u.test(t);
  const tone=pause?'pause':harm?'care':repair?'fix':formal?'formal':quoted?'plain':
    mixed||stress?'quiet':sadness?'care':conflict||angry?'firm':
    serious?(think?'think':'plain'):close?'close':joy?'up':reflect&&!practical?'reflect':
    think?'think':joke.test(t)?'play':art?'art':/谢谢|多亏|感激/.test(t)?'warm':
    x.continuing&&ongoing.test(t)?x.previous.tone:'plain';
  const guarded=serious||quoted||['pause','quiet','care','firm','fix','formal'].includes(tone);
  const intensity=Math.min(100,30+20*Number(joy||angry||mixed||stress)+
    20*Number(/终于|特别|真的很|太过分|花了.{1,6}个月/u.test(t))+
    20*Number(/[!！]{2,}|啊啊|哈哈哈/u.test(t)));
  return {tone,guarded,serious,quoted,harm,mixed,repair,conflict,angry,sadness,
    stress,practical,intensity,continuing:x.continuing};
}

function plan(ctx) {
  const x=contextOf(ctx);
  if(!x)return null;
  const z=assess(x);
  return decideTurn(ctx,x,z);
}

function savePlan(p,memory=slots){
  const {x,z,accent}=p;
  if(!memory.has(x.scope)||memory.get(x.scope).seq<x.seq){
    for(const [k,v] of memory)if(x.now-v.at>120000)memory.delete(k);
    memory.set(x.scope,{at:x.at,seq:x.seq,prev:x.previous?{...x.previous,prev:null}:null,tone:z.tone,accent,ids:[accent],before:x.previous?.ids||[]});
    if(memory.size>256)memory.delete(memory.keys().next().value);
  }
}

// Reuse the prompt-time decision for the matching draft, even when the host
// clock advances. Cache contains only a digest, categories and limits.
const drafts=new Map();
function draftKey(ctx){
  const m=ctx.message;
  const row=ctx.history?.findLast?.(r=>r?.role==='user');
  return digest([ctx.key,m.chatId,m.chatType,m.senderId,row?.seq,row?.at,m.text,
    m.requestedReplyBubbles,m.maxReplyBubbles,ctx.settings?.split===true]);
}
function prompt(ctx) {
  if(typeof ctx.system!=='string'||ctx.system.includes(marker))return {};
  const p=plan(ctx);
  if(!p)return {};
  const system=ctx.system+'\n\n'+p.guide;
  if(system.length>64000)return {};
  savePlan(p);
  for(const [k,v] of drafts)if(p.x.now-v.at>120000)drafts.delete(k);
  drafts.set(draftKey(ctx),{at:p.x.now,x:{emoji:p.x.emoji},action:p.action,count:p.count,multi:p.multi});
  if(drafts.size>256)drafts.delete(drafts.keys().next().value);
  if(ctx.settings?.debug===true)rememberDecision(p.trace);
  return {system};
}

function reply(ctx){
  const x=contextOf(ctx);
  if(!x)return {};
  const cached=drafts.get(draftKey(ctx));
  const p=cached && x.now>=cached.at && x.now-cached.at<=120000 ? cached : decideTurn(ctx,x,assess(x));
  const text=reviewTurn(cleanEmoji(ctx.text,p.x.emoji),p.action,x,ctx.message);
  const result=splitReply({...ctx,text},p);
  return result.text!==undefined || text===ctx.text ? result : {text};
}
function splitReply(ctx,p){
  const text=ctx.text;
  if(ctx.settings?.split!==true||typeof text!=='string'||!text.includes('\n')||
      text.length>16000||/https?:\/\/|\[\[|\x60|<msg\b|^\s*(?:[-*>#]|[0-9]+[.、)])|\n\s*\n/imu.test(text))return {};
  if(!p?.multi)return {};
  const lines=text.split(/\r?\n/).map(x=>x.trim());
  if(lines.length>p.count||lines.some(s=>!s||Array.from(s).length>60||!/[一-鿿a-z0-9]/iu.test(s)||
    /^[，、。！？：；]/u.test(s)||/[，、：；]$/u.test(s)||/(?:因为|但是|所以|如果|然后|不过)$/u.test(s)))return {};
  const joined=lines.join('\n\n\n');
  return joined.length<=16000?{text:joined}:{};
}
