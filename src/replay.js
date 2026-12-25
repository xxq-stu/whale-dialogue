// SPDX-License-Identifier: AGPL-3.0-only
// Explicitly isolated from live memory. Only caller-provided synthetic history is used.
function replay(input={}){
  const lines=Array.isArray(input.lines)?input.lines.slice(-40):[{text:input.text}];
  const group=!!input.group, modes=['off','base','full'];
  const results=[];
  const memory=new Map(),history=[];
  let i=0;
  for(const row of lines){
    if(!row||typeof row.text!=='string'||row.text.length>1200||!row.text.trim())continue;
    const at=1700000000000+(++i)*7000;
    const uid=group && row.who==='B'?'B':'A';
    if(row.who==='bot'){
      history.push({role:'assistant',targetId:row.to==='B'?'B':'A',at,text:row.text,seq:i});continue;
    }
    const peer=group&&['A','B'].includes(row.to);
    const message={platform:'wechat',chatType:group?'group':'private',chatId:'demo',senderId:uid,text:row.text,
      replyToUserId:peer?row.to:'',atMe:row.to==='bot',maxReplyBubbles:50,requestedReplyBubbles:row.count};
    history.push({role:'user',at,text:row.text,seq:i,uid,targetId:message.replyToUserId});
    const compare={off:{tone:'off',count:0,intensity:0,rules:['插件关闭，交还宿主']}};
    for(const mode of modes.slice(1)){
      const ctx={now:at,key:'demo',memory,history,message,settings:{closeContacts:input.close?['A']:[],split:input.split!==false,techniques:mode==='full'}};
      const p=plan(ctx);
      compare[mode]=p?.trace||skipTrace(message);
      if(p && mode==='full') savePlan(p,memory);
    }
    results.push({turn:i,who:uid,...compare});
  }
  return results;
}
function diagnose({input={},settings={}}={}){
  if(input?.decisionLog===true)return {data:settings.debug===true?inspectDecisions(input.clear===true):{version:VERSION,disabled:true,records:[]}};
  const rows=replay(input||{});
  const decision=rows.at(-1)?.full||skipTrace();
  return {data:{version:VERSION,techniques:techniques.length,...decision,accent:decision.accent||null,
    ...(Array.isArray(input?.lines)?{replay:rows}:{})}};
}
