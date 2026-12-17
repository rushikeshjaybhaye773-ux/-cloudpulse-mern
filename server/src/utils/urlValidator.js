const dns = require('dns').promises;
const net = require('net');

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

const isPrivateOrReservedIPv4 = (ip) => {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }

  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local & cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
  if (a >= 224) return true; // Multicast / Reserved

  return false;
};

const isPrivateOrReservedIPv6 = (ip) => {
  const normalized = ip.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true; // Link-local fe80::/10
  }
  if (normalized.startsWith('ff')) return true; // Multicast

  const [left, right = ''] = normalized.split('::');
  const expandGroups = (part) => {
    const groups = part ? part.split(':') : [];
    const dottedTail = groups[groups.length - 1];
    if (dottedTail && net.isIPv4(dottedTail)) {
      const octets = dottedTail.split('.').map(Number);
      groups.splice(
        -1,
        1,
        ((octets[0] << 8) | octets[1]).toString(16),
        ((octets[2] << 8) | octets[3]).toString(16)
      );
    }
    return groups;
  };
  const leftGroups = expandGroups(left);
  const rightGroups = expandGroups(right);
  let groups = [...leftGroups, ...rightGroups];
  if (normalized.includes('::')) {
    const omittedGroups = 8 - groups.length;
    groups = [...leftGroups, ...Array(omittedGroups).fill('0'), ...rightGroups];
  }
  groups = groups.map((group) => parseInt(group || '0', 16));

  if (
    groups.length === 8 &&
    groups.slice(0, 5).every((group) => group === 0) &&
    groups[5] === 0xffff
  ) {
    const ipv4Part = [
      groups[6] >> 8,
      groups[6] & 0xff,
      groups[7] >> 8,
      groups[7] & 0xff,
    ].join('.');
    return isPrivateOrReservedIPv4(ipv4Part);
  }

  return false;
};

const isBlockedIp = (ip) => {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateOrReservedIPv4(ip);
  if (version === 6) return isPrivateOrReservedIPv6(ip);
  return true;
};

const validateServiceUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { valid: false, message: 'URL is required' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, message: 'Invalid URL format' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { valid: false, message: 'Only HTTP and HTTPS protocols are allowed' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, message: 'Credentials in URL are not allowed' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname || BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { valid: false, message: 'Monitoring localhost or internal hostnames is not allowed' };
  }

  if (net.isIP(hostname) && isBlockedIp(hostname)) {
    return { valid: false, message: 'Monitoring private, loopback, or reserved IP addresses is not allowed' };
  }

  const addresses = net.isIP(hostname)
    ? [{ address: hostname, family: net.isIP(hostname) }]
    : null;

  return { valid: true, url: parsed.toString(), hostname, addresses };
};

const validateServiceUrlWithDns = async (rawUrl) => {
  const basic = validateServiceUrl(rawUrl);
  if (!basic.valid) {
    return basic;
  }

  if (net.isIP(basic.hostname)) {
    return basic;
  }

  try {
    const records = await dns.lookup(basic.hostname, { all: true });
    if (!records || records.length === 0) {
      return { valid: false, message: 'Unable to resolve hostname' };
    }

    for (const record of records) {
      if (isBlockedIp(record.address)) {
        return {
          valid: false,
          message: 'Resolved IP address belongs to a private or restricted network',
        };
      }
    }

    return { ...basic, addresses: records };
  } catch {
    return { valid: false, message: 'DNS resolution failed for hostname' };
  }
};

module.exports = {
  validateServiceUrl,
  validateServiceUrlWithDns,
  isBlockedIp,
};
