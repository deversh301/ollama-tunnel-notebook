import argparse
import os
import re
import shutil
import subprocess
import time
import urllib.request


def start_ollama_and_tunnel(
    host: str = "0.0.0.0:11434",
    local_url: str = "http://127.0.0.1:11434",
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
    parser.add_argument("--local-url", default="http://127.0.0.1:11434")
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