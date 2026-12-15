const {hooks}=require('../dist/plugin.js');
const inputs=process.argv.slice(2);
for(const text of inputs.length?inputs:['我终于考过了！！！','哈哈，我准备了三个月还是没考上','这个结论我不同意','我还没说完','清唱《测试》']){
 const ctx={key:'demo',now:1200,system:'保留当前角色。',message:{platform:'wechat',chatType:'private',senderId:'user',chatId:'user',text}};
 const info=hooks['tool.run']({input:{text}}).data;
 console.log('\n'+text+' → '+info.tone+' / '+info.intensity);
 console.log(hooks['chat.prompt'](ctx).system||'交回宿主处理');
}
