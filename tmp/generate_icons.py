import zlib
import struct
import math

def clamp(val, min_val=0, max_val=255):
    return max(min_val, min(max_val, int(val)))

def lerp(c1, c2, t):
    return (
        clamp(c1[0] + (c2[0] - c1[0]) * t),
        clamp(c1[1] + (c2[1] - c1[1]) * t),
        clamp(c1[2] + (c2[2] - c1[2]) * t),
        clamp(c1[3] + (c2[3] - c1[3]) * t) if len(c1) > 3 and len(c2) > 3 else 255
    )

def is_point_in_polygon(px, py, polygon):
    n = len(polygon)
    inside = False
    p1x, p1y = polygon[0]
    for i in range(n + 1):
        p2x, p2y = polygon[i % n]
        if py > min(p1y, p2y):
            if py <= max(p1y, p2y):
                if px <= max(p1x, p2x):
                    if p1y != p2y:
                        xinters = (py - p1y) * (p2x - p1x) / (p2y - p1y) + p1x
                    if p1x == p2x or px <= xinters:
                        inside = not inside
        p1x, p1y = p2x, p2y
    return inside

def dist_to_segment(px, py, x1, y1, x2, y2):
    dx = x2 - x1
    dy = y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(px - x1, py - y1)
    t = max(0, min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    proj_x = x1 + t * dx
    proj_y = y1 + t * dy
    return math.hypot(px - proj_x, py - proj_y)

def render_pixel(nx, ny):
    # Base background: #0F172A (15, 23, 42)
    bg = (15, 23, 42, 255)
    color = bg

    # Outer Container Box: x=6..94, y=6..94, rx=22
    # Check rounded rectangle
    rx, ry, rw, rh, r_corner = 6, 6, 88, 88, 22
    cx = nx * 100
    cy = ny * 100

    # Distance to rounded rect border
    # Inner border fill: #0F172A, stroke: #1E293B (30, 41, 59)
    # Check if point is inside rounded rect
    dx = max(abs(cx - 50) - (44 - r_corner), 0)
    dy = max(abs(cy - 50) - (44 - r_corner), 0)
    dist_outer = math.hypot(dx, dy) - r_corner

    if dist_outer <= 0:
        # Stroke check
        if dist_outer >= -2.0:
            stroke_alpha = clamp((dist_outer + 2.0) / 2.0 * 255)
            color = lerp((30, 41, 59, 255), (15, 23, 42, 255), stroke_alpha / 255.0)
        else:
            color = (15, 23, 42, 255)

    # 1. Stem: curve from (50, 50) to (38, 90) via (48, 76)
    # Sample points along quadratic bezier
    stem_dist = 999.0
    steps = 40
    prev_x, prev_y = 50.0, 50.0
    for i in range(1, steps + 1):
        t = i / float(steps)
        # Bezier: (1-t)^2 P0 + 2(1-t)t P1 + t^2 P2
        bx = (1 - t)**2 * 50.0 + 2 * (1 - t) * t * 48.0 + t**2 * 38.0
        by = (1 - t)**2 * 50.0 + 2 * (1 - t) * t * 76.0 + t**2 * 90.0
        d = dist_to_segment(cx, cy, prev_x, prev_y, bx, by)
        if d < stem_dist:
            stem_dist = d
        prev_x, prev_y = bx, by

    # Stem stroke width 5 -> radius 2.5
    if stem_dist <= 3.2:
        alpha = clamp((3.2 - stem_dist) / 1.2 * 255)
        stem_color = (16, 185, 129, 255) # #10B981
        color = lerp(color, stem_color, alpha / 255.0)

    # 2. Four Leaves (petals) centered around (50, 50)
    # Leaf 1: Top (50, 26) - Green gradient (#10B981 to #059669)
    # Leaf 2: Right (74, 50) - Blue gradient (#3B82F6 to #1D4ED8)
    # Leaf 3: Bottom (50, 74) - Emerald gradient (#34D399 to #10B981)
    # Leaf 4: Left (26, 50) - Light Blue gradient (#60A5FA to #2563EB)

    petals = [
        # (center_x, center_y, color_start, color_end)
        (50.0, 26.0, (16, 185, 129, 255), (5, 150, 105, 255)),    # Top
        (74.0, 50.0, (59, 130, 246, 255), (29, 78, 216, 255)),    # Right
        (50.0, 74.0, (52, 211, 153, 255), (16, 185, 129, 255)),   # Bottom
        (26.0, 50.0, (96, 165, 250, 255), (37, 99, 235, 255)),    # Left
    ]

    for px, py, col_start, col_end in petals:
        dist_petal = math.hypot(cx - px, cy - py)
        # Petal is heart/circle shape radius ~17.5
        if dist_petal <= 18.0:
            # Smooth edge antialiasing
            edge_alpha = 1.0
            if dist_petal >= 16.5:
                edge_alpha = max(0.0, (18.0 - dist_petal) / 1.5)

            # Gradient t based on position
            grad_t = clamp((cy - 10) / 80.0, 0.0, 1.0)
            petal_col = lerp(col_start, col_end, grad_t)
            color = lerp(color, petal_col, edge_alpha)

    # 3. Center Inventory Box (3D Isometric Cube)
    # Top face: (50,38) -> (62,44) -> (50,50) -> (38,44)
    top_poly = [(50, 38), (62, 44), (50, 50), (38, 44)]
    # Left face: (38,44) -> (50,50) -> (50,62) -> (38,56)
    left_poly = [(38, 44), (50, 50), (50, 62), (38, 56)]
    # Right face: (50,50) -> (62,44) -> (62,56) -> (50,62)
    right_poly = [(50, 50), (62, 44), (62, 56), (50, 62)]

    if is_point_in_polygon(cx, cy, top_poly):
        color = (255, 255, 255, 242) # White #FFFFFF 0.95 opacity
    elif is_point_in_polygon(cx, cy, left_poly):
        color = (203, 213, 225, 217) # #CBD5E1 0.85 opacity
    elif is_point_in_polygon(cx, cy, right_poly):
        color = (148, 163, 184, 242) # #94A3B8 0.95 opacity

    return color

def generate_png_file(filepath, size):
    pixels = bytearray(size * size * 4)
    for y in range(size):
        ny = y / float(size)
        for x in range(size):
            nx = x / float(size)
            r, g, b, a = render_pixel(nx, ny)
            idx = (y * size + x) * 4
            pixels[idx] = r
            pixels[idx+1] = g
            pixels[idx+2] = b
            pixels[idx+3] = a

    raw_data = bytearray()
    for y in range(size):
        raw_data.append(0) # Filter type 0
        start = y * size * 4
        raw_data.extend(pixels[start:start + size * 4])

    compressed = zlib.compress(raw_data, 9)

    def make_chunk(chunk_type, data):
        length = len(data)
        crc = zlib.crc32(chunk_type + data) & 0xffffffff
        return struct.pack('>I', length) + chunk_type + data + struct.pack('>I', crc)

    ihdr_data = struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)
    ihdr_chunk = make_chunk(b'IHDR', ihdr_data)
    idat_chunk = make_chunk(b'IDAT', compressed)
    iend_chunk = make_chunk(b'IEND', b'')

    png_bytes = b'\x89PNG\r\n\x1a\n' + ihdr_chunk + idat_chunk + iend_chunk

    with open(filepath, 'wb') as f:
        f.write(png_bytes)
    print(f"Saved {filepath} ({size}x{size})")

if __name__ == "__main__":
    generate_png_file("public/icon-192x192.png", 192)
    generate_png_file("public/icon-512x512.png", 512)
    print("Icons successfully generated!")
