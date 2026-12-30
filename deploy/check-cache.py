import re
import ssl
import urllib.request

html = urllib.request.urlopen("http://127.0.0.1:3010/").read().decode("utf-8", "replace")
m = re.search(r"/_next/static/[^\"']+\.js", html)
print("ASSET", m.group(0) if m else "NONE")
if not m:
    raise SystemExit(0)
path = m.group(0)
req = urllib.request.Request("http://127.0.0.1:3010" + path, method="HEAD")
req.add_header("Accept-Encoding", "gzip")
r = urllib.request.urlopen(req)
print("direct", r.status, r.headers.get("Cache-Control"), r.headers.get("Content-Encoding"))
ctx = ssl._create_unverified_context()
req2 = urllib.request.Request("https://127.0.0.1" + path, method="HEAD")
req2.add_header("Host", "nepatronix.org")
req2.add_header("Accept-Encoding", "gzip")
r2 = urllib.request.urlopen(req2, context=ctx)
print(
    "nginx",
    r2.status,
    r2.headers.get("Cache-Control"),
    r2.headers.get("Content-Encoding"),
    r2.headers.get("Expires"),
)
