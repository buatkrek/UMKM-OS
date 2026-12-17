#!/usr/bin/env python3
"""Generate UMKM OS PNG app icons from the original SVG geometry (no third-party libraries).

Usage: python3 scripts/make-icons.py
Writes frontend/assets/icon-512.png, icon-192.png, apple-touch-icon.png.
The shapes match frontend/assets/app-icon.svg (viewBox 0 0 512 512).
"""
import math
import os
import struct
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "frontend", "assets")

BG = (15, 81, 61)
CREAM = (247, 244, 236)
AMBER = (240, 195, 106)

# Segments in 512-unit space: (x1, y1, x2, y2, half_width, color, corner_radius_join)
def build_shapes():
    w = 13.5
    shapes = []
    cream = CREAM
    amber = AMBER
    # Ledger outline (top, right, bottom, left) with rounded corners drawn as joins.
    segs = [
        (160, 112, 348, 112), (348, 112, 392, 156), (392, 156, 392, 394),
        (392, 394, 204, 394), (204, 394, 160, 350), (160, 350, 160, 112),
        # Inner page line with its small corner.
        (160, 356, 204, 312), (204, 312, 392, 312),
    ]
    for s in segs:
        shapes.append((*s, w, cream))
    for s in [(236, 268, 236, 224), (284, 268, 284, 192), (332, 268, 332, 216)]:
        shapes.append((*s, w, amber))
    return shapes


def rounded_rect(x, y, size, radius):
    cx, cy = x - size / 2, y - size / 2
    qx, qy = abs(cx) - (size / 2 - radius), abs(cy) - (size / 2 - radius)
    d = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - radius
    return d <= 0


def seg_dist(px, py, x1, y1, x2, y2):
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(px - x1, py - y1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))


def render(size, ss=3):
    shapes = build_shapes()
    scale = 512 / size
    px = bytearray()
    for j in range(size):
        px.append(0)
        for i in range(size):
            r = g = b = 0
            for sy in range(ss):
                for sx in range(ss):
                    x = (i + (sx + 0.5) / ss) * scale
                    y = (j + (sy + 0.5) / ss) * scale
                    if rounded_rect(x, y, 512, 112):
                        c = BG
                        for (x1, y1, x2, y2, hw, col) in shapes:
                            if seg_dist(x, y, x1, y1, x2, y2) <= hw:
                                c = col
                        r += c[0]
                        g += c[1]
                        b += c[2]
            n = ss * ss
            px.append(r // n)
            px.append(g // n)
            px.append(b // n)
    return bytes(px)


def write_png(path, size, rgb):
    raw = bytearray()
    stride = size * 3
    for y in range(size):
        raw.append(0)
        raw.extend(rgb[y * stride:(y + 1) * stride])

    def chunk(kind, data):
        c = struct.pack(">I", len(data)) + kind + data
        return c + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, size in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)]:
        write_png(os.path.join(OUT, name), size, render(size))
        print("wrote", os.path.join("frontend", "assets", name))


if __name__ == "__main__":
    main()
