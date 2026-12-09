import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  Waypoints,
  Scale,
  MailCheck,
  Database,
  Info,
  CheckCircle2,
  XCircle,
  Loader2,
  Lock,
} from 'lucide-react';
import { checkBackendHealth } from '../utils/api';
import { APP_VERSION } from '../pages/AboutPage';

const NAV_ITEMS = [
  { id: 'scanner', label: 'Threat Scanner', icon: ShieldAlert },
  { id: 'classifier', label: 'API vs Web URL Classifier', icon: Waypoints },
  { id: 'risk', label: 'Enterprise Risk Assessment', icon: Scale },
  { id: 'email', label: 'Email Assessment', icon: MailCheck },
  { id: 'ipat', label: 'IPAT Exception', icon: Database },
];

export default function Layout({
  activeTab,
  onSelectTab,
  apiUrl,
  onApiUrlChange,
  pageTitle,
  children,
}) {
  const [health, setHealth] = useState('checking');

  useEffect(() => {
    let active = true;
    setHealth('checking');
    const timer = setTimeout(() => {
      checkBackendHealth(apiUrl)
        .then(() => {
          if (active) setHealth('ok');
        })
        .catch(() => {
          if (active) setHealth('err');
        });
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [apiUrl]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <img
            src="/logo.png"
            alt="Platform Logo"
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              objectFit: 'cover',
              marginBottom: 8,
              border: '2px solid rgba(243, 114, 36, 0.75)',
            }}
          />
          <div className="sidebar-brand-title">ICICI Bank</div>
          <div className="sidebar-brand-sub">Information Security Group</div>
        </div>

        <div className="sidebar-section-title">🧭 Navigation</div>
        <nav className="nav-list">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <hr className="sidebar-divider" />

        <div className="sidebar-section-title">⚙️ Backend Settings</div>
        <label
          htmlFor="backend-api-input"
          style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.75)', marginBottom: 6, display: 'block' }}
        >
          Backend API URL (Render / Local)
        </label>
        <input
          id="backend-api-input"
          className="sidebar-input"
          value={apiUrl}
          onChange={(e) => onApiUrlChange(e.target.value)}
          placeholder="https://your-app.onrender.com/api/v1"
        />

        <div>
          {health === 'checking' && (
            <span className="status-pill checking">
              <Loader2 size={13} /> Checking backend...
            </span>
          )}
          {health === 'ok' && (
            <span className="status-pill ok">
              <CheckCircle2 size={13} /> Backend Connected
            </span>
          )}
          {health === 'err' && (
            <span className="status-pill err">
              <XCircle size={13} /> Backend Unreachable
            </span>
          )}
        </div>

        <hr className="sidebar-divider" />

        <div className="sidebar-section-title">ℹ️ About</div>
        <button
          type="button"
          className={`nav-item ${activeTab === 'about' ? 'active' : ''}`}
          onClick={() => onSelectTab('about')}
        >
          <Info size={17} />
          <span>About Platform</span>
        </button>
        <div
          style={{
            marginTop: 8,
            padding: '10px 12px',
            borderRadius: 10,
            background: 'rgba(255, 255, 255, 0.07)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            fontSize: '0.78rem',
            lineHeight: 1.5,
          }}
        >
          <div style={{ color: '#FFFFFF', fontWeight: 700 }}>Developed by Kunal Kumar</div>
          <div style={{ color: 'var(--icici-orange)', fontWeight: 700, marginTop: 2 }}>
            Version {APP_VERSION}
          </div>
        </div>

        <hr className="sidebar-divider" />

        <div className="sidebar-section-title">Intelligence Sources</div>
        <ul className="intel-list">
          <li>VirusTotal (90+ engines)</li>
          <li>WHOIS / Domain Age</li>
          <li>Google Safe Browsing</li>
          <li>URLScan.io</li>
          <li>AbuseIPDB</li>
          <li>SSL Labs &amp; SSLyze</li>
          <li>MX / DNS Analysis</li>
          <li>API vs Web Routing Engine</li>
        </ul>

        <div className="sidebar-footer">
          ICICI Bank Ltd. &copy; {new Date().getFullYear()}
          <br />
          For Authorised Personnel Only &bull; {APP_VERSION}
        </div>
      </aside>

      <main className="main-content">
        <header className="icici-header">
          <div>
            <h1>ICICI Bank &mdash; {pageTitle}</h1>
            <p>Information Security Group &nbsp;&bull;&nbsp; Cyber Risk &amp; Intelligence Unit</p>
          </div>
          <div className="icici-dept-tag">
            <Lock size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
            Internal Use Only
          </div>
        </header>

        <div className="confidential-banner">
          🔐 &nbsp; STRICTLY CONFIDENTIAL — FOR AUTHORISED ICICI BANK PERSONNEL ONLY
        </div>

        {children}

        <footer className="icici-footer">
          <span className="accent">ICICI Bank Limited</span> &nbsp;|&nbsp; Information Security Group &nbsp;|&nbsp;
          Cyber Risk &amp; Intelligence Unit &nbsp;|&nbsp; Confidential &mdash; For Internal Use Only
          <br />
          <span style={{ color: 'rgba(255,255,255,0.48)', fontSize: '0.68rem' }}>
            Developed by Kunal Kumar &bull; Version {APP_VERSION} &bull; Powered by VirusTotal &bull; SSL Labs &bull;
            SSLyze &bull; URLScan &bull; AbuseIPDB
          </span>
        </footer>
      </main>
    </div>
  );
}
