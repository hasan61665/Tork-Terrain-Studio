"""Download genuine CC0 surface photographs during CI, never at runtime."""
import base64, hashlib, io, json, pathlib, time, urllib.request
from PIL import Image
cache=pathlib.Path(".texture-cache");cache.mkdir(exist_ok=True)
out={};credits=[]
def fetch(url):
    path=cache/hashlib.sha256(url.encode()).hexdigest()
    if path.exists(): return path.read_bytes()
    for attempt in range(2):
        try:
            req=urllib.request.Request(url,headers={"User-Agent":"TorkTerrainStudio/0.2"})
            with urllib.request.urlopen(req,timeout=45) as r: raw=r.read(16*1024*1024+1)
            if not raw or len(raw)>16*1024*1024: raise ValueError("Invalid download size")
            with Image.open(io.BytesIO(raw)) as im: im.verify()
            path.write_bytes(raw);return raw
        except Exception as e:
            print("Download",url,e,flush=True);time.sleep(attempt+1)
    raise RuntimeError("Cannot download "+url)
def texture(key,assets,kind="diff",required=True):
    for asset in assets:
        for ext in ("jpg","png"):
            url=f"https://dl.polyhaven.org/file/ph-assets/Textures/{ext}/1k/{asset}/{asset}_{kind}_1k.{ext}"
            try:
                raw=fetch(url)
                with Image.open(io.BytesIO(raw)) as im:
                    im=im.convert("RGB").resize((1024,1024),Image.Resampling.LANCZOS)
                    b=io.BytesIO();im.save(b,"JPEG",quality=88,optimize=True)
                data=b.getvalue();out[key]="data:image/jpeg;base64,"+base64.b64encode(data).decode()
                credits.append({"key":key,"asset":asset,"source":"https://polyhaven.com/a/"+asset,"license":"CC0","sha256":hashlib.sha256(data).hexdigest()})
                print("Embedded",key,asset,flush=True);return
            except Exception as e: print(e,flush=True)
    if required: raise RuntimeError("Missing required photograph: "+key)
    print("Optional map unavailable",key,flush=True)
for key,ids in [
 ("grass",["leafy_grass","grass_ground","sparse_grass"]),
 ("rock",["rock_ground","rocky_terrain","rocks_ground_01"]),
 ("sand",["sand_01","coast_sand_01","sand_02"]),
 ("snow",["snow_01","snow_02","snow_floor"]),
 ("soil",["forest_ground_01","forest_floor","brown_mud"]),
 ("bark",["tree_bark_03","bark_brown_02","japanese_zelkova_bark"])]:
    texture(key,ids)
# At least the six albedo photographs are mandatory. Water normals are generated locally.
pathlib.Path("web/photo-data.generated.js").write_text("export const photos="+json.dumps(out,separators=(",",":"))+";\n")
p=pathlib.Path("app/src/main/assets/licenses");p.mkdir(parents=True,exist_ok=True)
(p/"terrain-photos.json").write_text(json.dumps(credits,indent=2))
