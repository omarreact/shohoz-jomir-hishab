#!/usr/bin/env python3
"""Bounded, permission-gated Settlement XYZ export; no resampling."""
import argparse
import hashlib
import io
import json
import math
import socket
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

HOST = "tiles.settlement.gov.bd"
BASE = "https://" + HOST + "/Orthophoto"
HALF = 20037508.342789244
MAX_TILES = 1024
MAX_PIXELS = 100_000_000
MAX_BYTES = 4 * 1024 * 1024

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

OPENER = urllib.request.build_opener(NoRedirect())

def get_tile(z, x, y):
    url = f"{BASE}/{z}/{x}/{y}"
    req = urllib.request.Request(url, headers={"User-Agent": "LandBD-Orthophoto/1.0"})
    with OPENER.open(req, timeout=20) as response:
        if response.status != 200 or not response.headers.get_content_type().startswith("image/"):
            raise ValueError("Not an image response: " + url)
        data = response.read(MAX_BYTES + 1)
        if not data or len(data) > MAX_BYTES:
            raise ValueError("Invalid tile size: " + url)
    return url, data

def bounds_to_tiles(west, south, east, north, zoom):
    if not (all(math.isfinite(v) for v in (west, south, east, north))
            and -180 <= west < east <= 180
            and -85.05112878 <= south < north <= 85.05112878
            and 15 <= zoom <= 22):
        raise ValueError("Invalid WGS84 bounds or zoom")
    n = 2 ** zoom
    def x(lon):
        return (lon + 180) / 360 * n
    def y(lat):
        return (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    def clamp(i):
        return max(0, min(n - 1, i))
    return (clamp(math.floor(x(west))), clamp(math.floor(y(north))),
            clamp(math.ceil(x(east)) - 1), clamp(math.ceil(y(south)) - 1))

def probe():
    for host in ("settlement.gov.bd", HOST):
        try:
            ips = sorted({a[4][0] for a in socket.getaddrinfo(host, 443)})
            print(f"DNS {host}: {', '.join(ips)}", flush=True)
        except OSError as exc:
            print(f"DNS {host}: FAILED ({exc})", flush=True)
            raise
    # One user-reported tile only; no bulk probing or download artifact.
    url, data = get_tile(15, 24619, 14149)
    from PIL import Image
    with Image.open(io.BytesIO(data)) as image:
        image.verify()
    with Image.open(io.BytesIO(data)) as image:
        print(f"HTTP image: {url}, {image.format}, {image.size}, {len(data)} bytes")
    print("Sample only. Layer identity, native zoom and coverage remain unverified.")

def export(args):
    from PIL import Image
    if not args.authorized:
        raise ValueError("Explicit source download/reuse permission required")
    w,s,e,n = args.bounds
    x0,y0,x1,y1 = bounds_to_tiles(w,s,e,n,args.zoom)
    columns, rows = x1-x0+1, y1-y0+1
    total = columns*rows
    if total > MAX_TILES:
        raise ValueError(f"{total} tiles exceed the {MAX_TILES} tile per-run budget; use approved offline pipeline.")
    out = Path("orthophoto-output")
    out.mkdir(exist_ok=False)
    mosaic = None
    inventory = []
    size = 0
    for y in range(y0, y1+1):
        for x in range(x0, x1+1):
            url,data = get_tile(args.zoom,x,y)
            with Image.open(io.BytesIO(data)) as im:
                if im.width != im.height or im.width not in (256,512):
                    raise ValueError("Unexpected tile dimensions")
                if mosaic is None:
                    size = im.width
                    if columns*rows*size*size > MAX_PIXELS:
                        raise ValueError("PNG pixel budget exceeded; use approved offline pipeline")
                    mosaic = Image.new("RGBA",(columns*size,rows*size))
                if im.size != (size,size):
                    raise ValueError("Inconsistent tile dimensions")
                mosaic.paste(im.convert("RGBA"),((x-x0)*size,(y-y0)*size))
                suffix = {"PNG":"png","JPEG":"jpg","WEBP":"webp"}.get(im.format)
                if suffix is None:
                    raise ValueError("Unexpected raster format")
            path = out/"original_tiles"/str(args.zoom)/str(x)/f"{y}.{suffix}"
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(data)
            inventory.append({"x":x,"y":y,"z":args.zoom,"url":url,"sha256":hashlib.sha256(data).hexdigest()})
            print(f"Tiles: {len(inventory)}/{total}",flush=True)
            if len(inventory)<total:
                time.sleep(1)
    if mosaic is None or len(inventory)!=total:
        raise RuntimeError("Incomplete tile mosaic")
    span = 2*HALF/(2**args.zoom)
    pixel = span/size
    left,top = -HALF+x0*span, HALF-y0*span
    right,bottom = left+columns*span,top-rows*span
    def lon(v): return v/HALF*180
    def lat(v): return math.degrees(math.atan(math.sinh(v/HALF*math.pi)))
    stem = out/"Orthophoto"
    mosaic.save(stem.with_suffix(".png"))
    stem.with_suffix(".pgw").write_text("\n".join(map(str,[pixel,0,0,-pixel,left+pixel/2,top-pixel/2]))+"\n")
    metadata={"source":BASE,"zoom":args.zoom,"native_resolution_verified":False,
              "crs":"EPSG:3857 (assumed XYZ)","requested_bounds_wgs84":args.bounds,
              "extent_epsg3857":[left,bottom,right,top],
              "extent_wgs84":[lon(left),lat(bottom),lon(right),lat(top)],
              "pixel_size":pixel,"dimensions":list(mosaic.size),
              "created_utc":datetime.now(timezone.utc).isoformat(),
              "coverage":"Rectangular tile extent; mouza boundary and nonblank coverage not verified",
              "tiles":inventory}
    stem.with_suffix(".json").write_text(json.dumps(metadata,indent=2))
    print("Completed all requested tiles; native zoom and mouza completeness not established.")

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--probe",action="store_true")
    parser.add_argument("--authorized",action="store_true")
    parser.add_argument("--bounds",type=float,nargs=4)
    parser.add_argument("--zoom",type=int,default=22)
    args=parser.parse_args()
    if args.probe:
        probe()
    elif args.bounds:
        export(args)
    else:
        parser.error("Supply --probe or --bounds WEST SOUTH EAST NORTH")
