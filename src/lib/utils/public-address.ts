import { lookup } from "node:dns";
import { BlockList, isIP, type LookupFunction } from "node:net";

/**
 * SSRF-Schutz für serverseitige Abrufe fremder URLs (#1061): Nur öffentlich
 * erreichbare Adressen sind erlaubt — nichts aus dem eigenen Netz, von der
 * Maschine selbst oder aus Metadaten-Diensten.
 */
const BLOCKED_V4 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  BLOCKED_V4.addSubnet(network, prefix, "ipv4");
}

/** Bei IPv6 umgekehrt: erlaubt ist nur globales Unicast. Damit fallen auch
 * `::1`, link-local, ULA und IPv4-mapped-Adressen heraus. */
const GLOBAL_V6 = new BlockList();
GLOBAL_V6.addSubnet("2000::", 3, "ipv6");

/** Tunnel- und Dokumentationsbereiche innerhalb von `2000::/3`. */
const BLOCKED_V6 = new BlockList();
BLOCKED_V6.addSubnet("2001::", 32, "ipv6");
BLOCKED_V6.addSubnet("2001:db8::", 32, "ipv6");
BLOCKED_V6.addSubnet("2002::", 16, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !BLOCKED_V4.check(address, "ipv4");
  if (family !== 6) return false;
  return GLOBAL_V6.check(address, "ipv6") && !BLOCKED_V6.check(address, "ipv6");
}

export const PRIVATE_ADDRESS_MESSAGE =
  "Die Adresse zeigt in ein privates Netz.";

/**
 * `lookup` für `node:http(s)`: prüft die Adressen genau in dem Moment, in dem
 * die Verbindung aufgebaut wird. Eine vorgelagerte Prüfung ließe sich per
 * DNS-Rebinding umgehen.
 */
export function createPublicLookup(
  resolve: typeof lookup = lookup,
): LookupFunction {
  return (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error, "", 4);
      if (
        addresses.length === 0 ||
        !addresses.every((entry) => isPublicAddress(entry.address))
      ) {
        return callback(new Error(PRIVATE_ADDRESS_MESSAGE), "", 4);
      }
      if (options.all) return callback(null, addresses);
      callback(null, addresses[0].address, addresses[0].family);
    });
  };
}
