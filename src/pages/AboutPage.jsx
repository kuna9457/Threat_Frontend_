import React from 'react';
import { ShieldAlert, Waypoints, Scale, MailCheck, Database, Code2, User, Tag } from 'lucide-react';

export const APP_VERSION = 'v1.0.8';

export default function AboutPage() {
  return (
    <div>
      <div
        className="card"
        style={{
          textAlign: 'center',
          padding: '34px 28px',
          borderTop: '5px solid var(--icici-orange)',
        }}
      >
        <img
          src="/logo.png"
          alt="Threat Platform Logo"
          style={{
            width: 110,
            height: 110,
            borderRadius: '50%',
            objectFit: 'cover',
            boxShadow: '0 6px 22px rgba(28, 62, 115, 0.22)',
            marginBottom: 16,
          }}
        />
        <h2 style={{ margin: '0 0 6px 0', color: 'var(--icici-navy)', fontSize: '1.55rem', fontWeight: 800 }}>
          ICICI Bank &mdash; Cyber Threat Intelligence Platform
        </h2>
        <p style={{ margin: '0 auto 18px auto', color: 'var(--text-muted)', maxWidth: 640, fontSize: '0.92rem' }}>
          Unified enterprise platform for automated URL threat intelligence, API vs. Forward Proxy routing
          classification, risk exception evaluation, email authentication governance, and IPAT asset compliance.
        </p>

        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 12,
            marginTop: 6,
          }}
        >
          <span className="badge badge-blue" style={{ padding: '7px 16px', fontSize: '0.88rem' }}>
            <User size={15} /> Developed by Kunal Kumar
          </span>
          <span className="badge badge-amber" style={{ padding: '7px 16px', fontSize: '0.88rem' }}>
            <Tag size={15} /> Version {APP_VERSION}
          </span>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0, color: 'var(--icici-navy)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Code2 size={19} /> Platform Modules
        </h3>
        <div className="three-col">
          <div className="metric-card">
            <div className="metric-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldAlert size={14} /> Threat Scanner
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-main)', marginTop: 8, lineHeight: 1.55 }}>
              Multi-engine scanning across VirusTotal, SSLyze, AbuseIPDB, Google Safe Browsing, WHOIS, and official PDF
              report generation.
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Waypoints size={14} /> API vs Web Classifier
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-main)', marginTop: 8, lineHeight: 1.55 }}>
              Static heuristic + live HTTP probing engine separating machine-to-machine API endpoints from human web
              browsing portals.
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Scale size={14} /> Risk Assessment
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-main)', marginTop: 8, lineHeight: 1.55 }}>
              Evaluates exception requests against compensating controls to compute inherent &amp; residual risk scores.
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <MailCheck size={14} /> Email Assessment
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-main)', marginTop: 8, lineHeight: 1.55 }}>
              Automated SPF, DKIM, and DMARC validation against Section 7 counterparty whitelisting standards.
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Database size={14} /> IPAT Exception
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-main)', marginTop: 8, lineHeight: 1.55 }}>
              Monthly exception dataset tracker with CAN ID deep-dives, ARCOS/AV/EDR/Backup checks, and Excel export.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
