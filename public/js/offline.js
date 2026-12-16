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

let transformersLib=null, engine=null, engineId="", loading=null;
export const hasWebGPU=()=>false;
export const MODEL_REPO="onnx-community/SmolLM2-360M-Instruct-ONNX";
export const MODEL_REV=1; // bump only when a new model version is genuinely required
const CACHE_NAME="transformers-cache"; // Transformers.js stores downloaded model files in this browser cache
async function loadTransformers(){ if(!transformersLib) transformersLib=await import(/* @vite-ignore */ TRANSFORMERS); return transformersLib; }
export async function listModels(){
  return [{id:CPU_MODEL,label:"Nexa AI",vramMB:0,kind:"cpu",detail:"Compact instruction-tuned model. One-time download; CPU/WASM only."}];
}

// Combine the per-file events of Transformers.js into one overall progress figure (bytes).
export function progressTracker(cb){
  const files=new Map();
  return (p)=>{
    if(!p||!p.file) return;
    const e=files.get(p.file)||{loaded:0,total:0,done:false};
    if(Number.isFinite(p.loaded)) e.loaded=p.loaded;
    if(Number.isFinite(p.total)&&p.total>0) e.total=p.total;
    if(p.status==="done"){ e.done=true; if(e.total) e.loaded=e.total; }
    files.set(p.file,e);
    let loaded=0,total=0,done=0; for(const v of files.values()){ loaded+=v.loaded; total+=Math.max(v.total,v.loaded); if(v.done) done++; }
    cb({loaded,total,files:files.size,done,progress:total>0?Math.min(1,loaded/total):0,file:p.file});
  };
}

// The browser cache is the single source of truth for "is the model on this device?".
export async function cacheStatus(){
  if(typeof caches==="undefined") return {supported:false,present:false,bytes:0,files:0};
  try{
    const c=await caches.open(CACHE_NAME), keys=await c.keys();
    const mine=keys.filter((r)=>r.url.includes(MODEL_REPO)), has=(re)=>mine.some((r)=>re.test(r.url));
    const present=has(/\/config\.json/)&&has(/\/tokenizer\.json/)&&has(/\.onnx(\?|$)/);
    let bytes=0;
    if(present) for(const r of mine){ const res=await c.match(r); const n=res?Number(res.headers.get("content-length")):0; if(Number.isFinite(n)&&n>0) bytes+=n; }
    return {supported:true,present,bytes,files:mine.length};
  }catch{ return {supported:false,present:false,bytes:0,files:0}; }
}

// allowDownload:false = use files already on the device only. Used for every normal chat, so the
// model is never fetched again by accident. allowDownload:true is used only by the Download button.
export async function ensureEngine(id=CPU_MODEL,onProgress=()=>{},opts={}){
  if(id!==CPU_MODEL) throw new Error("Nexa AI supports one fixed local model.");
  if(engine&&engineId===CPU_MODEL) return engine;
  if(loading) return loading;
  const allowDownload=opts.allowDownload===true;
  loading=(async()=>{
    // Normal chat may only use files already on the device. The library cannot be told "cache only"
    // in a browser (turning remote models off also leaves local models off, which is an invalid
    // config), so we check the cache first and block network requests to the model host meanwhile.
    if(!allowDownload){
      const st=await cacheStatus();
      if(!st.present) throw new Error("The offline AI is not downloaded on this device yet.");
    }
    const L=await loadTransformers(), realFetch=globalThis.fetch;
    if(!allowDownload) globalThis.fetch=(input,init)=>{
      const url=String((input&&input.url)||input);
      if(url.includes("huggingface.co")) return Promise.reject(new TypeError("Offline AI download is blocked outside the Download button."));
      return realFetch.call(globalThis,input,init);
    };
    try{
      engine=await L.pipeline("text-generation",MODEL_REPO,{dtype:"q4",device:"wasm",progress_callback:progressTracker(onProgress)});
      engineId=CPU_MODEL; return engine;
    }catch(e){ engine=null; engineId=""; throw e; }
    finally{ globalThis.fetch=realFetch; loading=null; }
  })();
  return loading;
}
// Frees memory only. Downloaded files stay in the browser cache so a retry does not start over.
export function releaseEngine(){ engine=null; engineId=""; loading=null; }
export const engineLoaded=()=>Boolean(engine&&engineId===CPU_MODEL);
export async function localChat(messages,onText,signal,system,maxTokens=700,temperature=0.7){
  if(!engine) throw new Error("The offline AI is not loaded.");
  if(signal&&signal.aborted) throw new DOMException("Stopped","AbortError");
  // SmolLM2 Instruct was trained with ChatML-style conversation markers.
  // Use those markers so the model recognises system, user and assistant turns.
  const transcript=[
    "<|im_start|>system\n" + (system || "You are Nexa AI, a helpful assistant. Follow the user's request. Reply naturally in the same language. Keep simple greetings short and answer questions directly.") + "<|im_end|>",
    ...messages.map((m)=>"<|im_start|>"+(String(m.role||"user").toLowerCase()==="assistant"?"assistant":"user")+"\n"+String(m.content||"")+"<|im_end|>"),
    "<|im_start|>assistant\n"
  ].join("\n");
  const result=await engine(transcript,{max_new_tokens:Math.min(maxTokens,160),do_sample:false,temperature:0.1,return_full_text:false});
  if(signal&&signal.aborted) throw new DOMException("Stopped","AbortError");
  const item=result&&result[0]&&result[0].generated_text;
  const answer=String(item||"").trim();
  onText(answer); return answer;
}
// Really deletes the downloaded files from the browser cache and frees the memory.
export async function removeModel(){
  engine=null; engineId=""; loading=null;
  let n=0;
  try{ if(typeof caches!=="undefined"){ const c=await caches.open(CACHE_NAME); for(const r of await c.keys()) if(r.url.includes(MODEL_REPO)&&await c.delete(r)) n++; } }catch{ /* ignore */ }
  return n;
}
