export const modelOptions=[
 {id:"hailuo",name:"Hailuo 2.3",provider:"MiniMax",family:"video",category:"video"},
 {id:"runway",name:"Gen-4.5 / Gen-4 Turbo",provider:"Runway",family:"video",category:"video"},
 {id:"wan",name:"Wan 2.2",provider:"Fal.ai",family:"video",category:"video"},
 {id:"heygen",name:"HeyGen",provider:"Avatar video",family:"video",category:"avatar"},
 {id:"openai-image",name:"OpenAI Image",provider:"OpenAI",family:"image",category:"image"},
 {id:"stability",name:"Stability AI",provider:"Stability AI",family:"image",category:"image"},
 {id:"minimax-image",name:"Image-01",provider:"MiniMax",family:"image",category:"image"},
 {id:"elevenlabs",name:"ElevenLabs",provider:"ElevenLabs",family:"audio",category:"voice_clone"},
] as const;

export const modelOptionIds=modelOptions.map(m=>m.id);
export const getModelOption=(id:string)=>modelOptions.find(m=>m.id===id);
