import zlib
import struct
import math

def create_png(width, height, draw_func):
    # Prepare pixel buffer (RGBA)
    pixels = bytearray(width * height * 4)
    for y in range(height):
        for x in range(width):
            r, g, b, a = draw_func(x, y, width, height)
            idx = (y * width + x) * 4
            pixels[idx] = r
            pixels[idx+1] = g
            pixels[idx+2] = b
            pixels[idx+3] = a

    # Format scanlines with filter type 0
    raw_data = bytearray()
    for y in range(height):
        raw_data.append(0) # Filter type 0 (None)
        start = y * width * 4
        raw_data.extend(pixels[start:start + width * 4])

    compressed = zlib.compress(raw_data, 9)

    def make_chunk(chunk_type, data):
        length = len(data)
        crc = zlib.crc32(chunk_type + data) & 0xffffffff
        return struct.pack('>I', length) + chunk_type + data + struct.pack('>I', crc)

    # IHDR chunk
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0) # 8-bit RGBA
    ihdr_chunk = make_chunk(b'IHDR', ihdr_data)

    # IDAT chunk
    idat_chunk = make_chunk(b'IDAT', compressed)

    # IEND chunk
    iend_chunk = make_chunk(b'IEND', b'')

    return b'\x89PNG\r\n\x1a\n' + ihdr_chunk + idat_chunk + iend_chunk

# Test script execution
print("PNG generator ready")
