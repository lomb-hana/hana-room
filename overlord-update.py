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
        die('Usage: update "text" [--link /t/109] [--date YYYY-MM-DD]')
    text, link, date = rest[0], None, today
    i = 1
    while i < len(rest):
        if rest[i] == "--link" and i + 1 < len(rest):
            link = link_of(rest[i + 1]); i += 2
        elif rest[i] == "--date" and i + 1 < len(rest):
            date = rest[i + 1]
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
                die("Date must be YYYY-MM-DD.")
            i += 2
        else:
            die(f"Unknown argument: {rest[i]}")
    entry = {"date": date, "text": clean(text, 280, "update")}
    if link:
        entry["link"] = link
    data["latest"] = [e for e in data["latest"] if not (e.get("text") == entry["text"] and e.get("link") == entry.get("link"))]
    data["latest"].insert(0, entry)
    data["latest"] = data["latest"][:KEEP]
    summary = "Add campaign update: " + entry["text"][:60]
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
