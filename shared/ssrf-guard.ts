/**
 * SSRF guard for server-side fetches of externally supplied URLs.
 *
 * The ingestion pipeline reads pages that come from search results and source
 * registries, i.e. addresses the operator did not hand-write. Fetching such a
 * URL blindly lets a crafted source reach the loopback interface, private
 * networks, or a cloud metadata endpoint (169.254.169.254) from inside the
 * server. `assertSafeSourceUrl` rejects those targets before any socket opens.
 *
 * This is a syntactic guard: it validates the URL and its literal host. It does
 * not perform DNS resolution, so callers that must defend against DNS-rebinding
 * should also re-check the resolved address after connection (fetch does not
 * expose that), or use a hardened egress proxy.
 */

export class UnsafeSourceUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeSourceUrlError";
  }
}

/** Hostnames that never leave the machine or point at cloud metadata. */
const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) {
    return null;
  }
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) {
      return null;
    }
    const octet = Number(part);
    if (octet > 255) {
      return null;
    }
    value = value * 256 + octet;
  }
  return value;
}

function inCidr(value: number, base: string, bits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) {
    return false;
  }
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
  return (value & mask) === (baseInt & mask);
}

/** IPv4 ranges that must never be reachable via an operator-supplied source. */
const BLOCKED_IPV4: Array<[string, number]> = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local + AWS/GCP IMDS 169.254.169.254
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["240.0.0.0", 4], // reserved
];

function isBlockedIpv4(host: string): boolean {
  const value = ipv4ToInt(host);
  if (value === null) {
    return false;
  }
  return BLOCKED_IPV4.some(([base, bits]) => inCidr(value, base, bits));
}

function isBlockedIpv6(host: string): boolean {
  const normalized = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!normalized.includes(":")) {
    return false;
  }
  // IPv4-mapped / -embedded forms (::ffff:127.0.0.1, ::ffff:7f00:1).
  const mapped = normalized.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (mapped && isBlockedIpv4(mapped[1])) {
    return true;
  }
  if (normalized === "::" || normalized === "::1") {
    return true; // unspecified / loopback
  }
  const firstGroup = normalized.split(":").find((group) => group.length > 0) ?? "";
  const first = parseInt(firstGroup || "0", 16);
  // fc00::/7 unique-local and fe80::/10 link-local.
  if ((first & 0xfe00) === 0xfc00 || (first & 0xffc0) === 0xfe80) {
    return true;
  }
  return false;
}

export interface SourceUrlOptions {
  /** Allow plain http. Defaults to false: operator-supplied sources must be https. */
  allowHttp?: boolean;
}

/**
 * Validate an externally supplied source URL and return the parsed URL.
 * Throws `UnsafeSourceUrlError` for a non-http(s) scheme, embedded credentials,
 * a blocked hostname, or a private / loopback / link-local / metadata address.
 */
export function assertSafeSourceUrl(input: string, options: SourceUrlOptions = {}): URL {
  if (typeof input !== "string" || input.trim() === "") {
    throw new UnsafeSourceUrlError("source URL is empty");
  }

  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new UnsafeSourceUrlError("source URL is not a valid absolute URL");
  }

  const protocol = url.protocol.toLowerCase();
  const allowedProtocols = options.allowHttp ? ["http:", "https:"] : ["https:"];
  if (!allowedProtocols.includes(protocol)) {
    throw new UnsafeSourceUrlError(
      options.allowHttp ? "source URL must be http(s)" : "source URL must be https",
    );
  }

  if (url.username || url.password) {
    throw new UnsafeSourceUrlError("source URL must not embed credentials");
  }

  const host = url.hostname.toLowerCase();
  if (host === "" ) {
    throw new UnsafeSourceUrlError("source URL has no host");
  }

  if (BLOCKED_HOSTNAMES.has(host)) {
    throw new UnsafeSourceUrlError("source URL host is not allowed");
  }

  if (isBlockedIpv4(host) || isBlockedIpv6(host)) {
    throw new UnsafeSourceUrlError("source URL resolves to a private or reserved address");
  }

  return url;
}

/** Convenience boolean form of {@link assertSafeSourceUrl}. */
export function isSafeSourceUrl(input: string, options: SourceUrlOptions = {}): boolean {
  try {
    assertSafeSourceUrl(input, options);
    return true;
  } catch {
    return false;
  }
}
