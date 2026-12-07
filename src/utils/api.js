import * as XLSX from 'xlsx';

const STORAGE_API_KEY = 'icici_threat_api_url';

export function getDefaultApiUrl() {
  const saved = localStorage.getItem(STORAGE_API_KEY);
  if (saved && saved.trim()) return saved.trim().replace(/\/+$/, '');
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl && envUrl.trim()) return envUrl.trim().replace(/\/+$/, '');
  return 'http://localhost:8001/api/v1';
}

export function saveApiUrl(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  localStorage.setItem(STORAGE_API_KEY, clean);
  return clean;
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    let msg = `HTTP ${res.status} ${res.statusText}`;
    try {
      const data = await res.json();
      if (data?.detail) msg = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }
  return res.json();
}

export async function checkBackendHealth(apiUrl) {
  return requestJson(`${apiUrl}/health`, { method: 'GET' });
}

export async function scanSingleUrl(apiUrl, targetUrl) {
  const q = encodeURIComponent(targetUrl);
  return requestJson(`${apiUrl}/scan-url?url=${q}`, { method: 'POST' });
}

export async function downloadPdfReport(apiUrl, payload) {
  const res = await fetch(`${apiUrl}/report/pdf`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  return res.blob();
}

export async function classifyUrlsApi(apiUrl, urls, probe = true, timeout = 6) {
  return requestJson(`${apiUrl}/classify-urls`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls, probe, timeout }),
  });
}

export async function assessRiskApi(apiUrl, payload) {
  return requestJson(`${apiUrl}/assess-risk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function validateSingleDomainApi(apiUrl, payload) {
  return requestJson(`${apiUrl}/validate-domain`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function validateBatchDomainsApi(apiUrl, payload) {
  return requestJson(`${apiUrl}/validate-batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

// Pure client-side static fallback for API vs Web URL Classifier
// Used automatically if user turns off Live Probe or backend is unreachable.
export function classifyUrlStaticFallback(rawUrl, probeNote = 'Static browser-side evaluation (live probe disabled or backend unreachable)') {
  let cleanUrl = rawUrl.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    cleanUrl = 'https://' + cleanUrl;
  }

  let parsed;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    return {
      url: cleanUrl,
      raw_url: rawUrl.trim(),
      host: '—',
      score: 50,
      static_points: 0,
      dynamic_points: 0,
      short_label: 'Ambiguous / Hybrid',
      category: 'AMBIGUOUS / HYBRID ENDPOINT',
      routing: 'INSPECT CLIENT HEADERS AT INGRESS',
      policy: ['Invalid URL format; verify manually.'],
      status_code: null,
      content_type: '—',
      evidence: ['[ERROR] Invalid URL syntax'],
    };
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();
  const query = parsed.search.replace(/^\?/, '').toLowerCase();
  const fullRes = path + (query ? '?' + query : '');

  let points = 0;
  const findings = [];

  const apiHosts = [
    /(^|\.)(api[a-z0-9\-_]*|gateway[a-z0-9\-_]*|rest[a-z0-9\-_]*|apigee|grpc|ws|webservices|esign[a-z0-9\-_]*)\./,
    /(^|\.)(connect|services|microservices|b2b|integration|partner-api)\./,
    /execute-api\.[a-z0-9\-]+\.amazonaws\.com/,
    /\.cloudfunctions\.net/,
    /\.lambda-url\.[a-z0-9\-]+\.on\.aws/,
  ];
  const webHosts = [
    /(^|\.)([a-z0-9\-_]*portal[a-z0-9\-_]*|www[a-z0-9\-_]*|web[a-z0-9\-_]*|app[a-z0-9\-_]*|dashboard[a-z0-9\-_]*|admin[a-z0-9\-_]*)\./,
    /(^|\.)(help|docs|support|static|assets|careers)\./,
  ];
  const apiPaths = [
    /\/(api|apis|rest|v\d+|graphql|grpc|rpc|webhook|webhooks)\//,
    /\/(oauth|oauth2|auth|authenticate)\//,
    /\/(payment|payments|order|orders|transaction|transactions|verify|inquiry|eotp|checkout|transfer|esign|kyc)\//,
    /\/(webservices|endpoints|services|soap)\//,
    /\/(hunter|recordoutcomes|crosscore|decisionanalytics)\//,
  ];
  const webPaths = [
    /\/(home|index|dashboard|console|portal|ui|view|page|login|signin|signup|logout)\//,
    /\/(downloads|resources|assets|images|css|js|faq|about|contact|help)\//,
  ];
  const apiExts = /\.(json|xml|svc|asmx|wsdl|action|proto|schema)(\?|$)/;
  const webExts = /\.(html|htm|jsp|asp|aspx|php|css|js|png|jpg|jpeg|svg|ico|pdf|zip|docx?)(\?|$)/;
  const apiQuery = /(api_key|access_token|client_id|format=json|format=xml|wsdl|service=)/;

  for (const re of apiHosts) {
    if (re.test(host)) {
      points += 30;
      findings.push(`[+30] Hostname matches API naming pattern: '${host}'`);
      break;
    }
  }
  for (const re of webHosts) {
    if (re.test(host)) {
      points -= 15;
      findings.push(`[-15] Hostname indicates human portal/web browsing: '${host}'`);
      break;
    }
  }
  for (const re of apiPaths) {
    if (re.test(path)) {
      points += 30;
      findings.push(`[+30] URI path contains API resource pattern`);
      break;
    }
  }
  for (const re of webPaths) {
    if (re.test(path)) {
      points -= 15;
      findings.push(`[-15] URI path contains human UI/web portal keyword`);
      break;
    }
  }
  if (apiExts.test(fullRes)) {
    points += 20;
    findings.push('[+20] File extension indicates API/SOAP/WSDL endpoint');
  } else if (webExts.test(fullRes)) {
    points -= 20;
    findings.push('[-20] Extension indicates static asset / interactive web page');
  }
  if (apiQuery.test(query)) {
    points += 15;
    findings.push('[+15] Query parameter typical of API invocation');
  }
  if (parsed.port && !['80', '443'].includes(parsed.port)) {
    points += 10;
    findings.push(`[+10] Non-standard web port (${parsed.port}) commonly used for microservices`);
  }
  if (findings.length === 0) {
    findings.push('[0] Neutral URL structure (no strong static API or portal patterns)');
  }
  findings.push(`[INFO] ${probeNote}`);

  const score = Math.max(0, Math.min(100, 50 + points));
  let short_label = 'Ambiguous / Hybrid';
  let category = 'AMBIGUOUS / HYBRID ENDPOINT';
  let routing = 'INSPECT CLIENT HEADERS AT INGRESS';
  let policy = [
    'Dynamic Routing: Route to API Gateway if Accept: application/json or Authorization header is present.',
    'Route to Forward Proxy if modern browser headers (Sec-Fetch-Dest, Sec-CH-UA) are detected.',
  ];

  if (score >= 60) {
    short_label = 'API Calling URL';
    category = 'API CALLING URL (MACHINE-TO-MACHINE)';
    routing = 'ROUTE TO API GATEWAY';
    policy = [
      'mTLS / Client Certs: Passthrough or terminate at API Gateway (do not proxy-intercept).',
      'Authentication: Enforce OAuth2 / JWT / API Key validation.',
      'Rate Limiting: Throttle per partner / client ID quota.',
      'WAF Inspection: Inspect against OWASP API Top 10 (BOLA, payload injection).',
    ];
  } else if (score <= 40) {
    short_label = 'Normal Web Browser URL';
    category = 'WEB BROWSING URL (HUMAN / PORTAL)';
    routing = 'ROUTE TO FORWARD PROXY / SWG (e.g. Zscaler / Blue Coat)';
    policy = [
      'SSL Inspection: Enable standard proxy decryption & deep packet inspection.',
      'URL Filtering: Apply enterprise URL category & reputation policies.',
      'Threat Defense: Route through antivirus & DLP document sandboxing.',
      'User Authentication: Authenticate via corporate SSO / Captive Portal.',
    ];
  }

  return {
    url: cleanUrl,
    raw_url: rawUrl.trim(),
    host,
    score,
    static_points: points,
    dynamic_points: 0,
    short_label,
    category,
    routing,
    policy,
    status_code: null,
    content_type: '—',
    evidence: findings,
  };
}

export function exportRowsToExcel(rows, filename, sheetName = 'Report') {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

export function exportRowsToCsv(rows, filename) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
