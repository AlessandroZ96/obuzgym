# Rigenera l'elenco dei file del service worker (da eseguire dopo ogni modifica ai file dell'app).
import os, re
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www")
files = sorted(os.path.relpath(os.path.join(d, f), W).replace("\\", "/") for d, _, fs in os.walk(W) for f in fs if f != "sw.js")
p = os.path.join(W, "sw.js"); s = open(p, encoding="utf-8").read()
s = re.sub(r"const FILES=\[.*?\];", "const FILES=[\"./\"," + ",".join('"%s"' % f for f in files) + "];", s, flags=re.S)
open(p, "w", encoding="utf-8").write(s); print(len(files), "file nel service worker")
