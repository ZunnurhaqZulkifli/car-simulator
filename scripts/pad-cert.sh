#!/bin/sh
# Makes what the pad relay needs to take the iPhone straight over home Wi-Fi (https on :8766), without Tailscale's hop:
# a local CA the iPhone trusts, a cert for this Mac's .local name signed by it, and the secret token in the link. The CA
# and the token are made once - a new CA means installing it on the phone again (docs/SETUP.md); the cert is renewed
# every run. Run again after renaming the Mac, then restart the relay: launchctl kickstart -k gui/$(id -u)/test.sim-app.pad
set -e
DIR="${PAD_CERT_DIR:-$(cd "$(dirname "$0")/.." && pwd)/storage/app/private/pad}" # (PAD_CERT_DIR: tools/pad's own)
umask 077
mkdir -p "$DIR"
cd "$DIR"
HOST="$(scutil --get LocalHostName | tr '[:upper:]' '[:lower:]').local" # (lower case, as Safari puts it in Origin)
if [ ! -f ca.pem ]; then
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out ca.key
  # (the phone trusts it for everything it signs, and its key is a plain file here: it can only vouch for .local names)
  openssl req -x509 -new -key ca.key -sha256 -days 3650 -subj "/CN=sim-app pad CA" -out ca.pem \
    -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" \
    -addext "nameConstraints=critical,permitted;DNS:local"
fi
if [ ! -s token ]; then
  TOKEN=$(openssl rand -base64 16 | tr '+/' '-_' | tr -d '=\n') # (128 bits, base64url)
  [ ${#TOKEN} = 22 ]
  printf %s "$TOKEN" > token
fi
# what iOS asks of a server cert: the name in the SAN, serverAuth, 825 days at most, SHA-256, P-256
openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out server.key
openssl req -new -key server.key -subj "/CN=$HOST" | openssl x509 -req -CA ca.pem -CAkey ca.key -sha256 -days 825 \
  -set_serial "0x$(openssl rand -hex 16)" -extfile /dev/fd/3 -out server.crt 3<<EOF
subjectAltName=DNS:$HOST
extendedKeyUsage=serverAuth
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature
EOF
printf %s "$HOST" > host
echo "wi-fi pad cert for $HOST in $DIR"
echo "once per iPhone: AirDrop $DIR/ca.pem to it and trust it (docs/SETUP.md, step 7)"
echo "then restart the relay: launchctl kickstart -k gui/$(id -u)/test.sim-app.pad"
