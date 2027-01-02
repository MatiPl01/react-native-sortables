"""Check a recorded travel/* case. Decode frames, measure the red fixture and report gaps.

Usage: python3 analyze_travel.py recording.mp4 run.jsonl travel/standard --width 402
Use the display width in logical pixels, with an uncropped portrait recording.
"""

import argparse
import json
from pathlib import Path
import subprocess


def frames(path, width):
    # Restrict the search to the test area, excluding the clock and gestures bar.
    height = 490
    command = [
        "ffmpeg", "-loglevel", "error", "-threads", "1", "-i", str(path),
        "-filter_threads", "1", "-vf",
        f"scale={width}:-2:flags=area,crop={width}:{height}:0:60",
        "-fps_mode", "passthrough", "-enc_time_base", "1:1000000",
        "-pix_fmt", "rgb24", "-f", "rawvideo", "-"
    ]
    with subprocess.Popen(command, stdout=subprocess.PIPE) as process:
        size = width * height * 3
        while True:
            frame = process.stdout.read(size)
            if not frame:
                break
            if len(frame) != size:
                raise RuntimeError("partial recording frame")
            # Sample different columns on each scanline.
            points = []
            for row in range(height):
                start = 3 * (row * width + row % 7)
                for pos in range(start, 3 * (row + 1) * width, 21):
                    if (145 < frame[pos] < 227 and frame[pos + 1] < 55
                            and 24 < frame[pos + 2] < 105):
                        points.append(((pos // 3) % width, row + 60))
            if len(points) < 70:
                yield None
            else:
                x, y = zip(*points)
                yield [min(x), min(y), max(x) - min(x) + 1, max(y) - min(y) + 1]
        if process.wait():
            raise RuntimeError("ffmpeg failed")


def analyze(boxes, origin, tolerance=3):
    a, b = origin["a"], origin["b"]
    dx, dy = b["x"] - a["x"], b["y"] - a["y"]
    start = next(i for i, box in enumerate(boxes) if box)
    last = max(i for i, box in enumerate(boxes) if box)
    x0, y0, width, height = boxes[start]
    errors, arrivals = [], []
    if abs(width - a["width"]) > tolerance or abs(height - a["height"]) > tolerance:
        errors.append([start, "bad fixture size", width, height])
    pos = 0
    for i in range(start, last + 1):
        box = boxes[i]
        if not box:
            errors.append([i, "missing"])
            continue
        x, y, w, h = box
        x = (x - x0) * (1 if dx > 0 else -1)
        y -= y0
        if abs(width - w) > tolerance or abs(height - h) > tolerance:
            errors.append([i, "size or duplication", w, h])
        if not (-tolerance <= x <= abs(dx) + tolerance and -tolerance <= y <= dy + tolerance):
            errors.append([i, "outside segment", x, y])
        if abs(y - x * dy / abs(dx)) > tolerance:
            errors.append([i, "off path", x, y])
        progress = abs(dx) - x if len(arrivals) % 2 else x
        if progress + tolerance < pos:
            errors.append([i, "reversal", pos, progress])
        pos = max(pos, progress)
        if pos >= abs(dx) - tolerance:
            arrivals.append(i)
            pos = 0
    if len(arrivals) != origin["n"]:
        errors.append([last, "wrong traversal count", len(arrivals), origin["n"]])
    return dict(observed=last-start+1, skipped=[start, len(boxes)-last-1],
                arrivals=arrivals, flags=errors)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("run", type=Path)
    parser.add_argument("case")
    parser.add_argument("--width", type=int, required=True)
    args = parser.parse_args()
    records = (json.loads(row) for row in args.run.read_text().splitlines())
    origin = next(r for r in records if r["type"] == "origin" and r["case"] == args.case)
    boxes = list(frames(args.video, args.width))
    result = analyze(boxes, origin)
    args.video.with_suffix(".positions.json").write_text(json.dumps({**result, "boxes": boxes}))
    print(json.dumps({**result, "flags": result["flags"][:10], "totalFlags":len(result["flags"])}))
    if result["flags"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
