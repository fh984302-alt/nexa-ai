// On-device AI runtimes:
// - WebLLM for compatible WebGPU devices.
// - Transformers.js (ONNX Runtime Web/WASM) as a CPU fallback when WebGPU is missing.
const WEBLLM = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.84/+esm";
const TRANSFORMERS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm";
const CPU_MODEL = "cpu:onnx-community/SmolLM2-360M-ONNX";
const PREFER = [
  { re: /^SmolLM2-360M-Instruct-q4f16_1/, label: "SmolLM2 360M (WebGPU)" },
  { re: /^Qwen2\\.5-0\\.5B-Instruct-q4f16_1/, label: "Qwen2.5 0.5B (WebGPU)" },
  { re: /^Llama-3\\.2-1B-Instruct-q4f16_1/, label: "Llama 3.2 1B (WebGPU)" },
  { re: /^Qwen2\\.5-1\\.5B-Instruct-q4f16_1/, label: "Qwen2.5 1.5B (WebGPU)" },
  { re: /^gemma-2-2b-it-q4f16_1/, label: "Gemma 2 2B (WebGPU)" },
];
const STOP = new Set(
  "a an the and or but if then else of to in on at by for with from as is are was were be been being it its this that these those i you he she we they them his her our your their not no so than too very can could should would will just also into about over more most some any each other such only own same have has had do does did there here what which who whom when where why how all both few many much".split(" ")
);
const words = (t) => t.toLowerCase().match(/[\\p{L}\\p{N}']+/gu) || [];

export function sentences(text) {
  const t = String(text).replace(/\\s+/g, " ").trim();
  return (t.match(/[^.!?۔؟]+[.!?۔؟]+["')\\]]*|[^.!?۔؟]+$/g) || []).map((s) => s.trim()).filter(Boolean);
}
export function stats(text) {
  const w = words(text), freq = new Map();
  for (const x of w) if (x.length > 2 && !STOP.has(x) && !/^\\d+$/.test(x)) freq.set(x, (freq.get(x) || 0) + 1);
  const top = [...freq.entries()].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,8);
  return { words:w.length, chars:text.length, charsNoSpaces:text.replace(/\\s/g,"").length, sentences:sentences(text).length, paragraphs:text.split(/\\n\\s*\\n/).filter(p=>p.trim()).length, readMin:w.length/200, speakMin:w.length/130, top };
}
export function basicSummary(text,n=3) {
  const S=sentences(text); if(S.length<=n) return S;
  const freq=new Map(); for(const x of words(text)) if(!STOP.has(x)&&x.length>2) freq.set(x,(freq.get(x)||0)+1);
  return S.map((s,i)=>{const w=words(s).filter(x=>!STOP.has(x)&&x.length>2); const base=w.reduce((a,x)=>a+(freq.get(x)||0),0)/Math.pow(Math.max(w.length,1),0.7); return {i,s,score:base*(i===0?1.25:1)};})
    .sort((a,b)=>b.score-a.score).slice(0,n).sort((a,b)=>a.i-b.i).map(x=>x.s);
}

let webllmLib=null, transformersLib=null, engine=null, engineId="", engineKind="";
export const hasWebGPU=()=>typeof navigator!=="undefined" && "gpu" in navigator;
async function loadWebLLM(){ if(!webllmLib) webllmLib=await import(/* @vite-ignore */ WEBLLM); return webllmLib; }
async function loadTransformers(){ if(!transformersLib) transformersLib=await import(/* @vite-ignore */ TRANSFORMERS); return transformersLib; }

export async function listModels(){
  const out=[{id:CPU_MODEL,label:"SmolLM2 360M (CPU fallback · broad compatibility)",vramMB:0,kind:"cpu",detail:"~386 MB model file; uses system RAM and may be slower."}];
  if(hasWebGPU()){
    try {
      const L=await loadWebLLM(), list=(L.prebuiltAppConfig&&L.prebuiltAppConfig.model_list)||[];
      for(const p of PREFER){const m=list.find(x=>p.re.test(x.model_id)); if(m) out.push({id:m.model_id,label:p.label,vramMB:Math.round(m.vram_required_MB||0),kind:"gpu"});}
    } catch { /* CPU option remains available if the WebGPU library cannot load. */ }
  }
  return out;
}
export async function ensureEngine(id,onProgress=()=>{}){
  if(engine&&engineId===id) return engine;
  engine=null; engineId=""; engineKind="";
  if(String(id).startsWith("cpu:")){
    const L=await loadTransformers();
    const model=String(id).slice(4);
    engine=await L.pipeline("text-generation",model,{
      dtype:"q4",
      device:"wasm",
      progress_callback:(p)=>onProgress({progress:Number(p.progress)||0,text:p.file?("Downloading "+p.file):("Preparing CPU model…")})
    });
    engineId=id; engineKind="cpu"; return engine;
  }
  const L=await loadWebLLM();
  engine=await L.CreateMLCEngine(id,{initProgressCallback:r=>onProgress({progress:r.progress||0,text:r.text||""})});
  engineId=id; engineKind="webgpu"; return engine;
}
export async function localChat(messages,onText,signal,system,maxTokens=700,temperature=0.7){
  if(!engine) throw new Error("The offline AI is not loaded.");
  if(engineKind==="cpu"){
    if(signal&&signal.aborted) throw new DOMException("Stopped","AbortError");
    const conversation=[{role:"system",content:system},...messages];
    const result=await engine(conversation,{max_new_tokens:Math.min(maxTokens,384),do_sample:temperature>0,temperature,return_full_text:false});
    if(signal&&signal.aborted) throw new DOMException("Stopped","AbortError");
    const item=result&&result[0]&&result[0].generated_text;
    const answer=Array.isArray(item)?(item[item.length-1]?.content||""):String(item||"");
    onText(answer); return answer;
  }
  const chunks=await engine.chat.completions.create({messages:[{role:"system",content:system},...messages],stream:true,temperature,max_tokens:maxTokens});
  let out=""; const stop=()=>{try{engine.interruptGenerate();}catch{}};
  if(signal) signal.addEventListener("abort",stop,{once:true});
  for await(const c of chunks){out+=(c.choices&&c.choices[0]&&c.choices[0].delta&&c.choices[0].delta.content)||""; onText(out); if(signal&&signal.aborted) break;}
  return out;
}
export async function removeModel(id){
  if(engineId===id){engine=null;engineId="";engineKind="";}
  if(String(id).startsWith("cpu:")) return; // Transformers.js cache is managed by the browser.
  try{const L=await loadWebLLM(); if(L.deleteModelAllInfoInCache) await L.deleteModelAllInfoInCache(id);}catch{}
}
