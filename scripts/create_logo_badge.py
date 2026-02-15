#!/usr/bin/env python3
"""
Create a Zcash logo badge optimized for compositing onto comic-book style avatars.
The badge is a golden circle with a white Zcash Z symbol, with a thin white border,
matching the style seen in the user's correct avatar examples.
"""

from PIL import Image, ImageDraw, ImageFont
import math

def create_zcash_badge(size=200):
    """Create a Zcash badge at the specified size with transparent background."""
    # Create transparent canvas
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    center = size // 2
    radius = size // 2 - 4  # Leave small margin
    
    # Draw white outer ring (thin border like in the comic style)
    draw.ellipse(
        [center - radius, center - radius, center + radius, center + radius],
        fill=(255, 255, 255, 255),
        outline=(255, 255, 255, 255)
    )
    
    # Draw golden circle (slightly smaller)
    inner_radius = radius - 4
    draw.ellipse(
        [center - inner_radius, center - inner_radius, 
         center + inner_radius, center + inner_radius],
        fill=(244, 183, 40, 255),  # Zcash gold #F4B728
        outline=(244, 183, 40, 255)
    )
    
    # Draw the Z symbol with horizontal crossbar
    # The Zcash Z is basically: top bar, diagonal, bottom bar, with a horizontal line through center
    z_margin = int(size * 0.28)
    z_left = z_margin
    z_right = size - z_margin
    z_top = z_margin
    z_bottom = size - z_margin
    z_mid = center
    bar_height = int(size * 0.07)
    
    # White color for the Z
    white = (255, 255, 255, 255)
    
    # Top horizontal bar
    draw.rectangle([z_left, z_top, z_right, z_top + bar_height], fill=white)
    
    # Top serif (small vertical bar at right end of top bar)
    serif_w = int(size * 0.07)
    draw.rectangle([z_right - serif_w, z_top - int(bar_height * 0.7), z_right, z_top], fill=white)
    
    # Bottom horizontal bar
    draw.rectangle([z_left, z_bottom - bar_height, z_right, z_bottom], fill=white)
    
    # Bottom serif (small vertical bar at left end of bottom bar)
    draw.rectangle([z_left, z_bottom, z_left + serif_w, z_bottom + int(bar_height * 0.7)], fill=white)
    
    # Diagonal line (from top-right to bottom-left)
    diag_width = int(size * 0.09)
    # Draw as polygon for clean diagonal
    draw.polygon([
        (z_right, z_top + bar_height),
        (z_right - diag_width, z_top + bar_height),
        (z_left, z_bottom - bar_height),
        (z_left + diag_width, z_bottom - bar_height),
    ], fill=white)
    
    # Horizontal crossbar through the center of the Z
    crossbar_h = int(size * 0.06)
    crossbar_margin = int(size * 0.22)
    draw.rectangle([
        crossbar_margin, z_mid - crossbar_h // 2,
        size - crossbar_margin, z_mid + crossbar_h // 2
    ], fill=white)
    
    return img


def create_zcash_badge_from_reference(size=200):
    """
    Create the badge by using the official Zcash logo image and processing it.
    This ensures pixel-perfect accuracy.
    """
    # Load the official Zcash logo
    ref_path = "/home/ubuntu/upload/search_images/yAYXrNiq8DGp.png"
    ref = Image.open(ref_path).convert('RGBA')
    
    # The reference image has a golden circle on white background
    # We need to extract just the golden circle with the Z
    
    # Crop to the circle area (the logo is centered)
    w, h = ref.size
    # Find the bounding box of non-white pixels
    pixels = ref.load()
    min_x, min_y, max_x, max_y = w, h, 0, 0
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            # Check if pixel is not white (part of the golden circle)
            if r < 240 or g < 240 or b < 240:
                min_x = min(min_x, x)
                min_y = min(min_y, y)
                max_x = max(max_x, x)
                max_y = max(max_y, y)
    
    # Add small padding
    pad = 5
    min_x = max(0, min_x - pad)
    min_y = max(0, min_y - pad)
    max_x = min(w, max_x + pad)
    max_y = min(h, max_y + pad)
    
    # Crop the logo
    logo = ref.crop((min_x, min_y, max_x, max_y))
    
    # Make white pixels transparent
    logo_data = logo.load()
    for y in range(logo.height):
        for x in range(logo.width):
            r, g, b, a = logo_data[x, y]
            if r > 240 and g > 240 and b > 240:
                logo_data[x, y] = (r, g, b, 0)  # Make transparent
    
    # Resize to target size
    logo = logo.resize((size, size), Image.LANCZOS)
    
    # Add white border ring
    final = Image.new('RGBA', (size + 8, size + 8), (0, 0, 0, 0))
    draw = ImageDraw.Draw(final)
    
    # Draw white circle border
    border_size = 3
    draw.ellipse(
        [0, 0, size + 7, size + 7],
        fill=None,
        outline=(255, 255, 255, 230),
        width=border_size
    )
    
    # Paste logo centered
    final.paste(logo, (4, 4), logo)
    
    return final


if __name__ == "__main__":
    # Create both versions
    
    # Version 1: Programmatically drawn (guaranteed clean)
    badge_drawn = create_zcash_badge(200)
    badge_drawn.save("/home/ubuntu/zcash-pfp-generator/client/public/zcash-badge-drawn.png")
    print("Saved drawn badge: zcash-badge-drawn.png")
    
    # Version 2: From official reference (pixel-perfect logo shape)
    badge_ref = create_zcash_badge_from_reference(200)
    badge_ref.save("/home/ubuntu/zcash-pfp-generator/client/public/zcash-badge-ref.png")
    print("Saved reference badge: zcash-badge-ref.png")
    
    # Also save larger versions for the server-side composite
    badge_drawn_lg = create_zcash_badge(400)
    badge_drawn_lg.save("/home/ubuntu/zcash-pfp-generator/server/assets/zcash-badge-400.png")
    
    badge_ref_lg = create_zcash_badge_from_reference(400)
    badge_ref_lg.save("/home/ubuntu/zcash-pfp-generator/server/assets/zcash-badge-ref-400.png")
    
    print("Saved large badges for server composite")
    print("Done!")
