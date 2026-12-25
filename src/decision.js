// SPDX-License-Identifier: AGPL-3.0-only
const moodMap={up:'高兴',play:'轻松',quiet:'复杂',care:'难过',close:'亲近',warm:'亲近',reflect:'感慨'};
const selfMap={pause:'克制',up:'欣喜',care:'心疼',quiet:'担心',firm:'克制',fix:'歉意',think:'好奇',warm:'温柔',close:'温柔',play:'轻松',reflect:'好奇'};
const aimMap={pause:'让出话头',up:'庆祝',care:'倾听',quiet:'倾听',firm:'守住边界',fix:'修复',formal:'办事',think:'表达看法',reflect:'一起想想',play:'接梗',close:'回应亲近'};
const toneByAim={修复:'fix',澄清:'fix',倾听:'quiet',庆祝:'up',守住边界:'firm',表达看法:'think'};
const allowedFeelings=new Set([...Object.values(moodMap),'平静','生气','委屈','焦虑','紧张','害羞','失望','不确定']);
const allowedSelf=new Set([...Object.values(selfMap),'平静','不平','坚持']);
const reasons={pause:'明确暂停',fix:'纠错优先',care:'需要关心',quiet:'放轻语气',firm:'情绪或边界',play:'轻松互动',plain:'普通对话',close:'私聊关系许可',formal:'正式表达',up:'分享喜悦',think:'讨论与判断',reflect:'回顾与感慨',art:'感官与场景',warm:'表达善意'};
function recipient(m){
  if(!m||m.platform!=='wechat'||!['group','private'].includes(m.chatType))return '范围外';
  if(m.replyToBot)return '引用角色';
  if(m.atMe)return '直接点名';
  if(m.directedElsewhere||m.replyToUserId||m.replyToName||m.mentionedNames?.length)return '其他群友';
  return m.chatType==='private'?'私聊':'群内未点名';
}
function decideTurn(ctx,x,z){
  const m=ctx.message,e=x.emoji,t=x.input;
  const f=ctx.feeling;
  const observed=f && Number.isFinite(f.confidence) && f.confidence>=65 &&
    allowedFeelings.has(f.counterpart) && allowedSelf.has(f.own);
  const cues=[];
  const explicit=int(m.requestedReplyBubbles,50);
  const short=/^(?:在吗|喂|在不在|你好|早安|晚安|嗯+|哦+|好的|谢谢)[呀啊啦。？！!?]*$/u.test(t);
  const hold=['pause','fix','formal'].includes(z.tone)||z.harm||z.quoted||z.serious||z.conflict;
  if(!hold && e.mode==='explain') z.tone='plain';
  else if(!hold && e.only){
    const prev=x.priorTone;
    z.tone=['care','quiet','firm','fix'].includes(prev)?'quiet':
      e.cue==='玩笑'?'play':e.cue==='庆祝'?'up':e.cue==='低落或感动'?'quiet':'plain';
    z.intensity=Math.min(z.intensity,40);
    if(['care','quiet','firm','fix'].includes(prev)){cues.push('沿用同一发言人的语境');e.cue='不确定';}
  } else if(!hold && observed && !short && z.tone==='plain' && e.mode==='none' && Object.hasOwn(toneByAim,f.intent)){
    z.tone=toneByAim[f.intent];cues.push('已验证的情绪观察');
  }
  if(observed && !hold && !e.only && e.mode!=='explain' && !short)
    z.intensity=Math.max(z.intensity,Math.min(100,int(f.strength,100)));
  const turn=coordinateTurn(ctx,x,z);
  if(turn){
    z.tone=turn.tone;
    z.guarded=turn.guarded;
    cues.push(turn.label);
  }
  if(e.mode!=='none')cues.push(({reaction:'表情回应',inline:'表情随文',explain:'明确询问含义'})[e.mode]);
  if(z.mixed)cues.push('情绪混合');
  if(z.quoted)cues.push('区分引述');
  if(x.continuing)cues.push('同一人续聊');
  if(x.fast)cues.push('多人交谈');
  if(x.single||explicit)cues.push('指定输出');
  const tone=z.tone;
  z.guarded=z.guarded||['quiet','fix','care','firm','formal','pause'].includes(tone)||e.mode==='explain';
  const jokeOK=!z.guarded && !x.fast && ['play','up'].includes(tone);
  const reaction=e.only && !hold;
  const target=recipient(m);
  const intent=turn?.action==='help'?'回答求助':turn?.action==='answer'?'回答问题':tone==='pause'?'让出话头':e.mode==='explain'?'解释表情':reaction?'顺着话题接':aimMap[tone]||'接着聊';
  const counterpart=turn?.action==='ease'?'不确定':z.quoted||e.mode==='explain'?'不确定':z.stress?'焦虑':z.mixed?'复杂':z.sadness?'难过':
    z.angry?'生气':reaction?'不确定':observed?f.counterpart:moodMap[tone]||'不确定';
  const own=!turn&&observed&&!hold&&!e.only&&e.mode!=='explain'?f.own:selfMap[tone]||'平静';
  const cap=x.single||tone==='pause'?1:explicit||(short||reaction?1:x.fast?2:z.guarded?2:
    tone==='think'?6:z.intensity>=85?12:z.intensity>=70?8:tone==='plain'?2:4);
  const count=Math.min(cap,int(m.maxReplyBubbles,50)||12);
  const multi=ctx.settings?.split===true && count>1;
  const accent=turn||short||e.only||e.mode==='explain'||ctx.settings?.techniques===false?null:accentFor(x,z);
  const trace={target,channel:x.group?'群聊':'私聊',counterpart,own,intent,tone,intensity:z.intensity,
    joke:jokeOK,sticker:jokeOK&&!e.only&&!x.single&&!/不要?(?:发|用)|别(?:配|发|用)|不想看/u.test(t),emoji:e.mode,cue:e.cue,count,multi,
    accent:accent?.id||0,rules:[reasons[tone],...cues].filter(Boolean)};
  const guide=[
    marker+'沿用当前角色的身份、语气、关系与立场，不编共同经历。',
    x.group?'只回应当前发言人，不带私聊信息和称呼。':'',
    turn?turn.guide:short?'自然应声即可。':z.practical&&tone==='think'?'先说一个能试的做法，讲清如何判断效果。':focus[tone],
    !turn&&z.mixed?'留意笑声后面那件不容易的事。':'',
    z.quoted?'分清引用的人与眼前的发言人。':'',
    z.guarded?'不插科打诨，不用表情包。':!trace.sticker?'不用配图。':'',
    emojiHint(e),accent?.how||'',
    '避免复述来话、套话和连续追问，先答完当前问题。',
    multi?'有多个完整意思时按自然停顿换行，每行一条，最多'+count+'条。条件与结果放一起，不凑数。':''
  ].filter(Boolean).join('');
  return {x,z,accent:trace.accent,count,multi,guide,trace,action:turn?.action};
}
function skipTrace(m){
  const target=recipient(m);
  return {target,tone:'skip',channel:m?.chatType==='group'?'群聊':'私聊',count:0,intensity:0,
    rules:[target==='其他群友'?'另有收件人':'指令、特殊输出或范围外']};
}
const recent=[];
function rememberDecision(trace){
  const now=Date.now();
  while(recent.length && now-recent.at(-1).at>=900000)recent.pop();
  recent.unshift({...trace,at:now});
  if(recent.length>16)recent.pop();
}
function inspectDecisions(clear=false){
  if(clear)recent.length=0;
  while(recent.length && Date.now()-recent.at(-1).at>=900000)recent.pop();
  return {version:VERSION,records:recent.filter(r=>Date.now()-r.at<900000)};
}
