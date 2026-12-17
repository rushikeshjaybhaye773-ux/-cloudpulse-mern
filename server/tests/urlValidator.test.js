jest.mock('dns', () => ({
  promises: {
    lookup: jest.fn(),
  },
}));

const dns = require('dns').promises;
const {
  validateServiceUrl,
  validateServiceUrlWithDns,
  isBlockedIp,
} = require('../src/utils/urlValidator');

describe('URL Validation & SSRF Protection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('allows valid public HTTP and HTTPS URLs', () => {
    expect(validateServiceUrl('https://api.example.com/health').valid).toBe(true);
    expect(validateServiceUrl('http://example.org:8080/status').valid).toBe(true);
  });

  test('blocks non-HTTP(S) protocols', () => {
    expect(validateServiceUrl('ftp://example.com').valid).toBe(false);
    expect(validateServiceUrl('file:///etc/passwd').valid).toBe(false);
    expect(validateServiceUrl('javascript:alert(1)').valid).toBe(false);
  });

  test('blocks localhost and internal hostnames', () => {
    expect(validateServiceUrl('http://localhost:3000').valid).toBe(false);
    expect(validateServiceUrl('http://metadata.google.internal/computeMetadata/v1/').valid).toBe(false);
    expect(validateServiceUrl('http://internal-db.local').valid).toBe(false);
  });

  test('blocks loopback, private, link-local, and metadata IPv4 addresses', () => {
    expect(validateServiceUrl('http://127.0.0.1:8080').valid).toBe(false);
    expect(validateServiceUrl('http://10.0.0.5/admin').valid).toBe(false);
    expect(validateServiceUrl('http://172.16.0.1/').valid).toBe(false);
    expect(validateServiceUrl('http://192.168.1.1/').valid).toBe(false);
    expect(validateServiceUrl('http://169.254.169.254/latest/meta-data/').valid).toBe(false);
  });

  test('blocks IPv6 loopback, ULA, link-local, and IPv4-mapped loopback', () => {
    expect(isBlockedIp('::1')).toBe(true);
    expect(isBlockedIp('fc00::1')).toBe(true);
    expect(isBlockedIp('fe80::1')).toBe(true);
    expect(isBlockedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isBlockedIp('::ffff:7f00:1')).toBe(true);
    expect(isBlockedIp('::ffff:a00:1')).toBe(true);
    expect(isBlockedIp('::ffff:c0a8:101')).toBe(true);
    expect(isBlockedIp('::ffff:5db8:d822')).toBe(false);
    expect(isBlockedIp('8.8.8.8')).toBe(false);
  });

  test('validateServiceUrlWithDns blocks hostnames resolving to private IPs', async () => {
    dns.lookup.mockResolvedValueOnce([{ address: '10.0.0.12', family: 4 }]);
    const result = await validateServiceUrlWithDns('https://evil-rebind.example.com');
    expect(result.valid).toBe(false);
    expect(result.message).toMatch(/private or restricted/i);
  });

  test('validateServiceUrlWithDns allows hostnames resolving to public IPs', async () => {
    dns.lookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
    const result = await validateServiceUrlWithDns('https://example.com/health');
    expect(result.valid).toBe(true);
    expect(result.addresses).toEqual([{ address: '93.184.216.34', family: 4 }]);
  });
});
