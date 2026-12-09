// Nexa AI uses exactly one CPU/WASM model. No WebGPU runtime is loaded.
const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm";
const CPU_MODEL = "cpu:onnx-community/SmolLM2-360M-Instruct-ONNX";
const STOP = new Set(
  "a an the and or but if then else of to in on at by for with from as is are was were be been being it its this that these those i you he she we they them his her our your their not no so than too very can could should would will just also into about over more most some any each other such only own same have has had do does did there here what which who whom when where why how all both few many much".split(" ")
);
const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];

export function sentences(text) {
  const t = String(text).replace(/\s+/g, " ").trim();
  return (t.match(/[^.!?۔؟]+[.!?۔؟]+["')\]]*|[^.!?۔؟]+$/g) || []).map((s) => s.trim()).filter(Boolean);
}
export function stats(text) {
  const w = words(text), freq = new Map();
  for (const x of w) if (x.length > 2 && !STOP.has(x) && !/^\d+$/.test(x)) freq.set(x, (freq.get(x) || 0) + 1);
  const top = [...freq.entries()].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,8);
  return { words:w.length, chars:text.length, charsNoSpaces:text.replace(/\s/g,"").length, sentences:sentences(text).length, paragraphs:text.split(/\n\s*\n/).filter(p=>p.trim()).length, readMin:w.length/200, speakMin:w.length/130, top };
}
export function basicSummary(text,n=3) {
  const S=sentences(text); if(S.length<=n) return S;
  const freq=new Map(); for(const x of words(text)) if(!STOP.has(x)&&x.length>2) freq.set(x,(freq.get(x)||0)+1);
  return S.map((s,i)=>{const w=words(s).filter(x=>!STOP.has(x)&&x.length>2); const base=w.reduce((a,x)=>a+(freq.get(x)||0),0)/Math.pow(Math.max(w.length,1),0.7); return {i,s,score:base*(i===0?1.25:1)};})
    .sort((a,b)=>b.score-a.score).slice(0,n).sort((a,b)=>a.i-b.i).map(x=>x.s);
}

let transformersLib=null, engine=null, engineId="";
export const hasWebGPU=()=>false;
async function loadTransformers(){ if(!transformersLib) transformersLib=await import(/* @vite-ignore */ TRANSFORMERS); return transformersLib; }
export async function listModels(){
  return [{id:CPU_MODEL,label:"Nexa AI",vramMB:0,kind:"cpu",detail:"Compact instruction-tuned model. One-time download; CPU/WASM only."}];
}
export async function ensureEngine(id=CPU_MODEL,onProgress=()=>{}){
  if(id!==CPU_MODEL) throw new Error("Nexa AI supports one fixed local model.");
  if(engine&&engineId===CPU_MODEL) return engine;
  engine=null; engineId="";
  const L=await loadTransformers();
  engine=await L.pipeline("text-generation","onnx-community/SmolLM2-360M-Instruct-ONNX",{
    dtype:"q4",
    device:"wasm",
    progress_callback:(p)=>onProgress({progress:Number(p.progress)||0,text:p.file?("Downloading "+p.file):"Preparing Nexa AI…"})
  });
  engineId=CPU_MODEL; return engine;
}
export async function localChat(messages,onText,signal,system,maxTokens=700,temperature=0.7){
  if(!engine) throw new Error("The offline AI is not loaded.");
  if(signal&&signal.aborted) throw new DOMException("Stopped","AbortError");
  // SmolLM2-360M-ONNX is a base completion model whose tokenizer has no
  // chat_template. Use a plain-text transcript instead of apply_chat_template.
  const transcript=[
    "You are Nexa AI, a helpful assistant. Follow the user request. Answer clearly and accurately. If the user says only hello, greet them briefly and ask how you can help.",
    system ? "Additional instructions: " + system : "",
    ...messages.map((m)=>String(m.role||"user").toLowerCase()==="assistant"
      ? "Assistant: " + String(m.content||"")
      : "User: " + String(m.content||"")),
    "Assistant:"
  ].filter(Boolean).join("\n");
  const result=await engine(transcript,{max_new_tokens:Math.min(maxTokens,160),do_sample:false,temperature:0.1,return_full_text:false});
  if(signal&&signal.aborted) throw new DOMException("Stopped","AbortError");
  const item=result&&result[0]&&result[0].generated_text;
  const answer=String(item||"").trim();
  onText(answer); return answer;
}
export async function removeModel(id){
  if(engineId===id){engine=null;engineId="";}
  // Transformers.js model files are cached by the browser; clearing site data removes them.
}
