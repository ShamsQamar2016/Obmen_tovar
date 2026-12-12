"""Add i18n keys to all dictionaries. Usage: addkeys.py keys.json  ({"uz": {k: v}, "oz": {...}, ...})"""
import json, os, subprocess, sys

root = subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True).stdout.strip() or os.getcwd()
base = os.path.join(root, "packages/shared/src/i18n")
data = json.load(open(sys.argv[1], encoding="utf-8"))
for lang, kv in data.items():
    p = os.path.join(base, f"{lang}.ts")
    s = open(p, encoding="utf-8").read()
    for k in kv:
        if f'"{k}":' in s:
            sys.exit(f"{lang}: key {k} already exists — edit it instead")
    lines = "".join(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in kv.items())
    if lang == "uz":
        i = s.rindex("} as const;")
        s = s[:i] + lines + s[i:]
    else:
        i = s.rindex("\n};")
        s = s[: i + 1] + lines + s[i + 1 :]
    open(p, "w", encoding="utf-8").write(s)
    print(f"{lang}: +{len(kv)}")
