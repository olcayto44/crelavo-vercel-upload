"""Bounded staging pilot. The inference child never receives database credentials."""
import os, sys, json, time, hashlib, subprocess, urllib.request, urllib.error, wave
from pathlib import Path

BASE="https://yahegfagwxvixjnybkaw.supabase.co/storage/v1"
ROOT=Path("/tmp/voice-pilot")
PREFIX="crelavo-exclusive/sofia/v1/voices/pilot-20261213-v1"
BUCKET="studio-private"
def emit(event,**kw):
    print(json.dumps({"event":event,**kw},ensure_ascii=False),flush=True)
def sha(data): return hashlib.sha256(data).hexdigest()
def http(url,key,method="GET",data=None,mime=None):
    if not url.startswith(BASE+"/"): raise ValueError("storage_origin")
    headers={"apikey":key,"Authorization":"Bearer "+key}
    if mime: headers.update({"Content-Type":mime,"x-upsert":"false"})
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self,*args,**kw): raise RuntimeError("storage_redirect")
    req=urllib.request.Request(url,data=data,headers=headers,method=method)
    try:
        with urllib.request.build_opener(NoRedirect).open(req,timeout=20) as response:
            return response.status,response.read(4_000_001)
    except urllib.error.HTTPError as e: return e.code,b""
def store(key,path,data,mime):
    status,_=http(BASE+"/object/"+BUCKET+"/"+path,key,"POST",data,mime)
    if status not in (200,201,400,409): raise RuntimeError("upload_status_"+str(status))
    status,saved=http(BASE+"/object/authenticated/"+BUCKET+"/"+path,key)
    if status!=200 or len(saved)!=len(data) or sha(saved)!=sha(data): raise RuntimeError("storage_readback")
    return {"path":path,"sha256":sha(data),"bytes":len(data)}
def main():
    if os.environ.get("CRELAVO_VOICE_PILOT")!="sofia-v1-only": raise RuntimeError("pilot_disabled")
    if os.environ.get("PILOT_SUPABASE_ORIGIN","").rstrip("/")!="https://yahegfagwxvixjnybkaw.supabase.co":
        raise RuntimeError("wrong_storage_project")
    key=os.environ.get("PILOT_STORAGE_SERVICE_KEY","")
    if not key: raise RuntimeError("storage_key_missing")
    status,bucket=http(BASE+"/bucket/"+BUCKET,key)
    if status!=200 or json.loads(bucket).get("public") is not False: raise RuntimeError("bucket_not_private")
    child_env={k:v for k,v in os.environ.items() if k in {"PATH","HOME","LANG","LC_ALL","LD_LIBRARY_PATH","PYTHONUNBUFFERED","HF_HOME","HF_HUB_OFFLINE","HF_HUB_DISABLE_TELEMETRY","TRANSFORMERS_OFFLINE","OMP_NUM_THREADS","MKL_NUM_THREADS"}}
    child_env.update({"HF_HUB_OFFLINE":"1","TRANSFORMERS_OFFLINE":"1","PYTHONUNBUFFERED":"1"})
    begin=time.monotonic()
    archived=[]
    for mode, names, seconds in (("design",["reference"],420),("reuse",["spanish","english"],420)):
        emit("stage_start",stage=mode)
        subprocess.run([sys.executable,"/app/pilot.py",mode],env=child_env,timeout=seconds,check=True)
        for name in names:
            data=(ROOT/(name+".wav")).read_bytes()
            if len(data)>3_000_000 or data[:4]!=b"RIFF" or data[8:12]!=b"WAVE": raise ValueError("invalid_wav")
            with wave.open(str(ROOT/(name+".wav")),"rb") as f:
                if f.getnchannels()!=1 or f.getsampwidth()!=2: raise ValueError("invalid_pcm")
            metrics=json.loads((ROOT/(name+".json")).read_text())
            archived.append({"name":name,**store(key,PREFIX+"/"+name+"-"+sha(data)+".wav",data,"audio/wav"),"metrics":metrics})
            emit("private_audio_verified",name=name,sha256=sha(data),bytes=len(data),duration=metrics["duration"],rtf=metrics["rtf"])
    manifest={"character":"sofia","identity_version":1,"voice_version":1,"synthetic":True,
       "source":"local_qwen_cpu","status":"review_required","production_enabled":False,
       "design_model":"Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign","design_revision":"5ecdb67327fd37bb2e042aab12ff7391903235d3",
       "reuse_model":"Qwen/Qwen3-TTS-12Hz-0.6B-Base","reuse_revision":"5d83992436eae1d760afd27aff78a71d676296fc",
       "reference_transcript":"Hola, soy Sofía. Hoy quiero compartir contigo una idea sencilla para disfrutar cada día.",
       "assets":archived,"elapsed_seconds":round(time.monotonic()-begin,3)}
    data=json.dumps(manifest,ensure_ascii=False,sort_keys=True).encode()
    proof=store(key,PREFIX+"/manifest-"+sha(data)+".json",data,"application/json")
    emit("PILOT_COMPLETE",manifest_sha256=proof["sha256"],audio_count=len(archived),seconds=manifest["elapsed_seconds"],production_enabled=False)
if __name__=="__main__":
    try: main()
    except Exception as e:
        emit("PILOT_FAILED",error_type=type(e).__name__)
        sys.exit(1)
