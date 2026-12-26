// The addresses friends on this PC's networks can reach it at, the likeliest first: a PC with a virtual machine, WSL, Docker or a VPN on
// it has a network card for each, and the invite link carried whichever Windows listed first, which no friend's PC could open.
'use strict';
const MADE_UP = /vethernet|hyper-v|virtualbox|vmware|vmnet|wsl|docker|podman|loopback|bluetooth|tailscale|zerotier|hamachi|radmin|wireguard|openvpn|nordlynx|proton|\b(tap|tun|vpn|wg)\b|(^|[^a-z])(tap|tun|wg)\d/i;
const CARD = /wi-?fi|wlan|wireless|ethernet|^en|^eth/i;

function rank(name, address) {
  let r = 0;
  if (MADE_UP.test(name)) r += 100;
  if (address.startsWith('169.254.')) r += 200;            // (no router answered: a cable to nowhere)
  if (!CARD.test(name)) r += 10;
  if (!address.startsWith('192.168.')) r += 1;             // (most homes'; 10. and 172. are as often a virtual one's)
  if (/^192\.168\.(56|99|122)\./.test(address)) r += 50;   // (VirtualBox's and libvirt's own)
  return r;
}

/** interfaces: os.networkInterfaces(). */
function lanAddresses(interfaces) {
  const out = [];
  for (const [name, list] of Object.entries(interfaces)) for (const a of list || []) if ((a.family === 'IPv4' || a.family === 4) && !a.internal) out.push({ address: a.address, r: rank(name, a.address) });
  return out.sort((a, b) => a.r - b.r).map((a) => a.address);
}

module.exports = { lanAddresses };
