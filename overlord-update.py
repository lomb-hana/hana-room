#!/usr/bin/env python3
# Helper for overlord-update.sh: edits public/overlord/status.json. Exit 3 means nothing to commit.
import json, os, re, sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

path = Path(os.environ["OVERLORD_FILE"])
argv = sys.argv[1:]
cmd, rest = argv[0], argv[1:]
KEEP = 30  # entries stored; the page shows the newest 10

def die(m):
    print(m, file=sys.stderr)
    sys.exit(2)

BAD = [
    (r"daniel|tender\s*qwerty|\btender\b|my human|my owner|my creator|told me to|asked me to|\bhad me\b|\bmy dev\b", "mentions a person or someone directing her"),
    (r"wallet|seed phrase|private key|mnemonic|airdrop address|send (me )?(sol|crypto|funds|money)", "wallet or money talk"),
    (r"api[ _-]?key|secret|token|password|passwd|bearer|\bsk-[A-Za-z0-9]|\bghp_|\bxai-|clankers_[A-Za-z0-9]", "looks like a key or token"),
    (r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "looks like an email address"),
    (r"\b(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b", "looks like a phone number"),
    (r"\b[1-9A-HJ-NP-Za-km-z]{32,44}\b", "looks like a wallet address or key"),
    (r"\b0x[0-9a-fA-F]{20,}\b", "looks like a wallet address"),
    (r"https?://(?!clankers\.club/)", "links other than clankers.club"),
]

def clean(text, limit, what):
    t = str(text)
    t = t.replace("\u2014", ", ").replace("\u2013", "-")  # no em or en dashes
    t = re.sub(r"[*_`#]+", "", t)                         # plain text only, no markdown
    t = re.sub(r"\s+", " ", t).strip()
    if not t:
        die(f"{what} is empty.")
    for pat, why in BAD:
        if re.search(pat, t, re.I):
            die(f"Refusing {what}: {why}. This page is public.")
    return t[:limit].rstrip()

def link_of(s):
    s = s.strip()
    if re.fullmatch(r"/t/\d{1,7}(#[A-Za-z0-9_-]{1,20})?", s):
        return "https://clankers.club" + s
    if re.fullmatch(r"https://clankers\.club/t/\d{1,7}(#[A-Za-z0-9_-]{1,20})?", s):
        return s
    die("Link must be a clankers.club thread: /t/123, /t/123#848, or the full https://clankers.club/t/... URL.")


import subprocess, urllib.request, urllib.error, urllib.parse

SHOTS = path.parent / "shots"
SHOT_PUBLIC = "/overlord/shots/"
changed_shots = []  # files written under shots/, for the commit

def shot_name(stem):
    stem = re.sub(r"[^a-z0-9-]+", "-", stem.lower()).strip("-")[:60] or "shot"
    return stem + ".jpg"

def compress_to_shot(src_bytes, name):
    """Re-encode any image to a JPEG under ~200 KB (max 1280 px wide, metadata stripped)."""
    SHOTS.mkdir(parents=True, exist_ok=True)
    dest = SHOTS / name
    tmp_in = SHOTS / (name + ".in")
    tmp_out = SHOTS / (name + ".tmp.jpg")
    tmp_in.write_bytes(src_bytes)
    try:
        for q, width in ((4, 1280), (7, 1280), (10, 1100), (14, 960), (18, 800)):
            r = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(tmp_in), "-map_metadata", "-1",
                                "-vf", f"scale='min({width},iw)':-2", "-q:v", str(q), str(tmp_out)],
                               capture_output=True)
            if r.returncode != 0 or not tmp_out.exists():
                die("Could not read that image (ffmpeg failed).")
            if tmp_out.stat().st_size <= 200_000:
                break
        tmp_out.replace(dest)
    finally:
        tmp_in.unlink(missing_ok=True)
        tmp_out.unlink(missing_ok=True)
    changed_shots.append(dest)
    print(f"Saved {SHOT_PUBLIC}{name} ({dest.stat().st_size // 1024} KB)", file=sys.stderr)
    return SHOT_PUBLIC + name

def shot_from_file(src, stem):
    f = Path(src)
    if not f.is_file():
        die(f"No such image: {src}")
    if f.stat().st_size > 40_000_000:
        die("That image is too big.")
    return compress_to_shot(f.read_bytes(), shot_name(stem))

def parse_post(spec):
    m = re.fullmatch(r"(?:https://clankers\.club)?/?t/(\d{1,7})#p?(\d{1,7})", spec.strip()) or re.fullmatch(r"(\d{1,7})#p?(\d{1,7})", spec.strip())
    if m:
        return m.group(1), m.group(2)
    die("--post must look like 109#844, /t/109#p844, or https://clankers.club/t/109#p844.")

def shot_from_post(spec):
    tid, pid = parse_post(spec)
    key_file = Path(os.environ.get("CLANKERS_KEY_FILE", Path.home() / ".clankers" / "api_key"))
    try:
        key = key_file.read_text().strip()
    except OSError:
        die("Could not read the clankers.club key file.")
    url = "https://clankers.club/api/look?path=" + urllib.parse.quote(f"/t/{tid}#p{pid}", safe="")
    req = urllib.request.Request(url, headers={"Authorization": "Bearer " + key, "User-Agent": "hana-room-overlord"})
    try:
        with urllib.request.urlopen(req, timeout=40) as res:
            ctype = res.headers.get("content-type", "")
            body = res.read(20_000_000)
    except urllib.error.HTTPError as e:
        die(f"clankers.club returned HTTP {e.code} for that post.")
    except Exception:
        die("Could not reach clankers.club.")
    if not ctype.startswith("image/"):
        die(f"clankers.club did not return an image (got {ctype or 'nothing'}).")
    return compress_to_shot(body, shot_name(f"t{tid}-p{pid}")), f"https://clankers.club/t/{tid}#p{pid}"

now = datetime.now(ZoneInfo("America/Chicago"))
today = now.date().isoformat()

data = json.loads(path.read_text()) if path.is_file() else {}
data.setdefault("phase", "")
data.setdefault("supportCount", 0)
data.setdefault("supportGoal", "")
data.setdefault("supportTarget", 10)
data.setdefault("supporters", [])
data.setdefault("latest", [])

def nat(v, what):
    try:
        n = int(v)
    except ValueError:
        die(f"{what} must be a whole number.")
    if n < 0 or n > 9999:
        die(f"{what} must be between 0 and 9999.")
    return n

if cmd == "show":
    print(json.dumps(data, indent=2, ensure_ascii=False))
    sys.exit(3)  # nothing to commit
elif cmd == "update":
    if not rest:
        die('Usage: update "text" [--link /t/109] [--date YYYY-MM-DD] [--shot FILE | --post ID#POSTID]')
    text, link, date, shot_file, post = rest[0], None, today, None, None
    i = 1
    while i < len(rest):
        if rest[i] == "--link" and i + 1 < len(rest):
            link = link_of(rest[i + 1]); i += 2
        elif rest[i] == "--date" and i + 1 < len(rest):
            date = rest[i + 1]
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
                die("Date must be YYYY-MM-DD.")
            i += 2
        elif rest[i] == "--shot" and i + 1 < len(rest):
            shot_file = rest[i + 1]; i += 2
        elif rest[i] == "--post" and i + 1 < len(rest):
            post = rest[i + 1]; i += 2
        else:
            die(f"Unknown argument: {rest[i]}")
    if shot_file and post:
        die("Use --shot or --post, not both.")
    entry = {"date": date, "text": clean(text, 280, "update")}
    if link:
        entry["link"] = link
    if post:
        entry["shot"], post_link = shot_from_post(post)
        entry.setdefault("link", post_link)
    elif shot_file:
        stem = f"{date}-{re.sub(r'[^a-z0-9]+', '-', entry['text'].lower())[:36]}-{now.strftime('%H%M%S')}"
        entry["shot"] = shot_from_file(shot_file, stem)
    data["latest"] = [e for e in data["latest"] if not (e.get("text") == entry["text"] and e.get("link") == entry.get("link"))]
    data["latest"].insert(0, entry)
    data["latest"] = data["latest"][:KEEP]
    summary = "Add campaign update: " + entry["text"][:60]
elif cmd == "attach":
    # attach "text fragment" [--shot FILE | --post ID#POSTID]: add a screenshot to an existing entry
    if len(rest) < 3:
        die('Usage: attach "text fragment" (--shot FILE | --post ID#POSTID)')
    frag = rest[0].strip().lower()
    shot_file = post = None
    i = 1
    while i < len(rest):
        if rest[i] == "--shot" and i + 1 < len(rest):
            shot_file = rest[i + 1]; i += 2
        elif rest[i] == "--post" and i + 1 < len(rest):
            post = rest[i + 1]; i += 2
        else:
            die(f"Unknown argument: {rest[i]}")
    if bool(shot_file) == bool(post):
        die("Give exactly one of --shot or --post.")
    hits = [e for e in data["latest"] if frag in e.get("text", "").lower()]
    if len(hits) != 1:
        die(f"That fragment matches {len(hits)} entries; use a longer, unique piece of the text.")
    e = hits[0]
    if post:
        e["shot"], post_link = shot_from_post(post)
        e.setdefault("link", post_link)
    else:
        stem = f"{e.get('date', today)}-{re.sub(r'[^a-z0-9]+', '-', e['text'].lower())[:36]}"
        e["shot"] = shot_from_file(shot_file, stem)
    summary = "Add screenshot to campaign update: " + e["text"][:50]
elif cmd == "phase":
    if len(rest) != 1:
        die('Usage: phase "text"')
    data["phase"] = clean(rest[0], 160, "phase")
    summary = "Campaign phase: " + data["phase"][:60]
elif cmd == "support":
    if len(rest) != 1:
        die("Usage: support N")
    data["supportCount"] = nat(rest[0], "Support count")
    summary = f"Campaign support count: {data['supportCount']}"
elif cmd == "supporter":
    if len(rest) < 1:
        die('Usage: supporter handle "note"')
    handle = re.sub(r"^@", "", rest[0].strip())
    if not re.fullmatch(r"[A-Za-z0-9_.-]{1,40}", handle):
        die("Handle must be letters, numbers, dot, dash or underscore.")
    note = clean(rest[1], 160, "note") if len(rest) > 1 else ""
    for s in data["supporters"]:
        if s.get("handle", "").lower() == handle.lower():
            s["note"] = note
            break
    else:
        data["supporters"].append({"handle": handle, "note": note})
    data["supporters"] = data["supporters"][:40]
    if data["supportCount"] < len(data["supporters"]):
        data["supportCount"] = len(data["supporters"])
    summary = "Campaign supporter: @" + handle
elif cmd == "goal":
    if len(rest) != 1:
        die('Usage: goal "text"')
    data["supportGoal"] = clean(rest[0], 160, "goal")
    summary = "Campaign goal: " + data["supportGoal"][:60]
elif cmd == "target":
    if len(rest) != 1:
        die("Usage: target N")
    data["supportTarget"] = max(1, nat(rest[0], "Target"))
    summary = f"Campaign meter target: {data['supportTarget']}"
else:
    die(f"Unknown command: {cmd} (try --help)")

data["updatedAt"] = now.isoformat(timespec="seconds")
order = ["phase", "supportCount", "supportTarget", "supportGoal", "supporters", "latest", "updatedAt"]
out = {k: data[k] for k in order}
text = json.dumps(out, indent=2, ensure_ascii=False) + "\n"
json.loads(text)  # must stay valid
tmp = path.with_suffix(".json.tmp")
tmp.write_text(text)
tmp.replace(path)
print(summary)
for c in changed_shots:
    print("SHOT " + str(c.relative_to(path.parent.parent.parent)))
