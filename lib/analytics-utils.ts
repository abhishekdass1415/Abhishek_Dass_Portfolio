/**
 * Analytics utilities for IP geolocation and User-Agent parsing.
 */

// In-memory cache for IP geo lookups to prevent duplicate network calls
const geoCache = new Map<string, { city: string; region: string; country: string }>();

// ISO 3166-1 alpha-2 country codes to friendly names
const COUNTRY_NAMES: Record<string, string> = {
  IN: 'India',
  US: 'United States',
  GB: 'United Kingdom',
  CA: 'Canada',
  DE: 'Germany',
  FR: 'France',
  AU: 'Australia',
  SG: 'Singapore',
  NL: 'Netherlands',
  AE: 'United Arab Emirates',
  JP: 'Japan',
  BR: 'Brazil',
  RU: 'Russia',
  SE: 'Sweden',
  CH: 'Switzerland',
  IE: 'Ireland',
  ES: 'Spain',
  IT: 'Italy',
  PL: 'Poland',
  ID: 'Indonesia',
  MY: 'Malaysia',
  PH: 'Philippines',
  ZA: 'South Africa',
  NZ: 'New Zealand',
};

export function isPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.trim();
  return (
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === 'localhost' ||
    clean.startsWith('192.168.') ||
    clean.startsWith('10.') ||
    clean.startsWith('172.16.') ||
    clean.startsWith('172.17.') ||
    clean.startsWith('172.18.') ||
    clean.startsWith('172.19.') ||
    clean.startsWith('172.2') ||
    clean.startsWith('172.3') ||
    clean.startsWith('fc00:') ||
    clean.startsWith('fe80:')
  );
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0].trim();
    if (first) return first;
  }
  const realIp = headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const cfConnectingIp = headers.get('cf-connecting-ip');
  if (cfConnectingIp) return cfConnectingIp.trim();
  return '127.0.0.1';
}

export async function resolveGeoLocation(
  ip: string,
  headers: Headers
): Promise<{ city: string; region: string; country: string }> {
  // 1. Check for platform-provided geo headers (e.g. Vercel)
  const vercelCountry = headers.get('x-vercel-ip-country');
  const vercelCity = headers.get('x-vercel-ip-city');
  const vercelRegion = headers.get('x-vercel-ip-country-region');

  if (vercelCountry) {
    const countryName = COUNTRY_NAMES[vercelCountry.toUpperCase()] || vercelCountry;
    let city = '';
    try {
      city = vercelCity ? decodeURIComponent(vercelCity) : '';
    } catch {
      city = vercelCity || '';
    }
    return {
      country: countryName,
      region: vercelRegion || '',
      city,
    };
  }

  // 2. If it's a private or local IP, return Localhost
  if (isPrivateIp(ip)) {
    return {
      city: 'Local Dev',
      region: 'Localhost',
      country: 'Localhost',
    };
  }

  // 3. Check memory cache
  if (geoCache.has(ip)) {
    return geoCache.get(ip)!;
  }

  // 4. Resolve via lightweight public GeoIP lookup with a short timeout
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);

    const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,regionName,city`, {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      if (json && json.status === 'success') {
        const result = {
          city: json.city || '',
          region: json.regionName || '',
          country: json.country || 'Unknown',
        };
        geoCache.set(ip, result);
        return result;
      }
    }
  } catch {
    // Ignore timeout / offline errors silently
  }

  return {
    city: '',
    region: '',
    country: 'Unknown',
  };
}

export interface ParsedUserAgent {
  os: string;
  browser: string;
  device: 'Desktop' | 'Mobile' | 'Tablet';
  label: string;
}

export function parseUserAgent(uaString: string): ParsedUserAgent {
  if (!uaString) {
    return { os: 'Unknown OS', browser: 'Unknown Browser', device: 'Desktop', label: 'Desktop' };
  }

  const ua = uaString;

  // Detect Device Type
  let device: 'Desktop' | 'Mobile' | 'Tablet' = 'Desktop';
  if (/iPad|Tablet|(Android(?!.*Mobile))/i.test(ua)) {
    device = 'Tablet';
  } else if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    device = 'Mobile';
  }

  // Detect OS
  let os = 'Unknown OS';
  if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows 11/10';
  } else if (/Windows NT 6\.3/i.test(ua)) {
    os = 'Windows 8.1';
  } else if (/Windows NT 6\.1/i.test(ua)) {
    os = 'Windows 7';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
  } else if (/iPhone OS ([0-9_]+)/i.test(ua)) {
    const ver = RegExp.$1.replace(/_/g, '.');
    os = `iOS ${ver.split('.')[0] || ''}`.trim();
  } else if (/iPad.*OS ([0-9_]+)/i.test(ua)) {
    const ver = RegExp.$1.replace(/_/g, '.');
    os = `iPadOS ${ver.split('.')[0] || ''}`.trim();
  } else if (/Mac OS X ([0-9_]+)/i.test(ua)) {
    os = 'macOS';
  } else if (/Android ([0-9.]+)/i.test(ua)) {
    const ver = RegExp.$1.split('.')[0];
    os = `Android ${ver || ''}`.trim();
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  // Detect Browser
  let browser = 'Unknown Browser';
  if (/Edg\/([0-9.]+)/i.test(ua)) {
    browser = 'Edge';
  } else if (/Chrome\/([0-9.]+)/i.test(ua) && !/Edg/i.test(ua)) {
    browser = 'Chrome';
  } else if (/Firefox\/([0-9.]+)/i.test(ua)) {
    browser = 'Firefox';
  } else if (/Version\/([0-9.]+).*Safari/i.test(ua) && !/Chrome/i.test(ua)) {
    browser = 'Safari';
  } else if (/OPR|Opera/i.test(ua)) {
    browser = 'Opera';
  } else if (/Brave/i.test(ua)) {
    browser = 'Brave';
  }

  const label = `${os} · ${browser}`;

  return {
    os,
    browser,
    device,
    label,
  };
}

