"""One-shot, offline synthetic voice inference. Only the fixed fictional adult pilot is permitted."""
import os, sys, json, time, resource
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

ROOT = Path("/tmp/voice-pilot")
REF_TEXT = "Hola, soy Sofía. Hoy quiero compartir contigo una idea sencilla para disfrutar cada día."
DESIGN = ("Original fictional adult woman, around thirty, clear warm mid-register, friendly bright "
          "conversational delivery, Castilian Spanish pronunciation, natural pauses, no imitation of any person.")
DESIGN_ID = "Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign"
BASE_ID = "Qwen/Qwen3-TTS-12Hz-0.6B-Base"
DESIGN_REV = "5ecdb67327fd37bb2e042aab12ff7391903235d3"
BASE_REV = "5d83992436eae1d760afd27aff78a71d676296fc"
TEXTS = {"spanish": ("Spanish","Descubre una forma nueva de crear tus mejores historias."),
         "english": ("English","Discover a new way to create your best stories.")}
def emit(event, **kw):
    print(json.dumps({"event":event, **kw}, ensure_ascii=False), flush=True)

def load(model, rev):
    start = time.monotonic()
    m = Qwen3TTSModel.from_pretrained(model, revision=rev, local_files_only=True,
         device_map="cpu", dtype=torch.float32, attn_implementation="sdpa")
    emit("model_loaded", model=model, seconds=round(time.monotonic()-start,3))
    return m

def save(wav, sr, name, elapsed):
    a = np.asarray(wav, dtype=np.float32).squeeze()
    if a.ndim != 1 or not np.isfinite(a).all() or not 16000 <= sr <= 48000:
        raise ValueError("audio_format")
    duration = a.size / sr
    rms = float(np.sqrt(np.mean(a*a)))
    peak = float(np.max(np.abs(a)))
    if not 1.5 <= duration <= 20 or not 0.004 <= rms <= 0.7 or not 0.015 <= peak <= 1.5:
        raise ValueError("audio_quality")
    if np.mean(np.abs(a)>=0.999)>0.005:
        raise ValueError("audio_clipping")
    path = ROOT / (name + ".wav")
    sf.write(path, a, sr, subtype="PCM_16", format="WAV")
    data = {"name":name,"duration":round(duration,3),"sample_rate":int(sr),"rms":round(rms,5),
      "peak":round(peak,5),"seconds":round(elapsed,3),"rtf":round(elapsed/duration,3),
      "max_rss_mb":round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024,1)}
    (ROOT/(name+".json")).write_text(json.dumps(data),encoding="utf-8")
    emit("audio_validated",**data)

def main():
    torch.set_num_threads(4)
    torch.set_num_interop_threads(1)
    torch.manual_seed(81213)
    mode = sys.argv[1]
    if mode == "design":
        m=load(DESIGN_ID,DESIGN_REV)
        t=time.monotonic()
        with torch.inference_mode():
            wavs,sr=m.generate_voice_design(text=REF_TEXT,language="Spanish",instruct=DESIGN,max_new_tokens=180)
        save(wavs[0],sr,"reference",time.monotonic()-t)
    elif mode=="reuse":
        m=load(BASE_ID,BASE_REV)
        with torch.inference_mode():
            prompt=m.create_voice_clone_prompt(ref_audio=str(ROOT/"reference.wav"),ref_text=REF_TEXT,x_vector_only_mode=False)
            for name,(lang,line) in TEXTS.items():
                t=time.monotonic()
                wavs,sr=m.generate_voice_clone(text=line,language=lang,voice_clone_prompt=prompt,max_new_tokens=144)
                save(wavs[0],sr,name,time.monotonic()-t)
    else: raise ValueError("pilot_scope")

if __name__=="__main__":
    main()
