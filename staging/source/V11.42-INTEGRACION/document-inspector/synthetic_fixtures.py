import io
import sys
import tarfile
from PIL import Image, ImageDraw, PngImagePlugin
image = Image.new("RGB", (1000, 700), "white")
draw = ImageDraw.Draw(image)
draw.text((60, 80), "PLAN SINTETICO - LUNES\nDesayuno: 50 g avena\nFuerza: 3 x 8 sentadilla\nCardio: bicicleta 15 min antes", fill="black")
png = io.BytesIO()
meta = PngImagePlugin.PngInfo()
meta.add_text("private", "fixture-private-metadata")
image.save(png, "PNG", pnginfo=meta)
jpg = io.BytesIO()
image.save(jpg, "JPEG", comment=b"fixture-private-metadata")
pdf = io.BytesIO()
image.save(pdf, "PDF", save_all=True, append_images=[image], title="fixture-private-metadata")
with tarfile.open(fileobj=sys.stdout.buffer, mode="w|") as tar:
    for name, raw in [("plan.png", png.getvalue()), ("plan.jpg", jpg.getvalue()), ("plan.pdf", pdf.getvalue())]:
        entry = tarfile.TarInfo(name)
        entry.size = len(raw)
        tar.addfile(entry, io.BytesIO(raw))
