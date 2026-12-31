# Ollama + Cloudflare Tunnel (Kaggle / Colab)

Simple notebook setup to run Ollama with `qwen3-coder:30b` on dual GPUs (`0,1`) and expose it via a temporary Cloudflare Quick Tunnel.

> **Note:** `OLLAMA_ORIGINS="*"` and `trycloudflare.com` URLs are public without auth. Only use for temporary testing.

## Step 1: Install `zstd`

```bash
!apt-get update -qq && apt-get install -y -qq zstd
```

## Step 2: Install Ollama

```bash
!curl -fsSL https://ollama.com/install.sh | sh
```

## Step 3: Install `cloudflared`

Install this before starting the tunnel.

```bash
 !which cloudflared || (wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared && chmod +x /usr/local/bin/cloudflared)
!cloudflared --version
```

## Step 4: Start Ollama Server & Cloudflare Tunnel

```python
import os
import re
import shutil
import subprocess
import time
import urllib.request

ollama_bin = shutil.which("ollama") or "/usr/local/bin/ollama"
if not os.path.exists(ollama_bin):
    raise RuntimeError("ollama binary not found")

env = os.environ.copy()
env["OLLAMA_HOST"] = "0.0.0.0:11434"
env["OLLAMA_ORIGINS"] = "*"
env["CUDA_VISIBLE_DEVICES"] = "0,1"
env["OLLAMA_NUM_PARALLEL"] = "1"
env["OLLAMA_FLASH_ATTENTION"] = "1"

with open("/tmp/ollama.log", "a") as ollama_log:
    subprocess.Popen(
        [ollama_bin, "serve"],
        stdout=ollama_log,
        stderr=subprocess.STDOUT,
        env=env,
        start_new_session=True,
    )

up = False
for _ in range(30):
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=2) as resp:
            if resp.status == 200:
                up = True
                break
    except Exception:
        time.sleep(1)

if not up:
    raise RuntimeError("Ollama failed to start; check /tmp/ollama.log")

print("Ollama is up on 0.0.0.0:11434")

cf_bin = shutil.which("cloudflared")
cf_url = None
if cf_bin:
    cf_log_path = "/tmp/cloudflared.log"
    with open(cf_log_path, "a") as cf_log:
        subprocess.Popen(
            [cf_bin, "tunnel", "--url", "http://127.0.0.1:11434", "--no-autoupdate"],
            stdout=cf_log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
    for _ in range(30):
        time.sleep(1)
        with open(cf_log_path, "r", errors="replace") as f:
            match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", f.read())
        if match:
            cf_url = match.group(0)
            break

print("Tunnel URL:", cf_url or "Install cloudflared or check /tmp/cloudflared.log")
```

## Step 5: Pull Model

```bash
!ollama pull qwen3-coder:30b
```

## Step 6: Keep-Alive & GPU Monitor Thread

```python
import subprocess
import threading
import time
import urllib.request

INTERVAL_SEC = 240  # 4 minutes
OLLAMA_URL = "[http://127.0.0.1:11434](http://127.0.0.1:11434)"

def check_ollama() -> str:
    try:
        with urllib.request.urlopen(f"{OLLAMA_URL}/api/tags", timeout=5) as resp:
            return f"HTTP {resp.status}"
    except Exception as exc:
        return f"DOWN ({exc})"

def keep_alive_loop():
    tick = 0
    while True:
        tick += 1
        ts = time.strftime("%Y-%m-%d %H:%M:%S")
        status = check_ollama()
        gpu = subprocess.getoutput(
            "nvidia-smi --query-gpu=index,utilization.gpu,memory.used --format=csv,noheader"
        ).replace("\n", " | ")
        print(f"[{ts}] #{tick} ollama={status} | {gpu}", flush=True)
        time.sleep(INTERVAL_SEC)

t = threading.Thread(target=keep_alive_loop, daemon=True)
t.start()
print("Keep-alive thread started.")
```

## Step 7: Run first chat for smooth implementation


```python
import os, re, urllib.request, json

# Tunnel URL log se uthao, warna localhost fallback
log = open("/tmp/cloudflared.log", errors="replace").read() if os.path.exists("/tmp/cloudflared.log") else ""
m = re.findall(r"https://[a-z0-9-]+\.trycloudflare\.com", log)
url = (m[-1] if m else "http://127.0.0.1:11434").rstrip("/")
print("Using:", url)

payload = {
    "model": "qwen3-coder:30b",
    "messages": [
        {"role": "system", "content": "Reply in one short line."},
        {"role": "user", "content": "hi how are you"}
    ],
    "stream": False,
}

req = urllib.request.Request(
    f"{url}/api/chat",
    data=json.dumps(payload).encode(),
    headers={"Content-Type": "application/json"},
)
with urllib.request.urlopen(req, timeout=120) as r:
    data = json.loads(r.read().decode())
    print(data["message"]["content"])
```