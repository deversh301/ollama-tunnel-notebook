# Ollama + Cloudflare Named Tunnel (Kaggle / Colab)

Run Ollama with `qwen3.6:27b` on dual GPUs (`0,1`) and expose it remotely over a persistent Cloudflare Named Tunnel (`kaggle-ollama`) at `https://ollama.shinbyte.cloud`.

> **Security Note:** `OLLAMA_ORIGINS="*"` exposes the Ollama API publicly without auth. Restrict access with **Cloudflare Access** or disable/remove the `ollama.shinbyte.cloud` route in Cloudflare once testing is done.

## Exact Endpoints (Copy & Paste)

* **Base / Ollama Host URL:** `https://ollama.shinbyte.cloud`
* **OpenAI-Compatible Base URL:** `https://ollama.shinbyte.cloud/v1`
* **Tags Check URL:** `https://ollama.shinbyte.cloud/api/tags`
* **Chat API URL:** `https://ollama.shinbyte.cloud/api/chat`

## Prerequisites (One-Time Cloudflare Setup)

1. Domain `shinbyte.cloud` is active on Cloudflare.
2. Named tunnel `kaggle-ollama` is created with a **Published application** route:
   * Hostname: `ollama.shinbyte.cloud`
   * Service URL: `http://127.0.0.1:11434` (or `http://localhost:11434`)
3. Connector token is saved in **Kaggle Secrets** as `CF_TUNNEL_TOKEN` (attached to the notebook).

No Cloudflare dashboard changes are needed on notebook restarts or fresh notebooks unless you rotate the token or edit routes.

## Step 1: Install `zstd`

```bash
!apt-get update -qq && apt-get install -y -qq zstd
```

## Step 2: Install Ollama

```bash
!curl -fsSL https://ollama.com/install.sh | sh
```

## Step 3: Install `cloudflared`

```bash
!which cloudflared || (curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /usr/local/bin/cloudflared && chmod +x /usr/local/bin/cloudflared)
!cloudflared --version
```

## Step 4: Start Ollama Server & Named Tunnel

```python
import os
import shutil
import subprocess
import time
import urllib.request
from kaggle_secrets import UserSecretsClient

ollama_bin = shutil.which("ollama") or "/usr/local/bin/ollama"
if not os.path.exists(ollama_bin):
    raise RuntimeError("ollama binary not found")

# Clean up any leftover processes from previous runs
subprocess.run(["pkill", "-f", "cloudflared"], check=False)
subprocess.run(["pkill", "-f", "ollama serve"], check=False)
time.sleep(1)

env = os.environ.copy()
env["OLLAMA_HOST"] = "0.0.0.0:11434"
env["OLLAMA_ORIGINS"] = "*"
env["OLLAMA_MODELS"] = "/root/.ollama/models"
env["CUDA_VISIBLE_DEVICES"] = "0,1"
env["OLLAMA_NUM_PARALLEL"] = "1"
env["OLLAMA_FLASH_ATTENTION"] = "1"

ollama_log = open("/tmp/ollama.log", "ab")
subprocess.Popen(
    [ollama_bin, "serve"],
    stdout=ollama_log,
    stderr=subprocess.STDOUT,
    env=env,
    start_new_session=True,
    close_fds=True,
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

token = UserSecretsClient().get_secret("CF_TUNNEL_TOKEN").strip()
cf_bin = shutil.which("cloudflared") or "/usr/local/bin/cloudflared"
cf_log = open("/tmp/cf_named.log", "wb")

cf_proc = subprocess.Popen(
    [
        cf_bin,
        "tunnel",
        "--no-autoupdate",
        "--protocol", "http2",
        "--edge-ip-version", "4",
        "run",
        "--token", token,
    ],
    stdout=cf_log,
    stderr=subprocess.STDOUT,
    start_new_session=True,
    close_fds=True,
)
time.sleep(5)
print(f"Named tunnel PID: {cf_proc.pid}, poll: {cf_proc.poll()}")
```

## Step 5: Pull Model

```bash
!ollama pull qwen3.6:27b
!ollama list
```

## Step 6: Keep-Alive & GPU Monitor Thread

```python
import subprocess
import threading
import time
import urllib.request

INTERVAL_SEC = 240  # 4 minutes
OLLAMA_URL = "http://127.0.0.1:11434"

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

## Step 7: Run First Chat via Named Tunnel

```python
import json
import urllib.request

url = "https://ollama.shinbyte.cloud"
print("Using:", url)

payload = {
    "model": "qwen3.6:27b",
    "messages": [
        {"role": "system", "content": "Reply in one short line."},
        {"role": "user", "content": "hi how are you"},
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

## Remote Client Usage (Windows CMD)

```cmd
curl.exe -s --max-time 15 https://ollama.shinbyte.cloud/api/tags
```