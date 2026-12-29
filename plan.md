# `olan.md` — Ollama + Cloudflare Tunnel Notebook Repo Setup

Follow the instructions below to create and populate the `ollama-tunnel-notebook` repository cleanly. Execute steps in order, verify outputs, and do not hardcode secrets or credentials.

## Target Directory Structure

Create the following files relative to the workspace root:

```text
ollama-tunnel-notebook/
├── README.md
├── .gitignore
├── ollama_tunnel.ipynb
└── scripts/
    ├── start_ollama_tunnel.py
    └── keep_alive.py
```

## Step 1: Initialize Repository & Folders

1. Create `ollama-tunnel-notebook/` and `ollama-tunnel-notebook/scripts/`.
2. Initialize Git on the `main` branch if not already initialized.

## Step 2: Create `.gitignore`

Write `ollama-tunnel-notebook/.gitignore`:

```gitignore
__pycache__/
*.py[cod]
.ipynb_checkpoints/
*.log
.env
```

## Step 3: Create `scripts/start_ollama_tunnel.py`

Write `ollama-tunnel-notebook/scripts/start_ollama_tunnel.py`:

```python
import argparse
import os
import re
import shutil
import subprocess
import time
import urllib.request


def start_ollama_and_tunnel(
    host: str = "0.0.0.0:11434",
    local_url: str = "[http://127.0.0.1:11434](http://127.0.0.1:11434)",
    cuda_devices: str = "0,1",
    num_parallel: str = "1",
    flash_attention: str = "1",
    startup_timeout_sec: int = 30,
) -> str | None:
    ollama_bin = shutil.which("ollama") or "/usr/local/bin/ollama"
    if not os.path.exists(ollama_bin):
        raise RuntimeError("ollama binary not found")

    env = os.environ.copy()
    env["OLLAMA_HOST"] = host
    env["OLLAMA_ORIGINS"] = "*"
    env["CUDA_VISIBLE_DEVICES"] = cuda_devices
    env["OLLAMA_NUM_PARALLEL"] = num_parallel
    env["OLLAMA_FLASH_ATTENTION"] = flash_attention

    with open("/tmp/ollama.log", "a", encoding="utf-8") as ollama_log:
        subprocess.Popen(
            [ollama_bin, "serve"],
            stdout=ollama_log,
            stderr=subprocess.STDOUT,
            env=env,
            start_new_session=True,
        )

    up = False
    for _ in range(startup_timeout_sec):
        try:
            with urllib.request.urlopen(f"{local_url}/api/tags", timeout=2) as resp:
                if resp.status == 200:
                    up = True
                    break
        except Exception:
            time.sleep(1)

    if not up:
        raise RuntimeError("Ollama failed to start; check /tmp/ollama.log")

    cf_bin = shutil.which("cloudflared")
    if not cf_bin:
        return None

    cf_log_path = "/tmp/cloudflared.log"
    with open(cf_log_path, "a", encoding="utf-8") as cf_log:
        subprocess.Popen(
            [cf_bin, "tunnel", "--url", local_url, "--no-autoupdate"],
            stdout=cf_log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )

    for _ in range(startup_timeout_sec):
        time.sleep(1)
        with open(cf_log_path, "r", errors="replace", encoding="utf-8") as f:
            match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", f.read())
        if match:
            return match.group(0)

    return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Start Ollama server and Cloudflare quick tunnel.")
    parser.add_argument("--host", default="0.0.0.0:11434")
    parser.add_argument("--local-url", default="[http://127.0.0.1:11434](http://127.0.0.1:11434)")
    parser.add_argument("--cuda-devices", default="0,1", help='Use "0" for single-GPU environments.')
    parser.add_argument("--num-parallel", default="1")
    parser.add_argument("--flash-attention", default="1")
    args = parser.parse_args()

    tunnel_url = start_ollama_and_tunnel(
        host=args.host,
        local_url=args.local_url,
        cuda_devices=args.cuda_devices,
        num_parallel=args.num_parallel,
        flash_attention=args.flash_attention,
    )
    print(f"Ollama is up on {args.host}")
    print("Tunnel URL:", tunnel_url or "Install cloudflared or check /tmp/cloudflared.log")


if __name__ == "__main__":
    main()
```

## Step 4: Create `scripts/keep_alive.py`

Write `ollama-tunnel-notebook/scripts/keep_alive.py`:

```python
import argparse
import subprocess
import threading
import time
import urllib.request


def check_ollama(ollama_url: str) -> str:
    try:
        with urllib.request.urlopen(f"{ollama_url}/api/tags", timeout=5) as resp:
            return f"HTTP {resp.status}"
    except Exception as exc:
        return f"DOWN ({exc})"


def start_keep_alive(interval_sec: int = 240, ollama_url: str = "[http://127.0.0.1:11434](http://127.0.0.1:11434)") -> threading.Thread:
    def keep_alive_loop() -> None:
        tick = 0
        while True:
            tick += 1
            ts = time.strftime("%Y-%m-%d %H:%M:%S")
            status = check_ollama(ollama_url)
            gpu = subprocess.getoutput(
                "nvidia-smi --query-gpu=index,utilization.gpu,memory.used --format=csv,noheader"
            ).replace("\n", " | ")
            print(f"[{ts}] #{tick} ollama={status} | {gpu}", flush=True)
            time.sleep(interval_sec)

    thread = threading.Thread(target=keep_alive_loop, daemon=True)
    thread.start()
    return thread


def main() -> None:
    parser = argparse.ArgumentParser(description="Poll Ollama health and GPU usage.")
    parser.add_argument("--interval-sec", type=int, default=240)
    parser.add_argument("--ollama-url", default="[http://127.0.0.1:11434](http://127.0.0.1:11434)")
    args = parser.parse_args()

    start_keep_alive(interval_sec=args.interval_sec, ollama_url=args.ollama_url)
    print("Keep-alive thread started.")
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    main()
```

## Step 5: Create `ollama_tunnel.ipynb`

Generate a valid Jupyter notebook (`nbformat` v4) at `ollama-tunnel-notebook/ollama_tunnel.ipynb` with these cells in exact order:

1. **Markdown**: Title & security warning (`OLLAMA_ORIGINS="*"` and public `trycloudflare.com` URLs expose the endpoint without authentication).
2. **Code (`bash`)**:
   ```bash
   !apt-get update -qq && apt-get install -y -qq zstd
   !curl -fsSL [https://ollama.com/install.sh](https://ollama.com/install.sh) | sh
   !which cloudflared || (wget -q [https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64](https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64) -O /usr/local/bin/cloudflared && chmod +x /usr/local/bin/cloudflared)
   !cloudflared --version
   ```
3. **Code (`python`)**:
   ```python
   from scripts.start_ollama_tunnel import start_ollama_and_tunnel

   # Set cuda_devices="0" if only one GPU is attached.
   tunnel_url = start_ollama_and_tunnel(cuda_devices="0,1")
   print("Tunnel URL:", tunnel_url)
   ```
4. **Code (`bash`)**:
   ```bash
   !ollama pull qwen3-coder:30b
   ```
5. **Code (`python`)**:
   ```python
   from scripts.keep_alive import start_keep_alive

   start_keep_alive(interval_sec=240, ollama_url="[http://127.0.0.1:11434](http://127.0.0.1:11434)")
   print("Keep-alive thread started.")
   ```

## Step 6: Create `README.md`

Write `ollama-tunnel-notebook/README.md` covering:
- Prerequisites (`zstd`, `ollama`, `cloudflared`, NVIDIA GPU).
- Quick-start commands for notebooks (install dependencies in order before starting the tunnel).
- Single-GPU (`--cuda-devices 0`) vs multi-GPU (`--cuda-devices 0,1`) usage.
- Security note regarding `OLLAMA_ORIGINS="*"` and ephemeral Cloudflare tunnels.

## Step 7: Validation & Git Push

1. Run syntax checks:
   - `python3 -m py_compile scripts/start_ollama_tunnel.py scripts/keep_alive.py`
   - Validate `ollama_tunnel.ipynb` parses as JSON with `nbformat == 4`.
2. Confirm no `.log`, `.env`, or `__pycache__` files are tracked.
3. Stage, commit, and push to `origin main` (use the target GitHub remote URL provided by the user or environment).