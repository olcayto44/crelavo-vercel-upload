const assert=require("node:assert/strict"),{load}=require("./studio-agent-test-loader.cjs");
const {InlineChatSchema,prepareInlineChat,callInlineChat}=load("src/lib/assistant-work/inline-chat.ts");
const input=InlineChatSchema.parse({requestId:"11111111-1111-4111-8111-111111111111",category:"video",modelId:"magi-2",language:"tr",message:"Selam",history:[]});
assert.equal(prepareInlineChat(input).max_completion_tokens,600);
assert.throws(()=>prepareInlineChat({...input,category:"website"}));
assert.throws(()=>InlineChatSchema.parse({...input,render:true}));
assert.throws(()=>prepareInlineChat({...input,modelId:"invalid"}));
(async()=>{let calls=0;const result=await callInlineChat(input,"fixture",async(url,options)=>{calls++;assert.equal(url,"https://api.openai.com/v1/chat/completions");const req=JSON.parse(options.body);assert.equal(req.messages.at(-1).content,"Selam");return Response.json({model:req.model,choices:[{message:{content:"Merhaba! Nasıl bir video hazırlamak istersiniz?"}}],usage:{prompt_tokens:100,completion_tokens:12}})});assert.equal(calls,1);assert(result.reply.startsWith("Merhaba"));await assert.rejects(()=>callInlineChat(input,"fixture",async()=>Response.json({}, {status:429})));console.log("PASS inline chat: model scope, bounded output, strict planning-only input, fixture reply and no fallback")})().catch(e=>{console.error(e);process.exitCode=1});
