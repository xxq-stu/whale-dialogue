// SPDX-License-Identifier: AGPL-3.0-only
// Adapted from the local 1.8.1 expression selector.
const changedSubject = /^(?:换个话题|先不说这个|先聊别的|说正事)/u;
// An optional technique can take the second slot, never the persona or the lead.
const accents=techniques;
const affinities={
 game:['play','think','reflect','art','up'],art:['art','reflect'],banter:['play'],light:['play','plain','warm','up'],
 life:['warm','plain','reflect'],close:['close'],listen:['quiet','care','warm'],think:['think','reflect'],reflect:['reflect','think']
};
const subjects={
 game:/游戏|副本|故事|剧情|人物|角色|小说|电影|动画|主角|对局|战队|队友|竞技|设定|世界观|比赛|决赛|这局|这把|番剧/,
 art:/夜里|夜晚|深夜|凌晨|月亮|雨声|晚霞|黄昏|景色|文学|诗歌|诗意|氛围|画面|歌里|电影|小说|故事|结局|镜头|记忆|那时候|那天|分别|想起|小时候/,
 banter:/哈哈|笑死|绷不住|笑疯|开玩笑|玩梗|吐槽|搞笑|整活|冷笑话|乐死|😂|🤣/,
 light:/开心|吃饭|日常|突然|聊天|有意思|讲讲|换个|想聊|有趣|逗|好玩/,
 life:/今天|明天|昨天|下班|出门|吃饭|生活|日子|早上|晚上|周末|刚才/,
 close:/喜欢你|我想你|我想和你|我想跟你|心动|想见你|撒娇|在一起|抱抱|吃醋|陪我/,
 listen:/有点|不知道|想说|最近|担心|听听|我想|心里|想聊/,
 think:/为什么|你觉得|怎么看|怎么做|有哪些|分析|如何|考虑|讨论|看法|怎样|假如|选择|道理|应该|能不能|对比|问题/,
 reflect:/人生|想起|回忆|深夜|有时候|那时候|如果|选择|以后|意义|后来|过去|一直在想|你觉得|成长|还记得/
};
function accentFor(x,z){
 const {input:t,group,owner,seq,previous,atmosphere:a,emotion:e}=x;
 const {tone,continuing,guarded,serious,quoted,harm,mixed,repair,conflict,angry,sadness,stress,practical,intensity}=z;
 if(quoted||serious||harm||repair||conflict||angry||['pause','formal','firm','fix'].includes(tone)
   ||x.route?.mode==='boundary'||x.delivery?.mode==='single'||group&&(a.pace==='fast'||a.focus==='several-speakers')
   ||t.length<4||changedSubject.test(t)&&!/换个话题吧/.test(t)
   ||/别.{0,10}(?:玩|梗|逗|笑|文学|比喻|问|猜|阴阳|调侃|开涮|花哨)|别绕|不要|不想听|禁止|不许|说人话|直接说|严肃|正经点|别再|道歉|受伤|去世|生病|医疗|就医|病情|葬礼|灾难|事故|被霸凌|绝望|自伤|抑郁|难过死|伤心|失去亲人|退订|别烦我/.test(t))return null;
 const gentle=guarded||mixed||sadness||stress||x.route?.cautious||e.mode==='deescalate';
 const joking=subjects.banter.test(t)||a.style==='mutual-banter';
 const buckets=[];
 for(const c of accents){
  const {domain:d,id}=c;
  if(gentle&&d!=='listen'&&!(mixed&&id===334))continue;
  if(!gentle&&d==='listen'&&!['plain','warm'].includes(tone))continue;
  if(d==='close'&&(!owner||group||!subjects.close.test(t)||!['close','plain','warm','reflect'].includes(tone)))continue;
  if(d!=='close'&&tone==='close')continue;
  if(d==='banter'&&(!joking||!['play','plain','up'].includes(tone)))continue;
  if([39,34,100,125,320].includes(id)&&!(a.style==='mutual-banter'||!group&&owner&&joking))continue;
  if([39,100,125,320].includes(id)&&/你就是|骂他|针对|嘲笑|攻击|拿.{1,10}开玩笑/.test(t))continue;
  if(d==='game'&&!subjects.game.test(t))continue;
  if(d==='art'&&!subjects.art.test(t)&&!['art','reflect'].includes(tone))continue;
  if(d==='reflect'&&!subjects.reflect.test(t)&&!['reflect','think'].includes(tone)&&id!==334)continue;
  if(d==='think'&&!subjects.think.test(t)&&tone!=='think')continue;
  if((d==='life'||d==='light')&&!affinities[d].includes(tone))continue;
  if((practical||x.discussion?.debate)&&d!=='think')continue;
  if(tone==='think'&&['art','banter'].includes(d))continue;
  if(id===303&&/[?？]|说答案|直接|反问我/.test(t))continue;
  if(id===298&&!/意象|像极了|这个比喻/.test(t))continue;
  if(id===325&&!continuing)continue;
  if(continuing&&(previous.ids.includes(id)||previous.before.includes(id)))continue;
  const hits=c.signals.filter(k=>t.includes(k));
  if(!hits.length)continue;
  const aligned=affinities[d].includes(tone);
  const anchor=subjects[d].test(t);
  const knowledge=d==='game'||d==='art'||d==='think'||d==='reflect';
  const related=continuing&&previous.tone===tone;
  let points=1+(aligned?2:0)+(anchor?1:0)+(hits.length>1?3:0)+(related?1:0);
  if(knowledge&&hits.some(k=>k.length>=4))points++;
  if(d==='banter'&&a.style==='mutual-banter')points+=2;
  if(d==='art'&&x.late&&/夜|月|雨|灯/.test(t))points++;
  if(d==='close'&&tone==='close'||d==='listen'&&gentle||id===334&&mixed)points+=2;
  if(intensity>=72&&['banter','game','light'].includes(d))points++;
  if(group)points--;
  buckets.push({c,points});
 }
 if(!buckets.length)return null;
 let seed=2166136261;
 for(const ch of JSON.stringify([seq,t]))seed=Math.imul(seed^ch.codePointAt(0),16777619)>>>0;
 const rank=id=>Math.imul(seed^id,2654435761)>>>0;
 buckets.sort((l,h)=>h.points-l.points||rank(l.c.id)-rank(h.c.id));
 const {c,points}=buckets[0];
 let chance=points>=7?52:points>=5?29:points>=4?16:points>=2?8:4;
 if(continuing&&previous.accent)chance=Math.floor(chance/4);
 if(group)chance=Math.ceil(chance*.65);
 if(gentle)chance=Math.min(chance,18);
 return seed%100<chance?c:null;
}
