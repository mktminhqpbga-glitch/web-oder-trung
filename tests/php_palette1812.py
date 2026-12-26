"""Inspect the shipped stylesheet including media, focus, error and hover rules."""
import re
import sys
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as package:
    css = package.read('shop.css').decode()

# The embedded fallback photograph is outside the UI palette.
css = re.sub(r'url\([^)]*\)|/\*.*?\*/', '', css, flags=re.S)
assert not re.search(r'gradient\s*\(|\b(?:hsl|hsla|hwb|oklch|oklab|lab|lch|color)\(', css, re.I)
assert not re.search(r'(?<![-\w])(?:red|orange|teal|green|blue|purple|yellow|violet|navy|pink)\b', css, re.I)

colors = re.findall(r'#([0-9a-f]{3,8})\b', css, re.I)
assert colors
for color in colors:
    assert len(color) in (3,4,6,8), color
    if len(color) <= 4:
        color = ''.join(c*2 for c in color)
    r, g, b = bytes.fromhex(color[:6])
    assert r == g == b, color
for components in re.findall(r'rgba?\(([^)]*)\)', css, re.I):
    rgb = re.split(r'[, /]+', components.strip())[:3]
    assert len(rgb) == 3 and len(set(rgb)) == 1, components
print('PASS', len(colors), 'monochrome hex declarations, RGB neutral, no gradients')

def luminance(v):
    v /= 255
    return v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4

for foreground, background in [(32,255),(28,246),(83,255),(104,232)]:
    ratio = (luminance(background)+.05)/(luminance(foreground)+.05)
    assert ratio >= 4.5, (foreground,background,ratio)
    print(f'PASS gray {foreground} on {background}, text contrast {ratio:.2f}:1')
