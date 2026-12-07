"""Package the public SPA workspace using only repository-owned release files."""
import argparse
import re
import shutil
from pathlib import Path

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
parser.add_argument("--source-commit", help="Full commit hash of the source revision")
args = parser.parse_args()
if args.source_commit and not re.fullmatch(r"[0-9a-f]{40}", args.source_commit):
    parser.error("--source-commit requires a full Git SHA")
if args.output.exists() and (not args.output.is_dir() or any(args.output.iterdir())):
    parser.error("Choose a new or empty output directory")
shutil.copytree(root / "site", args.output, dirs_exist_ok=True)
for name in ("NOTICE", "LICENSE"):
    shutil.copy2(root / name, args.output / name)
if args.source_commit:
    source = 'https://github.com/Shuaijun-LIU/SPA-platform'
    for page in args.output.glob("*.html"):
        html = page.read_text(encoding="utf-8")
        page.write_text(html.replace(f'href="{source}"', f'href="{source}/tree/{args.source_commit}"'), encoding="utf-8")
