"""Offline preview export from the previously approved 20-portrait board.
Never writes production assets. Coordinates are visually estimated and require review.
Usage: python portrait-preview.py board.png new-preview-directory
"""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageOps, ImageDraw

# Coordinates in the observed 1536 x 1024 reference, preserving row-major IDs.
# Slightly expanded squares include the white ring; no recoloring or redrawing.
CENTERS = (
 (198,209),(493,210),(780,209),(1065,210),(1355,207),
 (198,442),(493,442),(780,441),(1067,441),(1355,439),
 (198,668),(494,669),(782,669),(1066,669),(1356,669),
 (199,895),(494,895),(780,895),(1066,894),(1356,894),
)
def export(board: Path, out: Path):
    with Image.open(board) as raw:
        if raw.format != "PNG" or raw.width * 2 != raw.height * 3:
            raise ValueError("Expected original PNG board with 3:2 aspect ratio")
        if raw.width < 1536 or raw.height < 1024:
            raise ValueError("Reference resolution too small")
        scale = raw.width / 1536
        image = raw.convert("RGB")
    out.mkdir(parents=True, exist_ok=False)
    sheet = Image.new("RGB", (5*280,4*300), "#0B1422")
    draw = ImageDraw.Draw(sheet)
    files = []
    for i,(x,y) in enumerate(CENTERS, 1):
        # Crop preview only: card numbers near corners and protruding hair
        # must be inspected before final approval.
        box = tuple(round(n*scale) for n in (x-108,y-108,x+108,y+108))
        if not (0 <= box[0] < box[2] <= image.width and 0 <= box[1] < box[3] <= image.height):
            raise ValueError(f"Crop outside board: {i}")
        tile = image.crop(box).resize((256,256),Image.Resampling.LANCZOS)
        name = f"portrait-{i:02d}-original.png"
        path = out/name
        tile.save(path,format="PNG",optimize=True)
        sheet.paste(tile,((i-1)%5*280+12,(i-1)//5*300+6))
        draw.text(((i-1)%5*280+12,(i-1)//5*300+268),name,fill="#F2F5FA")
        files.append({"file":name,"sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"crop":box})
    sheet.save(out/"preview-contact-sheet.png")
    (out/"preview-inventory.json").write_text(json.dumps({"sourceSha256":hashlib.sha256(board.read_bytes()).hexdigest(),"status":"preview-only","files":files},indent=2),encoding="utf8")
    print(f"20 previews created in {out}; not approved for application use.")

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("board",type=Path);parser.add_argument("out",type=Path)
    args=parser.parse_args();export(args.board,args.out)
