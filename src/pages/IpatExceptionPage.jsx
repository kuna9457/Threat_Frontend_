import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, Download, FileSpreadsheet } from 'lucide-react';
import baselineData from '../data/ipatBaseline.json';
import { exportRowsToExcel, exportRowsToCsv } from '../utils/api';

const STORAGE_KEY = 'icici_ipat_datasets_v1';

function cleanCanId(val) {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  if (!s || s.toLowerCase() === 'nan') return '';
  const n = Number(s);
  if (!Number.isNaN(n) && Number.isInteger(n) && !s.includes('.')) return String(n);
  if (!Number.isNaN(n) && Number.isInteger(n)) return String(Math.trunc(n));
  return s;
}

function normalizeRecords(rows) {
  return rows.map((row) => {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
      const key = String(k).trim();
      let val = v === null || v === undefined || String(v).trim() === '' || String(v).toLowerCase() === 'nan'
        ? '—'
        : String(v).trim();
      if (key === 'CAN ID') val = cleanCanId(v) || '—';
      out[key] = val;
    }
    return out;
  });
}

function loadSavedDatasets() {
  const base = {
    id: 'baseline',
    label: `📁 Baseline Initial Dataset (${baselineData.records.length} records)`,
    records: normalizeRecords(baselineData.records),
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return [...parsed, base];
      }
    }
  } catch {
    // ignore storage errors
  }
  return [base];
}

function uniqueSorted(records, field) {
  const set = new Set();
  for (const r of records) {
    const v = r[field];
    if (v && v !== '—') set.add(v);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

export default function IpatExceptionPage() {
  const [datasets, setDatasets] = useState(loadSavedDatasets);
  const [selectedDsId, setSelectedDsId] = useState(() => loadSavedDatasets()[0].id);
  const [selectedCan, setSelectedCan] = useState('All');
  const [uploadMsg, setUploadMsg] = useState('');

  // Dynamic column filters
  const [fCan, setFCan] = useState('All');
  const [fApp, setFApp] = useState('All');
  const [fEnv, setFEnv] = useState('All');
  const [fZone, setFZone] = useState('All');
  const [fOs, setFOs] = useState('All');
  const [fCloud, setFCloud] = useState('All');
  const [fArcos, setFArcos] = useState('All');
  const [fEdr, setFEdr] = useState('All');
  const [searchKw, setSearchKw] = useState('');

  const activeDs = datasets.find((d) => d.id === selectedDsId) || datasets[0];
  const records = activeDs?.records || [];

  async function handleMonthlyUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '—' });
      const normalized = normalizeRecords(rawRows);
      if (normalized.length === 0) {
        setUploadMsg('❌ Uploaded Excel file contains no rows.');
        return;
      }

      const nowStr = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      const newDs = {
        id: `upload_${Date.now()}`,
        label: `📅 Monthly Upload: ${nowStr} (${file.name}) — ${normalized.length} records`,
        records: normalized,
      };
      const customUploads = [newDs, ...datasets.filter((d) => d.id !== 'baseline')];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(customUploads));
      } catch {
        // ignore quota errors
      }
      setDatasets([newDs, ...datasets.filter((d) => d.id !== newDs.id)]);
      setSelectedDsId(newDs.id);
      setSelectedCan('All');
      setUploadMsg(`✅ Saved and loaded ${normalized.length} records from ${file.name}!`);
    } catch (err) {
      setUploadMsg(`❌ Upload failed: ${err.message}`);
    }
  }

  const uniqueCans = useMemo(() => uniqueSorted(records, 'CAN ID'), [records]);
  const uniqueApps = useMemo(() => uniqueSorted(records, 'APPLICATION NAME'), [records]);
  const uniqueEnvs = useMemo(() => uniqueSorted(records, 'ENVIRONMENT'), [records]);
  const uniqueZones = useMemo(() => uniqueSorted(records, 'HOST ZONE'), [records]);
  const uniqueOs = useMemo(() => uniqueSorted(records, 'OS_TYPE'), [records]);
  const uniqueCloud = useMemo(() => uniqueSorted(records, 'CLOUD'), [records]);
  const uniqueArcos = useMemo(() => uniqueSorted(records, 'Available in ARCOS'), [records]);
  const uniqueEdr = useMemo(() => uniqueSorted(records, 'Is EDR Enabled'), [records]);

  const prodCount = records.filter((r) => (r.ENVIRONMENT || '').toUpperCase() === 'PRODUCTION').length;
  const cloudCount = records.filter((r) => (r.CLOUD || '').toUpperCase() === 'YES').length;

  const canDetail = useMemo(() => {
    if (selectedCan === 'All') return null;
    const sub = records.filter((r) => r['CAN ID'] === selectedCan);
    if (sub.length === 0) return null;
    const joinUniq = (field) => {
      const vals = uniqueSorted(sub, field);
      return vals.length ? vals.join(', ') : '—';
    };
    return {
      canId: selectedCan,
      appName: sub[0]['APPLICATION NAME'] || '—',
      userId: sub[0]['User ID'] || '—',
      totalServers: sub.length,
      environments: joinUniq('ENVIRONMENT'),
      zones: joinUniq('HOST ZONE'),
      cloud: joinUniq('CLOUD'),
      osTypes: joinUniq('OS_TYPE'),
      avTypes: joinUniq('AV.Antivirus Type'),
      avUpdates: joinUniq('AV.Security Update Status (N-5)'),
      avLastComm: joinUniq('AV.Last Communication'),
      arcosAvail: joinUniq('Available in ARCOS'),
      arcosPass: joinUniq('Password changed'),
      edrEnabled: joinUniq('Is EDR Enabled'),
      preventionPolicy: joinUniq('Assigned Prevention Policy'),
      backupTime: joinUniq('BACKUP.End Time'),
      rows: sub,
    };
  }, [records, selectedCan]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (fCan !== 'All' && r['CAN ID'] !== fCan) return false;
      if (fApp !== 'All' && r['APPLICATION NAME'] !== fApp) return false;
      if (fEnv !== 'All' && r['ENVIRONMENT'] !== fEnv) return false;
      if (fZone !== 'All' && r['HOST ZONE'] !== fZone) return false;
      if (fOs !== 'All' && r['OS_TYPE'] !== fOs) return false;
      if (fCloud !== 'All' && r['CLOUD'] !== fCloud) return false;
      if (fArcos !== 'All' && r['Available in ARCOS'] !== fArcos) return false;
      if (fEdr !== 'All' && r['Is EDR Enabled'] !== fEdr) return false;
      if (searchKw.trim()) {
        const kw = searchKw.trim().toLowerCase();
        return Object.values(r).some((v) => String(v).toLowerCase().includes(kw));
      }
      return true;
    });
  }, [records, fCan, fApp, fEnv, fZone, fOs, fCloud, fArcos, fEdr, searchKw]);

  const columns = records.length > 0 ? Object.keys(records[0]) : [];

  return (
    <div>
      <p className="page-subtitle">
        Manage, track, and audit <strong>Monthly IPAT Security Exceptions</strong> across CAN IDs, Server Assets,
        Antivirus Compliance, ARCOS PAM, XSIAM/EDR, and Backup Policies.
      </p>

      <div className="card">
        <div className="two-col">
          <div>
            <label className="label">📅 Active Monthly Dataset</label>
            <select
              className="select"
              value={selectedDsId}
              onChange={(e) => {
                setSelectedDsId(e.target.value);
                setSelectedCan('All');
              }}
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" style={{ color: 'var(--icici-orange)' }}>
              📤 Upload New Monthly Excel (.xlsx / .xls)
            </label>
            <label className="btn btn-outline" style={{ width: '100%' }}>
              <Upload size={16} /> Select Monthly IPAT Sheet
              <input type="file" accept=".xlsx,.xls" hidden onChange={handleMonthlyUpload} />
            </label>
          </div>
        </div>
        {uploadMsg && (
          <div className={`alert ${uploadMsg.startsWith('✅') ? 'alert-success' : 'alert-error'}`}>
            {uploadMsg}
          </div>
        )}
      </div>

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Server Assets</div>
          <div className="metric-value">{records.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Unique CAN IDs</div>
          <div className="metric-value">{uniqueCans.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Applications</div>
          <div className="metric-value">{uniqueApps.length}</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Production Assets</div>
          <div className="metric-value">{prodCount}</div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Cloud Hosted</div>
          <div className="metric-value">{cloudCount}</div>
        </div>
      </div>

      <div className="card" style={{ borderTop: '4px solid var(--icici-orange)' }}>
        <h3 style={{ marginTop: 0, color: 'var(--icici-navy)' }}>🎯 CAN ID Deep-Dive &amp; Mapped Data</h3>
        <select className="select" value={selectedCan} onChange={(e) => setSelectedCan(e.target.value)}>
          <option value="All">All CAN IDs (Select one for mapped breakdown)</option>
          {uniqueCans.map((c) => (
            <option key={c} value={c}>
              CAN ID: {c}
            </option>
          ))}
        </select>

        {canDetail && (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span className="badge badge-blue">CAN ID: {canDetail.canId}</span>
                <h2 style={{ margin: '8px 0 4px 0', color: 'var(--icici-navy)' }}>{canDetail.appName}</h2>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  Owner / User ID: <strong>{canDetail.userId}</strong> &bull; Total Mapped Servers:{' '}
                  <strong>{canDetail.totalServers}</strong>
                </div>
              </div>
            </div>

            <div className="four-col" style={{ marginTop: 14 }}>
              <div className="metric-card">
                <div className="metric-label">Environments</div>
                <div className="metric-sub" style={{ color: 'var(--icici-navy)', fontSize: '0.92rem' }}>
                  {canDetail.environments}
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Host Zones</div>
                <div className="metric-sub" style={{ color: 'var(--icici-navy)', fontSize: '0.92rem' }}>
                  {canDetail.zones}
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Cloud Hosted</div>
                <div className="metric-sub" style={{ color: 'var(--icici-navy)', fontSize: '0.92rem' }}>
                  {canDetail.cloud}
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-label">OS Architecture</div>
                <div className="metric-sub" style={{ color: 'var(--icici-navy)', fontSize: '0.92rem' }}>
                  {canDetail.osTypes}
                </div>
              </div>
            </div>

            <div className="four-col" style={{ marginTop: 14 }}>
              <div className="card" style={{ marginBottom: 0, borderTop: '3px solid #2563EB' }}>
                <strong>🛡️ Control 1: Antivirus</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 8 }}>Type: {canDetail.avTypes}</div>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>N-5 Status: {canDetail.avUpdates}</div>
                <div style={{ fontSize: '0.78rem', marginTop: 4, color: 'var(--text-muted)' }}>
                  Last Comm: {canDetail.avLastComm}
                </div>
              </div>
              <div className="card" style={{ marginBottom: 0, borderTop: '3px solid var(--icici-orange)' }}>
                <strong>🔑 Control 2: ARCOS PAM</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 8 }}>Available: {canDetail.arcosAvail}</div>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>Password Changed: {canDetail.arcosPass}</div>
              </div>
              <div className="card" style={{ marginBottom: 0, borderTop: '3px solid #7C3AED' }}>
                <strong>🚨 Control 3: XSIAM / EDR</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 8 }}>EDR Enabled: {canDetail.edrEnabled}</div>
                <div style={{ fontSize: '0.82rem', marginTop: 4 }}>Policy: {canDetail.preventionPolicy}</div>
              </div>
              <div className="card" style={{ marginBottom: 0, borderTop: '3px solid #059669' }}>
                <strong>💾 Backup Policy</strong>
                <div style={{ fontSize: '0.82rem', marginTop: 8 }}>End Time: {canDetail.backupTime}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0, color: 'var(--icici-navy)' }}>🔍 Multi-Column Dynamic Filter &amp; Inventory</h3>
        <div className="four-col">
          <div>
            <label className="label">CAN ID</label>
            <select className="select" value={fCan} onChange={(e) => setFCan(e.target.value)}>
              <option value="All">All</option>
              {uniqueCans.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Application Name</label>
            <select className="select" value={fApp} onChange={(e) => setFApp(e.target.value)}>
              <option value="All">All</option>
              {uniqueApps.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Environment</label>
            <select className="select" value={fEnv} onChange={(e) => setFEnv(e.target.value)}>
              <option value="All">All</option>
              {uniqueEnvs.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Host Zone</label>
            <select className="select" value={fZone} onChange={(e) => setFZone(e.target.value)}>
              <option value="All">All</option>
              {uniqueZones.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">OS Type</label>
            <select className="select" value={fOs} onChange={(e) => setFOs(e.target.value)}>
              <option value="All">All</option>
              {uniqueOs.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Cloud Hosted</label>
            <select className="select" value={fCloud} onChange={(e) => setFCloud(e.target.value)}>
              <option value="All">All</option>
              {uniqueCloud.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Available in ARCOS</label>
            <select className="select" value={fArcos} onChange={(e) => setFArcos(e.target.value)}>
              <option value="All">All</option>
              {uniqueArcos.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Is EDR Enabled</label>
            <select className="select" value={fEdr} onChange={(e) => setFEdr(e.target.value)}>
              <option value="All">All</option>
              {uniqueEdr.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <input
            className="input"
            placeholder="🔎 Search Server IP, Host Name, CAN ID, or Application..."
            value={searchKw}
            onChange={(e) => setSearchKw(e.target.value)}
          />
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', fontWeight: 600, margin: '10px 0' }}>
          Showing <strong>{filteredRecords.length}</strong> of <strong>{records.length}</strong> server records.
        </div>

        <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRecords.map((row, idx) => (
                <tr key={idx}>
                  {columns.map((col) => (
                    <td key={col}>{row[col] ?? '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="btn-row" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() =>
              exportRowsToExcel(
                filteredRecords,
                `IPAT_Exception_Report_${new Date().toISOString().slice(0, 10)}.xlsx`,
                'IPAT_Exceptions'
              )
            }
          >
            <FileSpreadsheet size={16} /> Download Excel (.xlsx)
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() =>
              exportRowsToCsv(
                filteredRecords,
                `IPAT_Exception_Report_${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
          >
            <Download size={16} /> Download CSV (.csv)
          </button>
        </div>
      </div>
    </div>
  );
}
