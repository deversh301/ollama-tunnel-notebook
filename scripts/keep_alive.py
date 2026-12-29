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


def start_keep_alive(interval_sec: int = 240, ollama_url: str = "http://127.0.0.1:11434") -> threading.Thread:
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
    parser.add_argument("--ollama-url", default="http://127.0.0.1:11434")
    args = parser.parse_args()

    start_keep_alive(interval_sec=args.interval_sec, ollama_url=args.ollama_url)
    print("Keep-alive thread started.")
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    main()