"""Package an edited, silent screen recording and extract its README media."""
import argparse
import math
from pathlib import Path
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("capture", type=Path, help="Reviewed recording with any long waits already trimmed")
parser.add_argument("--poster", type=float, required=True, help="Seconds to the split view")
parser.add_argument("--output", type=Path, required=True, help="Staging directory for review")
args = parser.parse_args()
if not math.isfinite(args.poster) or args.poster < 0:
    parser.error("Provide a nonnegative poster time in seconds")
args.output.mkdir(parents=True, exist_ok=True)


def encode(*options):
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *options], check=True)


with tempfile.TemporaryDirectory(dir=args.output) as staging:
    root = Path(staging)
    movie = root / "lester-walkthrough.mp4"
    encode("-i", args.capture, "-map", "0:v:0", "-an", "-map_metadata", "-1",
           "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
           "-pix_fmt", "yuv420p", "-movflags", "+faststart", movie)
    poster = root / "lester-walkthrough.png"
    encode("-ss", str(args.poster), "-i", movie, "-frames:v", "1", poster)
    if not poster.is_file():
        parser.error("The poster time is beyond the end of the recording")
    encode("-i", poster, "-frames:v", "1", "-c:v", "libwebp", "-lossless", "1",
           root / "workspace-preview.webp")
    # Generate the palette separately so the entire recording needn't sit in RAM.
    scale = "fps=10,scale=960:-2:flags=lanczos"
    palette = root / "palette.png"
    encode("-i", movie, "-vf", scale + ",palettegen=max_colors=160", palette)
    encode("-i", movie, "-i", palette, "-filter_complex",
           f"[0:v]{scale}[v];[v][1:v]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
           "-loop", "0", root / "lester-walkthrough.gif")
    for asset in root.iterdir():
        if asset != palette:
            asset.replace(args.output / asset.name)
