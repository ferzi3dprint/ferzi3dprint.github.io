import math
LIME, INK, PAPER = "#C6FF3D", "#0B0B0C", "#F4F4F1"
S, H = 21, 100          # vonalvastagság, betűmagasság
GAP = 4.5               # „rétegvágás” vastagsága
def rect(x, y, w, h): return f"M{x} {y}h{w}v{h}h{-w}Z"
def letter_F(x):
    return [rect(x, 0, S, H), rect(x, 0, 66, S), rect(x, 40, 54, S)], 66
def letter_E(x):
    return [rect(x, 0, S, H), rect(x, 0, 66, S), rect(x, 40, 56, S), rect(x, H - S, 66, S)], 66
def letter_R(x):
    # szár + felső ív (félkör) + láb
    r = 30.5; cx = x + 46; cy = r
    bowl = (f"M{x} 0H{cx}A{r} {r} 0 0 1 {cx} {2*r}H{x+S+10}L{x+76} {H}H{x+76-24}L{x+S+2} {2*r + 0}"
            f"Z")
    outer = f"M{x} 0H{cx}A{r} {r} 0 0 1 {cx} {2*r}H{x}Z"
    inner_r = r - S
    inner = f"M{x+S} {S}H{cx}A{inner_r} {inner_r} 0 0 1 {cx} {2*r - S}H{x+S}Z"
    leg = f"M{x+32} {2*r - S}L{x+55} {2*r - S}L{x+78} {H}L{x+55} {H}Z"
    return [rect(x, 0, S, H), outer + inner, leg], 78
def letter_Z(x):
    w = 72
    diag = f"M{x+w-S*1.25} {S}L{x+w} {S}L{x+S*1.25} {H-S}L{x} {H-S}Z"
    return [rect(x, 0, w, S), diag, rect(x, H - S, w, S)], w
def letter_I(x):
    return [rect(x, 0, S, H)], S
def word(text="FERZI", track=14):
    fns = {"F": letter_F, "E": letter_E, "R": letter_R, "Z": letter_Z, "I": letter_I}
    x, paths = 0, []
    for ch in text:
        p, w = fns[ch](x); paths += p; x += w + track
    return paths, x - track

def mark(face, accent, n=5):
    top = "50,4 90,27 50,50 10,27"; left = "10,27 50,50 50,96 10,73"; right = "50,50 90,27 90,73 50,96"
    h = 46 / (2 * n); L, R = [], []
    for i in range(n):
        y = 27 + 2 * i * h
        L.append(f'<polygon points="10,{y:.2f} 50,{y+23:.2f} 50,{y+23+h:.2f} 10,{y+h:.2f}"/>')
        R.append(f'<polygon points="50,{y+23:.2f} 90,{y:.2f} 90,{y+h:.2f} 50,{y+23+h:.2f}"/>')
    return (f'<polygon points="{top}" fill="{accent}"/>'
            f'<clipPath id="cl"><polygon points="{left}"/></clipPath><clipPath id="cr"><polygon points="{right}"/></clipPath>'
            f'<g clip-path="url(#cl)" fill="{face}">{"".join(L)}</g><g clip-path="url(#cr)" fill="{face}" opacity=".6">{"".join(R)}</g>')

def wordmark(color, cuts=True):
    paths, w = word()
    d = "".join(f'<path d="{p}" fill-rule="evenodd"/>' for p in paths)
    mask = ""
    if cuts:  # két vékony vízszintes „rétegvágás” a betűkön át
        mask = (f'<mask id="lc"><rect x="-5" y="-5" width="{w+10}" height="{H+10}" fill="#fff"/>'
                f'<rect x="-5" y="{H*0.70}" width="{w+10}" height="{GAP}" fill="#000"/></mask>')
    return mask, f'<g fill="{color}" {"mask=\"url(#lc)\"" if cuts else ""}>{d}</g>', w

def three_d():
    # „3” két egymás alatti nyitott tálból, „D” szár + félkör – vonalvastagság 22
    t = 22
    three = (f'<path d="M0 0H60A25 25 0 0 1 60 50H22V{50-t+0}" fill="none"/>')
    p = []
    p.append(rect(0, 0, 58, t)); p.append(rect(18, 39, 40, t)); p.append(rect(0, 100 - t, 58, t))
    p.append(rect(58 - t + 4, 0, t, 100))
    dx = 76
    d_outer = f"M{dx} 0H{dx+50}A50 50 0 0 1 {dx+50} 100H{dx}Z"
    d_inner = f"M{dx+t} {t}H{dx+50}A{50-t} {50-t} 0 0 1 {dx+50} {100-t}H{dx+t}Z"
    return "".join(f'<path d="{x}"/>' for x in p) + f'<path d="{d_outer}{d_inner}" fill-rule="evenodd"/>'
THREE_D = three_d()

def lockup(color, accent, cuts=True):
    mask, wpath, w = wordmark(color, cuts)
    s = 0.6; tx = 116; ty = 50 - H * s / 2
    tagx = tx + w * s + 12
    th = 30
    tag = (f'<g transform="translate({tagx:.1f},{ty + H*s - th:.1f})"><rect width="42" height="{th}" rx="7" fill="{accent}"/>'
           f'<g transform="translate(8,7) scale(0.16)" fill="{INK}">{THREE_D}</g></g>')
    W = tagx + 42 + 4
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -2 {W+4:.0f} 104" role="img" aria-label="Ferzi 3D">'
            f'<defs>{mask}</defs>{mark(color, accent)}<g transform="translate({tx},{ty:.1f}) scale({s})">{wpath}</g>{tag}</svg>')

def icon(bg=INK, face=PAPER, accent=LIME):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 132 132"><rect x="-16" y="-16" width="132" height="132" rx="30" fill="{bg}"/>{mark(face, accent)}</svg>'

# fekete-fehér arculat: fehér tető („aktuális réteg”), szürke rétegcsíkok
GREY = "#9C9C96"
def lockup_bw(word_color, face, top, tag_bg):
    svg = lockup(word_color, tag_bg)
    return svg.replace(mark(word_color, tag_bg), mark(face, top))
open("logo-dark.svg", "w").write(lockup_bw(PAPER, GREY, "#FFFFFF", "#FFFFFF"))
open("logo-light.svg", "w").write(lockup_bw(INK, "#6A6A65", INK, INK).replace(f'fill="{INK}">' + THREE_D, f'fill="#FFFFFF">' + THREE_D))
open("mark.svg", "w").write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{mark(GREY, "#FFFFFF")}</svg>')
open("icon.svg", "w").write(icon(INK, GREY, "#FFFFFF"))
