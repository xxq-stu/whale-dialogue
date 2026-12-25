// SPDX-License-Identifier: AGPL-3.0-only
// A reaction changes delivery. It does not establish a fact about the speaker.
const icon = /(?:\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*(?:\u200d\p{Extended_Pictographic}(?:\ufe0f|\p{Emoji_Modifier})*)*|\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3|\[(?:微笑|撇嘴|色|发呆|得意|流泪|害羞|闭嘴|睡|大哭|尴尬|发怒|调皮|呲牙|惊讶|囧|抓狂|偷笑|愉快|白眼|傲慢|困|惊恐|憨笑|悠闲|咒骂|疑问|嘘|晕|敲打|再见|擦汗|抠鼻|鼓掌|坏笑|捂脸|破涕为笑|让我看看|苦涩|叹气|裂开|旺柴|吃瓜|加油|嘿哈|笑哭|强|赞|爱心|拥抱|抱拳|好的|OK|666|翻白眼|笑脸|脸红|可怜|委屈|捂脸哭|合十|动画表情|表情包|表情|贴图|狗头|斜眼笑|机智|皱眉|奸笑|社会社会|烟花|庆祝)\])/giu;
const sticker = /^[（(](?:对方|用户)?发(?:来|了)(?:一[张个])?(?:表情包|动图|表情)(?:[，,:：][\s\S]*)?[）)]$/u;
function emojiContext(t, prior=''){
  const picture=sticker.test(t);
  const tokens=t.match(icon)||[];
  const rest=picture?'':t.replace(icon,' ').trim();
  const only=picture||tokens.length>0 && !rest.replace(/[\p{P}\s~～]/gu,'');
  const asks=/啥意|什么意|啥含义|含义|怎么(?:理|解|用|读)|什么意思|代表什么|表示什么|啥意思|什么梗|什么表情|什么心情|解释|解读|分析|看得懂|啥梗|有啥用|叫什|怎么称呼|是什么|啥表情/iu;
  const named=/表情|emoji|颜文字|这个符号|这张图/iu.test(rest);
  const literal=/表情(?:包)?(?:怎么发|怎么保存|都|很多)|什么是表情管理|你的表情|面部表情|这个表情我知道|表情管理/iu.test(rest);
  const point=rest.replace(/^(?:请|帮我|你知道|问下|那|所以|一下|这个|这是|这|刚才的|刚才那个|上一个|那个|到底|是|它|啥啊|\s|[，,：:])+/u,'');
  const refers=/^(?:啥意|什么意|啥含义|含义|啥梗|代表啥|表示啥|代表什么|表示什么|怎么理解|解释一下|解读一下|什么意思|什么梗|怎么用|是什么|啥意思|啥$)/u.test(point);
  const explicit=!picture && !literal && !/不要?解释|别(?:再)?(?:解读|解释|分析)|不用解释/u.test(rest) &&
    ((named&&asks.test(rest))|| (tokens.length && /^(?:请|帮我)?(?:解释|翻译|解读|分析)(?:一下)?[？?！!。\s]*$/u.test(rest))|| (refers && (tokens.length || prior.match(icon) || sticker.test(prior))));
  if(explicit)return {mode:'explain',cue:'按需解释',only:false};
  if(!picture && !tokens.length)return {mode:'none',cue:'无',only:false};
  const raw=tokens.join('');
  const cue=/😭|🥲|🥹|😢|😔|😞|💔|委屈|流泪|大哭/u.test(raw)?'低落或感动':
    /😠|😡|🤬|发怒/u.test(raw)?'不满':
    /🤔|🧐|疑问/u.test(raw)?'疑惑':
    /🤣|😂|😆|笑哭|旺柴|狗头|捂脸|坏笑|偷笑/u.test(raw)?'玩笑':
    /🎉|🥳|🎊|庆祝/u.test(raw)?'庆祝':/💕|❤️|🫂|拥抱|爱心/u.test(raw)?'亲近':'不确定';
  return {mode:only?'reaction':'inline',only,cue};
}
function emojiHint(e){
  if(e.mode==='none')return '';
  if(e.mode==='explain')return '对方明确在问表情含义，结合语境简短回答，拿不准时保留多种可能。';
  return '把表情当语气和动作，顺着刚才的话头接。不要点名、翻译、复述图案、解说含义或追问为什么发，也别断言对方的心理。'+
    (e.only?'一句自然反应即可，语境弱时留白。':'先回应文字里的事，文字比图案更重要。');
}
// Remove standalone explanations only. Keep instructions, quotations and substantive answers intact.
function cleanEmoji(draft, e){
  if(!e||!['reaction','inline'].includes(e.mode)||typeof draft!=='string'||draft.length>16000||
    /https?:\/\/|\[\[|<msg\b|\x60|[“「『"]|^\s*(?:[-*>#]|\d+[.、)])/imu.test(draft))return draft;
  const meta=s=>{
    const a=s.replace(icon,'◇').trim().replace(/\s*(◇|emoji)\s*/giu,'$1');
    if(a.length>165)return false;
    const lead=/^(?:(?:哈哈|嗯|哎呀)[，, ]*)?(?:(?:看到|看)?你(?:发的|发了|发|用的|的)?|发)?(?:刚才)?(?:这|那|一)?(?:张|个)?(?:小)?(?:◇+|(?:笑哭|捂脸|翻白眼|思考|微笑|哭泣|苦笑|流泪|疑惑|小狗|狗头|笑脸|哭脸|大笑|捂嘴|挑眉|坏笑)?的?(?:emoji|表情包?|图标|符号|颜文字))/iu.exec(a);
    if(lead){
      const body=a.slice(lead[0].length);
      return /^[^，,。！？?？]{0,12}[，, ]?[^，,。！？?？]{0,8}(?:表示|表达|说明|代表|意味着|意思是|象征|传达|啥意思|什么意思|想表达|想说什么|是一个|是一种|用来|的含义|是在说|是不是想说|是指|是因为|是在暗示|是在笑|是在思考|是在问|是想说|是个)/iu.test(body)||
        (/你|表情|emoji/iu.test(lead[0])&&/^[啊呀呢吗嘛吧了？?!！。]*$/u.test(body));
    }
    return /^(?:你)?(?:怎么|为什么|为啥)(?:突然|又)?发(?:了)?(?:个|这个|这张)?(?:◇|表情|emoji)/iu.test(a)||
      /^(?:这是|这是个|这是一个|你发的是|你发了一个)(?:.{0,9}的)?(?:◇|.{0,5}表情包?|emoji)(?:[，,。！？]|$)/iu.test(a);
  };
  const parts=draft.match(/[^。？！!?\n]+[。？！!?]*|[。？！!?]+|\n+/gu)||[];
  const kept=parts.filter(s=>!meta(s));
  if(kept.length===parts.length)return draft;
  const out=kept.join('').trim();
  if(out)return out;
  // Do not replace a substantive answer with an arbitrary reaction.
  if(!e.only)return draft;
  return ({'玩笑':'噗','疑惑':'嗯？','庆祝':'好耶！','亲近':'嘿嘿','低落或感动':'抱抱','不满':'唔…'})[e.cue]||'嗯？';
}
