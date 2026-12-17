"""Makes fake sample photos for the demo cemetery (a ledger page and headstones)."""
import random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = sys.argv[1]
random.seed(7)
ITALIC = "/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf"
SERIF = "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf"

def ledger(path, rows, page_no):
    W, H = 1800, 2400
    img = Image.new("RGB", (W, H), (232, 220, 190))
    px = img.load()
    for _ in range(60000):  # paper speckle
        x, y = random.randrange(W), random.randrange(H)
        c = random.randint(200, 230)
        px[x, y] = (c, c - 12, c - 40)
    d = ImageDraw.Draw(img)
    title = ImageFont.truetype(SERIF, 64)
    head = ImageFont.truetype(SERIF, 34)
    hand = ImageFont.truetype(ITALIC, 38)
    d.text((W // 2, 110), f"Willow Creek Cemetery: Record of Interments  (p. {page_no})", font=title, fill=(60, 40, 25), anchor="mm")
    cols = [("Name of Deceased", 90), ("Born", 560), ("Died", 790), ("Buried", 1020), ("Sec.", 1250), ("Row", 1340), ("Lot", 1430), ("Owner", 1520)]
    y0 = 220
    for name, x in cols:
        d.text((x, y0), name, font=head, fill=(70, 45, 30))
    for x in [80, 545, 775, 1005, 1235, 1325, 1415, 1505, 1780]:
        d.line([(x, 200), (x, H - 120)], fill=(150, 90, 80), width=2)
    for i in range(18):
        y = 290 + i * 110
        d.line([(80, y), (1780, y)], fill=(120, 140, 170), width=2)
    for i, r in enumerate(rows):
        y = 300 + i * 110 + random.randint(-6, 6)
        ink = (random.randint(20, 45), random.randint(20, 35), random.randint(50, 80))
        for (val, (_, x)) in zip(r, cols):
            d.text((x + random.randint(-4, 8), y), val, font=hand, fill=ink)
    img = img.rotate(-1.2, expand=False, fillcolor=(90, 80, 70), resample=Image.BICUBIC)
    img = img.filter(ImageFilter.GaussianBlur(0.8))
    img.save(path, quality=85)

ledger(f"{out}/ledger-page-1.jpg", [
    ("Josiah Whitcombe", "Mar 3 1841", "Jan 9 1903", "Jan 12 1903", "A", "1", "1", "J. Whitcombe"),
    ("Hannah Whitcombe", "1846", "Oct 22 1911", "Oct 25 1911", "A", "1", "2", "do."),
    ("Infant son of E. Pruitt", "", "Jun 2 1904", "Jun 3 1904", "A", "1", "4", "E. Pruitt"),
    ("Cornelius Abernathy", "Aug 30 1829", "Feb 14 1905", "Feb 17 1905", "A", "2", "1", "C. Abernathy"),
    ("Mary E. Abernathy", "May 1 1833", "Dec 1 1908", "Dec 4 1908", "A", "2", "2", "do."),
    ("Thos. Gallagher", "abt 1860", "Apr 18 1906", "Apr 20 1906", "A", "2", "5", "M. Gallagher"),
], 1)

def headstone(path, name, dates):
    W, H = 1200, 1500
    img = Image.new("RGB", (W, H), (120, 150, 95))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 520], fill=(170, 190, 210))
    d.rounded_rectangle([250, 300, 950, 1350], radius=200, fill=(150, 150, 145), outline=(100, 100, 95), width=6)
    f1 = ImageFont.truetype(SERIF, 70); f2 = ImageFont.truetype(SERIF, 54)
    d.text((600, 650), name.split(" ")[0].upper(), font=f1, fill=(60, 60, 58), anchor="mm")
    d.text((600, 750), " ".join(name.split(" ")[1:]).upper(), font=f1, fill=(60, 60, 58), anchor="mm")
    d.text((600, 900), dates, font=f2, fill=(60, 60, 58), anchor="mm")
    d.text((600, 1050), "AT REST", font=f2, fill=(70, 70, 68), anchor="mm")
    img.filter(ImageFilter.GaussianBlur(1)).save(path, quality=85)

headstone(f"{out}/headstone-1.jpg", "Eleanor Harper", "1888 – 1952")
headstone(f"{out}/headstone-2.jpg", "Walter Harper", "1885 – 1949")
print("ok")
