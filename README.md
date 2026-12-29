# Ollama + Cloudflare Tunnel Notebook

This repository provides a Jupyter notebook setup for running Ollama with a public Cloudflare tunnel, useful for development and testing LLMs in cloud environments.

## Prerequisites

- `zstd` package
- `ollama` installed
- `cloudflared` installed
- NVIDIA GPU (for CUDA support)

## Quick Start

1. Install dependencies:
   ```bash
   !apt-get update -qq && apt-get install -y -qq zstd
   !curl -fsSL https://ollama.com/install.sh | sh
   !which cloudflared || (wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared && chmod +x /usr/local/bin/cloudflared)
   ```

2. Start the tunnel:
   ```python
   from scripts.start_ollama_tunnel import start_ollama_and_tunnel
   tunnel_url = start_ollama_and_tunnel(cuda_devices="0,1")
   print("Tunnel URL:", tunnel_url)
   ```

3. Pull a model:
   ```bash
   !ollama pull qwen3-coder:30b
   ```

4. Start keep-alive monitoring:
   ```python
   from scripts.keep_alive import start_keep_alive
   start_keep_alive(interval_sec=240, ollama_url="http://127.0.0.1:11434")
   print("Keep-alive thread started.")
   ```

## GPU Configuration

- **Multi-GPU**: Use `--cuda-devices 0,1` (default)
- **Single-GPU**: Use `--cuda-devices 0`

## Security Note

The setup uses `OLLAMA_ORIGINS="*"` and public Cloudflare tunnels (`trycloudflare.com`) which expose the endpoint without authentication. This is suitable only for development or controlled environments.