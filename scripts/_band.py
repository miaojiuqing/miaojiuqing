# 一次性：技术栈图标带 8 枚 -> 12 枚（+Docker / X-AnyLabeling / 微信开发者工具 / Keil）
# 跑完由 workflow 提交 assets/skills.svg / README.md / scripts/skills-motion.js
import base64, io, re, urllib.request
from PIL import Image, ImageDraw

DOCKER_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAFYAAABWCAYAAABVVmH3AAAACXBIWXMAAIppAACKaQGxZbMyAAAFSElEQVR4nO2cXWgcVRTHr1bFb1T8aq3G7j2TlKjFtiIKQsAPBEX8BCFq1QervghaRRGxVBCxRSXu3LNZowSqogT0wSo+qIhWC4qCID6ISrEa0uyeMxtrqV9tV85MgrbJzmyT2b0zu/cH5yUc5t7zn5NzZ+aeu0o5HA6Hw+FwOBwOh8PhcOSAvperJwDy1xrppxh71vY8c4f2JwGQ67FmaJvteeYO7YRtDdoJ2xq0E7Y1aCdsa9BO2NbgleisRGGRP7Q9z1wCWFvpIV3ZyHr8yTNVp7O8XFns4VShka0u148Uv4H19SPi/PqK1SUz14ShXafF+S59bscxqpPRWF2d9G+rDQ2LLyC/mOTrlejiZSM7zwBDexNq7Huqkyn41SuS6yG9Kb5geHPiTUC+2i1eHSJsYbh6kUb6RBcrq1RWyL2w6+uHa0PfRGPTPxp5ncoCeRdWG1oze03gIRFc2STXwo7VF2lD2+ech6GNyiZ5FraA1cvjxvAM3aRs0VuuLtfIv8eKZfgp8fWQnkgQdbf2+bxzcOpkjUQJvqMLnbs2hAljjMMQnZiKUN2EblAGDrJHUx20gHy+Rl7byACDQSnw/WP1ozRW74jzLZQqXhiIPwlxfrKQyPWioPnW+PFrK8UPhmip9vmehn6G7u73J48/OD55cwOkfU2UnJ9TXcg00rtJgy4zwQowwUBi3TT0WnRNHk3ylZrdV6qd28Q1Pw2FRdqUnHXB4KzEKQYXNJGtUa31axemJiwgvZ8YXLGyyvbipZGfb+ImrJnPq/h/c6LHw5cIU71BbhKY4HYo0VWSWLLx6YT9H8uKld5mhU249t/y1uYhPTBXyek6YXteqJ3UVI09FDM86Zng2q4WVpDehVSFjewH1e3CakPPpC2sNvxw1wvbV6wuAcN/pCYq8vji8vixscIWkO4E5LGGZnizrIjyUVoep2J9fbolvGaJbozz04Zel92IntHtR08/msWNf194zejGxvjRGzPP0XNnLb+SirCG9ibW1+7YrAwGZRcitQXMpwcPGCR8NjM0EnvXO8EMvw3IX8rKnW5NlcctXnugqMjr0hyk+4y2yovGrH8JjfyL/clx3myPRnoHTHBdw1ojaZyBidazarJlo5E3eMiPRIs5XSILa2IRT/qO2u3mzXeV14aqticPGTVt6Md5fy4EpB22A4CMmjb80LxEjTKWv7AdAGTQNPJv8pFm3sJOP+NZDwQyZjN7dAvIWNpoOwjIYLb2j0ydsjBhw70j+8FAJ2WrIBtytgOBDJk8JcnWu0qlEwR5t+2AICPm+XSXSgvZr7EdEGTAwl3fev2w1IQFQ0/aDgrsi/oXlKhfpcmh7K93qmnkDaoVAPL3toMDa0Zb5WxES4RtxaYa5MEM79SGz1atIux/kjpjO1Bsn4WfTE0woFqNRnrVdrDQNqN9UApuU+0gXMQM7bcfNLfWDO33Snyvaiey/9/xmYrB/ard9JZ3naqRKvYF4NRNI/0pPbfKFtJEbFsESN8mCn5wmbJNR5UEwx9l5kDzdBv559ZFwQXZHsDgMfnQpLKEnBYBQ5/lNUsLMf1a1gmb06KGt3pO7KtcNaZJz33SuSu7GUrbtF+9PtXPfu0ibC03/DQg1awLidFhO0B6KdUTLTZZsWniuOj8FH+c+GMNmLZRLXr1pptlHqpTKeDE6fLOHbaBGvpWHsIhzaw0/KtGfkuaJ/QwXzrzEyjdx1h9EZSndKHE14QtooZ9ybBQHOQPwgYRuQGGv5OFJvobbZnuX/Wlf1+6vuX8VEdnpMPhcDgcDofD4XA4HA7VTfwLf1aiqESwYh0AAAAASUVORK5CYII='

T, P, R = 96, 148, 22          # @2x：图标 96、间距 148（净距 52）、圆角 22
SVG = 'assets/skills.svg'
URL = {
    'xa': 'https://raw.githubusercontent.com/CVHub520/X-AnyLabeling/main/anylabeling/resources/images/icon.png',
    'wx': 'https://aka.doubaocdn.com/l/AZD1aFLme4',
    'keil': 'https://aka.doubaocdn.com/l/l6MtVqq6UX',
}

def fetch(key):
    with urllib.request.urlopen(URL[key], timeout=90) as r:
        return Image.open(io.BytesIO(r.read())).convert('RGBA')

s = open(SVG, encoding='utf-8').read()
old = Image.open(io.BytesIO(base64.b64decode(re.search(r'data:image/png;base64,([A-Za-z0-9+/=]+)', s).group(1)))).convert('RGBA')
tiles = [old.crop((i * P, 0, i * P + T, T)) for i in range(8)]

def rounded_square(fill='#242938'):
    im = Image.new('RGBA', (T, T), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle([0, 0, T - 1, T - 1], radius=R, fill=fill)
    return im

def on_dark(icon, size):
    icon = icon.copy()
    icon.thumbnail((size, size), Image.LANCZOS)
    out = rounded_square()
    out.alpha_composite(icon, ((T - icon.width) // 2, (T - icon.height) // 2))
    return out

# Docker：simple-icons 官方白鲸（本地栅格化后内嵌，避免 CI 里再处理 SVG）
tDocker = on_dark(Image.open(io.BytesIO(base64.b64decode(DOCKER_PNG))).convert('RGBA'), 86)

tXa = on_dark(fetch('xa'), 74)

wx = fetch('wx')
px = wx.load()
for y in range(wx.height):
    for x in range(wx.width):
        r, g, b, a = px[x, y]
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        px[x, y] = (r, g, b, int(a * max(0.0, min(1.0, (253 - lum) / 6))))
tWx = on_dark(wx.crop(wx.getbbox()), 84)

keil = fetch('keil').crop((14, 16, 254, 252)).resize((T, T), Image.LANCZOS)
mask = rounded_square('#ffffff')
keil.putalpha(Image.composite(keil.getchannel('A'), Image.new('L', (T, T), 0), mask.getchannel('A')))

order = [tiles[0], tiles[1], tiles[2], tDocker, tiles[3], tiles[4], tXa, tWx, tiles[5], tiles[6], keil, tiles[7]]
N = len(order)
half = N * P
strip = Image.new('RGBA', (half * 2, T), (0, 0, 0, 0))
for k in range(2):
    for i, t in enumerate(order):
        strip.alpha_composite(t, ((k * N + i) * P, 0))
buf = io.BytesIO()
strip.save(buf, 'PNG', optimize=True)
png = buf.getvalue()

disp, off = half, half // 2
s = re.sub(r'data:image/png;base64,[A-Za-z0-9+/=]+', 'data:image/png;base64,' + base64.b64encode(png).decode(), s)
s = re.sub(r'data-band="\d+"', 'data-band="%d"' % N, s)
s = re.sub(r'<image y="15" width="\d+" height="\d+"', '<image y="15" width="%d" height="48"' % disp, s)
s = re.sub(r'<animate attributeName="x"[^>]*/>', '<animate attributeName="x" values="0; -%d" dur="39s" repeatCount="indefinite"/>' % off, s)
open(SVG, 'w', encoding='utf-8').write(s)

rd = open('README.md', encoding='utf-8').read()
open('README.md', 'w', encoding='utf-8').write(re.sub(r'skills\.svg\?v=\d+', 'skills.svg?v=4', rd))

m = open('scripts/skills-motion.js', encoding='utf-8').read()
m = re.sub(r'const OFFSET = \d+;.*', 'const OFFSET = 888;                                        // 一轮位移 = 半张条宽（12 枚 x 74），正好无缝衔接，不要改', m)
m = re.sub(r'半张 = 8 枚图标（[^）]*）', '半张 = 12 枚图标（Python / Git / C++ / Docker / Linux / OpenCV / X-AnyLabeling / 微信开发者工具 / AE / PS / Keil / MaaFramework）', m)
m = m.replace('1184x48，实际是 2368x96 的 2 倍图', '1776x48，实际是 3552x96 的 2 倍图')
m = m.replace('OFFSET = 半张条宽（1184 / 2 = 592）', 'OFFSET = 半张条宽（1776 / 2 = 888）')
m = m.replace('再没有就默认 26 秒', '再没有就默认 39 秒').replace('process.env.SCROLL_DUR || 26', 'process.env.SCROLL_DUR || 39')
open('scripts/skills-motion.js', 'w', encoding='utf-8').write(m)
print('ok', disp, 'x48 offset', off, 'png', len(png), 'svg', len(s))
