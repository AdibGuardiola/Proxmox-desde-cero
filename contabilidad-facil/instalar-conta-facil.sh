#!/bin/bash
# Instala la contabilidad FÁCIL dentro del contenedor "contabilidad" de Proxmox.
# Se ejecuta en Proxmox (el servidor):   bash /root/instalar-conta-facil.sh
set -e

CT=$(pct list | awk 'NR>1 && $NF=="contabilidad" {print $1}')
if [ -z "$CT" ]; then
  echo "❌ No encuentro ningún contenedor llamado 'contabilidad'. Créalo primero con el agente."
  exit 1
fi
echo "➡  Contenedor contabilidad: id $CT"
pct status "$CT" | grep -q running || { echo "➡  Arrancando el contenedor..."; pct start "$CT"; sleep 8; }

echo "➡  Copiando la aplicación al contenedor..."
TMP=$(mktemp)
base64 -d > "$TMP" <<'FIN_DEL_ARCHIVO'
H4sIAAAAAAAAA+1aT28bxxX3WZ9ivA6yy4RcLknRdilRhRsriQPZDiI3l6KFh7tDcuzdnc3sLGVW
4aWHfoAAvRUofG+AFj0U6LH6JvkE/Qh9b2aWu6REKQUqG2n3HSTO3/d35v3ekBkNX9MZ81/lIr1z
SxQA3d/f1/+Btv8HfRjrDQfBg2EQDPuDO0GvH+z375DgtgSqU5ErKgm5I4VQ1827afwnSud7hDgp
TZgzIk4oUkUnPOYRjTpTGvLYaeP4gsmcixSn9PzAD0yvWmZ6VSKiImamLw8lz1QO3efQAMsqnJGK
iJGcSdgHAs0hKz03YhlLI5aGnNkF7E0mWY4N5zdDH1jB1L3V3vu20f8yrb1yizxuOP+DwWD7/Pf2
4V9z/t8Bdbvkk9qpJ9OLt3DsR6RI9YHlkZDk2BxL8k3ByKygMqIkFjlJxIInnKUKPrOURBQ+6Dyy
x5NMSEXscSZTKRLi2pZ7UA5PyxG8HkZTHNmDGyhXhGYZGZfLvdaB7X701SefP/n6OQy5FTNcBUqc
MEZikIuDOwncNnXhIhYTKsM5Xwji5ZykAvaGiaxdLWG5unhLFjS8+J629qZFGiq48UjMmPRaBG9J
PiXe3Wnu66X56TINPStQq0UkU4VMya9+fQAzbeOL0+fP/IzKnHmwTDIafcpjVl/YJm6hpg/dFqi4
0mp8Zs27QxMwc6VLJaVxivRqU43MwPdMcsUuM9bC5UrydMany/rKNkmLOG6TvpUKnOEXoIN1hza6
B2MExAXtwHSpwntc6qDQjtGRwtIF2BLlTemCzShE0qW9QEXFQ8/NiknMQ9fumnO4kwiHPd/4c5WA
LOAdDrv7IUTTEsMDpND26vnka+CsRARct4JSc5sx5bldmvFubcRtE0+yb9rgKTDU+EjbCj4b3YzP
UfmWia2+Tx5d/JVGXOKxqPbRDDKR/1gOJorhb8gyJSCMT7X9caI/EdHSXw99+y1x3ZYPwwmGf7nU
HBwGK58VyQSkXK+0I7W5imfIYj0D26COjeM6p7teue8RCVrY4+nFd8dw0EA+UEG45MMPSdU7o7kS
4C6t1jrg0YLo0SL39oOgZax5TpiUQo6Ie4zgYMLQhmv2S2yV7BO6hNsGYydwyUrrstpbK5QWbIEa
GZY8GpHHVDE/FWdeq637piyc0xFJ2Zke8sCA4snpc2vllp9DjDEvaJNe0GpjoDn9oH+/0+t3egNH
71DKZfazcpkGKo+fVpWJ6ydzbK8KHK31+1mRzz0tuh666qQe1IOvnFrG3sAnvxBS0qtCD+41Bmpe
Cr7uiEfXBCCPNgMID3GS+zxqXa+aP+Wxgg9eojdMYIWOBrvwRtXOiXg9IkqCf1elhqgG3nQs9QYA
BUDoDWFFzPxYzDx3I0fBLZjgHQi+niuVjbrdWIQ0nsNJHOEurt39fefWnwKZm7d7qzwQ5D0YDnfW
f/h5jf/u7yP+CwYP7pDhrUpl6f8c/1n/m5R6SzxuwP/7w96D7fq/N3zQ4P93QZBivqALeqrrdo2U
12htRDIO+LNCdTSuaoKl7s94itg5RcCaXbyd8ZSWGH4qZFLEVHLM2ZEIiwRSgg/JXS5PIW+FSkjP
vVfNctcw3yDfaxbpCa5NkJAZFpwhfIAEmV78I2FSaJxcSJGPSK8/2PeH5Ifff4dvF9BoDwPyw+/+
7FToWc+ExIsrWxYKajxjugBEnGB6YRZHuCzvHJ9Cfj0nuVrGDJBNWEjJ0nAJneVHxDu//MrAGAPt
vyyNWc+tO0y6R3NA62QtYkjljJaFiLESpNWsYMZS9IxysDhT4fwKKLozrZtl640sssfZWojtVG7U
eMwnxatahbIE4eKwiE1NqIQCS+WVca/YSSsByIVYbImiBAe2TyPLqgdZ+DxNmfz8xdMTrPxcDWIh
bohndSJiSi7tb3Bu4hsYXEeyrYrvx2NEMQblHehFLM5ZKcPmqB7GeKNQn1XsoDTBwDuM+RHamCj2
BuDjGtIuyUSoi7+lWMhNNI4rcaYO9HqUh1AhKnYcM2x5bsyN49AIfhjTPH9GE4T+SQXl11gfmV6z
V57RtNxNz/XxL2IqGIZ1Lz84T3yNnlfkn38n2CqR8OrlBqeQpkpjsGuYKSnSWcmuXLDFccMzppog
PyduxyVwcD4GH31sj2VSK21qchhbXiPFpFBKrJU207dkcH/44x/cjXHQGZLha5RPw1DT/XTtbJQm
KgUBt0DWhMrXsz4vVW3bdWv3YQxDvavnxtxWzqY9wvo4uXib2/KGSiiRaFn47LwBywjGGnFDJ2O0
clhLsHMTE+Y7tjCD12+Q0zgSN4hAOmS9lblAHsUkK+IcvOfYqtoZ1R4LakerdjnuVYnCp1F0vIAJ
J7pugILEzYtJwhXcvuba9BgOi3UlYZroAvzwmE1pESvP+AGrzVTAJYhXbME2EtnlW3NdfpbHY7Tb
OuUUMNCCxgXbqClHZQG228VmYrm6VVWh1/DE4Tq/lY7V69ND26qUMDUXEJDul89PX7iG3ZzRiMkc
H+dd6+HOi2XGXJgGwQ+HheIt39UPceZZHw9TBOlv5wOT1mTVKq/x0qsQLUzZxw6b7aoqWJfA2xXw
Zoq8dFbhpGrN6tq/vFQqf3DOo9VLTOZr/R8fnxy/OC5fIGrCALQpGxg6EJ50Irmsx8z7hnP/MVn8
X3tg++/zuAH/93v7wy38P+gPggb/vwvCw2qeiuF4d6Y04TEc3nwJV2vSKXib5DTNO3AN86l+2qJv
Omc8UvMRuR8E2RvTJyH2R2QAbUILJTSChFsajv6IBKQ3NPMmNHw9k6LArHdvuj+9P31okGmMtca9
fr+vz9i8B4cRU0qHxnwG+4b4wCwPMCV2PyInFFAmXBZwMF9RfNsvMSf5qLvnl59Ro4jnWUxBm2nM
tAAzmkFBoKVeVVMjvjAGgFkwvC3p2ZwbcAgXDNyFHQkZq8jLfWqK9vqm4wrR6+wMPNoUcBKL8PVB
6YSc/xbyQ8/fZ0ll3o4SIPzQyI52OI7rJRbojq1r9H646aw+OivAzXiaFQr8rLMIYBcNnPRGlWpW
V2MCaMPaXMQ8IvfCMLzCOJZZXR1UZrW3zorg49Lg4Ngy20Gvja6e5glDNXk2AqgP8cOiWgBtOWoE
aT3VbSjJcl3NCl56wwTS1d+xgCmLGATBwY6t8PRWtZhGwQC9X2lt7foOyJLkVQBsBN+PC7CH2/GF
HiuDzAYFFBdKJHAWTVyASAj1N20LnaUNNy3IGOhUnr7hcFhTcB9Y/czY37dIbh245RLoZameoQHe
pfFQ8gRgAc5435dcQzvJ5v/qy7Zb4HFT/g+Gw63330EwuN/k/3dBh3ehmMBf8hB0/tHeIf4DRJvO
xg7LHeyAGuAIrpxDAMiUhHP8QluNnUJNOw+dagB/QzR2Fpyd4U3uYIWE5cLY0Rf6OGILHjKDHdqE
p1xxGndyfFcb98w2iquYHT3lpP4zpMOu6cYJMU9fQ6UWjx0OUxwyl2w6diKq6KjtbM3QF3c+Z0yV
82oQF9XqGr0OEQDptfPe0b/+9N1fyCUBYABrlcO7nQ45ERZ9lOm809GLc2Yf6vChZuzYUS0UjALE
OHpSFsSH9qLkEehhO50j/Sh52DVjR4ddXFIt/sy8SNWXmqr6poWnWKJvrNNF+85l0GM0qVT+tEIZ
+ut+etVX4aUdNAhBNhU2KY2gcYYeKzGAQyBzhmwuYsh7Y+eTEhp47JVPTouMyYTJkEai5eD32AWX
LLq0mUUODsEgHjupLqsdyEYsGzuBH/QckvC0/LjB8IkFHfgcvM3AwCHNAYtqqwQMiEw7WpfY1guO
8c9h14ztmGp97ZSRsDkdDY8cbctk7CP7QHLYtW3tITRt5Z5H3xQX3xMKrmEhPsRvPTBbvwCiQVU0
4HHA3UVsdjC/1yO5DMeO+Q4IR00vHhJzOuAM6MvhfV9WDTXUUEMNNdRQQw011FBDDTXUUEMNNdRQ
Qw011FBDDTXUUEMNNdRQQw011FBDDa3p3yi99HsAUAAA
FIN_DEL_ARCHIVO
pct push "$CT" "$TMP" /root/conta-facil.tar.gz
rm -f "$TMP"

echo "➡  Instalando Node.js y la aplicación (tarda 1-3 minutos)..."
pct exec "$CT" -- bash -c '
set -e
export DEBIAN_FRONTEND=noninteractive
command -v npm > /dev/null || { apt-get update -qq; apt-get install -y -qq nodejs npm > /dev/null; }
mkdir -p /opt/conta-facil
tar xzf /root/conta-facil.tar.gz -C /opt/conta-facil
cd /opt/conta-facil
npm install --omit=dev --no-audit --no-fund --loglevel=error

# Si estaba la contabilidad completa usando el puerto 3000, se para (sus datos no se tocan)
systemctl disable --now contabilidad > /dev/null 2>&1 || true

cat > /etc/systemd/system/conta-facil.service <<SERVICIO
[Unit]
Description=Contabilidad facil
After=network.target

[Service]
WorkingDirectory=/opt/conta-facil
ExecStart=/usr/bin/node server.js
Restart=always

[Install]
WantedBy=multi-user.target
SERVICIO

systemctl daemon-reload
systemctl enable --now conta-facil > /dev/null 2>&1
systemctl restart conta-facil
'
sleep 2
ESTADO=$(pct exec "$CT" -- systemctl is-active conta-facil || true)
echo ""
if [ "$ESTADO" = "active" ]; then
  echo "✅ ¡Contabilidad fácil en marcha!  Ábrela en:  http://192.168.0.200:3000"
else
  echo "⚠️  No ha arrancado. Mira el error con:  pct exec $CT -- journalctl -u conta-facil -n 30"
fi
