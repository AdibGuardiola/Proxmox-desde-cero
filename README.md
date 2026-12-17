# 🖥️ Servidor Proxmox desde cero

Guía y código para montar un servidor casero con **Proxmox**, entrar desde cualquier sitio con **Tailscale**, manejarlo con un **agente de IA** (Ollama) y desplegar una app web de ejemplo.

## Qué hay en el repositorio

| Carpeta / archivo | Para qué sirve |
|---|---|
| `Guia servidor desde cero v5.pdf` | La guía completa, paso a paso: Proxmox en VirtualBox, Tailscale, agente y app |
| `agente-proxmox/` | Agente en Node que habla con Proxmox (listar, encender, apagar y crear contenedores) usando Ollama + qwen3 |
| `contabilidad-facil/` | App web sencilla de contabilidad de casa y su script de instalación en un contenedor |

## Agente de Proxmox

Requisitos: Node.js 20 o superior, [Ollama](https://ollama.com) con `qwen3:4b-instruct` y un token de la API de Proxmox (Datacenter → Permissions → API Tokens).

```bash
cd agente-proxmox
copy config.example.txt config.txt      # en Linux/Mac: cp
notepad config.txt                      # pon tu dirección de Proxmox y tu token
node --env-file=config.txt agente-proxmox.mjs
```

> ⚠️ **Nunca subas `config.txt` a GitHub**: contiene la llave (token) de tu servidor. En el repositorio solo está `config.example.txt`, sin secreto.

## Contabilidad fácil

Mira `contabilidad-facil/LEEME.txt`. Resumen:

```bash
scp contabilidad-facil/instalar-conta-facil.sh root@IP-DE-PROXMOX:/root/
ssh root@IP-DE-PROXMOX "bash /root/instalar-conta-facil.sh"
# abre http://IP-DE-PROXMOX:3000
```

El código de la app está en `contabilidad-facil/codigo/` (Node + Express, con la web en `public/`).
