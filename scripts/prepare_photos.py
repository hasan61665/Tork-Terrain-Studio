"""Download genuine CC0 surface photographs during CI, never at runtime."""
import base64, hashlib, io, json, pathlib, time, urllib.request, urllib.parse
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
 ("snow",["snow_02"]),
 ("soil",["forest_ground_01","forest_floor","brown_mud"]),
 ("bark",["tree_bark_03","bark_brown_02","japanese_zelkova_bark"])]:
    texture(key,ids)
# Additional photo sources are optional; existing bundled photographs remain the fallback.
texture("grassAlt",["sparse_grass"],required=False)
texture("desertSand",["aerial_beach_01"],required=False)
# Optional MIT-licensed EZ-Tree leaf atlas. Validate alpha before bundling.
# Fetch the demo asset list so the exact filename is not guessed.
try:
    api="https://api.github.com/repos/dgreenheck/ez-tree/contents/src/app/public/textures/leaves"
    req=urllib.request.Request(api,headers={"User-Agent":"TorkTerrainStudio/0.3"})
    with urllib.request.urlopen(req,timeout=15) as r: entries=json.load(r)
    files=[x for x in entries if x.get("name","").lower().endswith(".png")]
    files.sort(key=lambda x: (not ("oak" in x["name"].lower() or "ash" in x["name"].lower()),x["name"]))
    for e in files[:4]:
        try:
            url="https://media.githubusercontent.com/media/dgreenheck/ez-tree/main/src/app/public/textures/leaves/"+urllib.parse.quote(e["name"])
            raw=fetch(url)
            with Image.open(io.BytesIO(raw)) as im:
                im=im.convert("RGBA")
                if im.getchannel("A").getextrema()[0]>30:continue
                im.thumbnail((512,512),Image.Resampling.LANCZOS)
                b=io.BytesIO();im.save(b,"PNG",optimize=True)
            data=b.getvalue();out["ezLeaf"]="data:image/png;base64,"+base64.b64encode(data).decode()
            credits.append({"key":"ezLeaf","source":e["html_url"],"license":"MIT","copyright":"Copyright (c) 2024 Daniel Greenheck","sha256":hashlib.sha256(data).hexdigest()})
            license_path=pathlib.Path("app/src/main/assets/licenses");license_path.mkdir(parents=True,exist_ok=True)
            with urllib.request.urlopen("https://raw.githubusercontent.com/dgreenheck/ez-tree/main/LICENSE",timeout=15) as r: license_path.joinpath("ez-tree.txt").write_bytes(r.read())
            print("Embedded EZ-Tree transparent leaf texture",e["name"],flush=True);break
        except Exception as e: print("Optional leaf atlas:",e,flush=True);out.pop("ezLeaf",None)
except Exception as e: print("EZ-Tree atlas unavailable; use procedural transparent sprigs:",e,flush=True)
# At least the six albedo photographs are mandatory. Water normals are generated locally.
pathlib.Path("web/photo-data.generated.js").write_text("export const photos="+json.dumps(out,separators=(",",":"))+";\n")
p=pathlib.Path("app/src/main/assets/licenses");p.mkdir(parents=True,exist_ok=True)
(p/"terrain-photos.json").write_text(json.dumps(credits,indent=2))
