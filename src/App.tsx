import { ChangeEvent, useEffect, useMemo, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import * as XLSX from 'xlsx';

type Step = 1 | 2 | 25 | 3 | 4;
type Contact = {
  id: number;
  phone: string;
  name: string;
  chat_id: string;
  custom_name: string;
  included: boolean;
};

const SESSION_ID_KEY = 'wa_session_id';
const CONTACTS_KEY = 'contacts';
const TEMPLATE_KEY = 'template';
const IMAGE_KEY = 'image';

const TEMPLATES = [
  'السلام عليكم {{name}}\nكل عام وأنتم بخير\nعيدكم مبارك',
  'عيد مبارك {{name}}\nتقبل الله منا ومنكم صالح الأعمال',
  'كل سنة وأنت طيب {{name}}',
];

function getSessionId() {
  const existing = localStorage.getItem(SESSION_ID_KEY);
  if (existing) return existing;
  const sid = crypto.randomUUID();
  localStorage.setItem(SESSION_ID_KEY, sid);
  return sid;
}

function getDisplayName(contact: Contact) {
  return (contact.custom_name || contact.name || contact.phone || '').trim();
}

function safeJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try { return JSON.parse(value) as T; } catch { return fallback; }
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [sessionId] = useState(() => getSessionId());
  const [activeStep, setActiveStep] = useState<Step>(1);
  const [connected, setConnected] = useState(false);
  const [syncCount, setSyncCount] = useState(0);
  const [syncDone, setSyncDone] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contact[]>(() => safeJson(localStorage.getItem(CONTACTS_KEY), []));
  const [search, setSearch] = useState('');
  const [template, setTemplate] = useState(localStorage.getItem(TEMPLATE_KEY) || TEMPLATES[0]);
  const [image, setImage] = useState<string | null>(localStorage.getItem(IMAGE_KEY));
  const [nameInput, setNameInput] = useState('محمد أحمد علي');
  const [namePreview, setNamePreview] = useState('');
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState({ sent: 0, failed: 0, current: '' });
  const [liveLogs, setLiveLogs] = useState<string[]>([]);

  useEffect(() => {
    const s = io();
    setSocket(s);
    s.emit('connect-wa', { sessionId });
    s.on('qr', (data: string) => setQr(data));
    s.on('status', (data: { connected: boolean }) => setConnected(data.connected));
    s.on('sync-progress', (payload: { count?: number; done?: boolean }) => {
      if (typeof payload?.count === 'number') setSyncCount(payload.count);
      if (typeof payload?.done === 'boolean') setSyncDone(payload.done);
      void (async () => {
        const response = await fetch(`/api/contacts?sid=${sessionId}`);
        const contactData = await response.json();
        if (Array.isArray(contactData.contacts)) {
          const existing = Object.fromEntries(contacts.map((c) => [c.chat_id, c]));
          const merged = contactData.contacts.map((c: any) => ({
            id: c.id,
            phone: c.phone,
            name: c.name,
            chat_id: c.chat_id,
            custom_name: existing[c.chat_id]?.custom_name || '',
            included: existing[c.chat_id]?.included ?? true,
          }));
          setContacts(merged);
        }
      })();
    });
    return () => {
      s.disconnect();
    };
  }, [sessionId]);

  useEffect(() => { localStorage.setItem(CONTACTS_KEY, JSON.stringify(contacts)); }, [contacts]);
  useEffect(() => { localStorage.setItem(TEMPLATE_KEY, template); }, [template]);
  useEffect(() => { if (image) localStorage.setItem(IMAGE_KEY, image); else localStorage.removeItem(IMAGE_KEY); }, [image]);

  const filteredContacts = useMemo(() => contacts.filter((c) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search) || c.custom_name.toLowerCase().includes(search.toLowerCase())), [contacts, search]);
  const includedContacts = useMemo(() => contacts.filter((c) => c.included), [contacts]);
  const sendReady = useMemo(() => includedContacts.filter((c) => getDisplayName(c)), [includedContacts]);

  async function loadContacts() {
    const res = await fetch(`/api/contacts?sid=${sessionId}`);
    const data = await res.json();
    const existing = Object.fromEntries(contacts.map((c) => [c.chat_id, c]));
    setContacts((data.contacts || []).map((c: any) => ({
      id: c.id,
      phone: c.phone,
      name: c.name,
      chat_id: c.chat_id,
      custom_name: existing[c.chat_id]?.custom_name || '',
      included: existing[c.chat_id]?.included ?? true,
    })));
    setActiveStep(2);
  }

  async function previewName() {
    const res = await fetch('/api/name-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ names: [nameInput] }) });
    const data = await res.json();
    setNamePreview(data.results?.[0]?.processed || '');
  }

  function updateContact(chatId: string, patch: Partial<Contact>) {
    setContacts((prev) => prev.map((c) => (c.chat_id === chatId ? { ...c, ...patch } : c)));
    socket?.emit('contact-update', { sessionId, chatId, ...patch });
  }

  async function sendOne(chatId: string, message: string) {
    await fetch('/api/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sessionId, chatId, message, image }) });
  }

  async function sendTest() {
    const contact = sendReady[0];
    if (!contact) return;
    await sendOne(contact.chat_id, template.replace(/\{\{name\}\}/g, getDisplayName(contact)));
  }

  async function sendAll() {
    if (!sendReady.length) return;
    setSending(true);
    setProgress({ sent: 0, failed: 0, current: '' });
    for (const contact of sendReady) {
      const message = template.replace(/\{\{name\}\}/g, getDisplayName(contact));
      try {
        await sendOne(contact.chat_id, message);
        setProgress((p) => ({ ...p, sent: p.sent + 1, current: getDisplayName(contact) }));
        setLiveLogs((logs) => [`✓ ${getDisplayName(contact)} (${contact.phone})`, ...logs].slice(0, 50));
      } catch (error) {
        setProgress((p) => ({ ...p, failed: p.failed + 1, current: getDisplayName(contact) }));
        setLiveLogs((logs) => [`✗ ${getDisplayName(contact)} — ${error instanceof Error ? error.message : 'Failed'}`, ...logs].slice(0, 50));
      }
      await new Promise((r) => setTimeout(r, 1000));
    }
    setSending(false);
  }

  async function handleImportExcel(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]]);
    const lookup = new Map(rows.map((row) => [String(row.chat_id || `${row.phone}@s.whatsapp.net`), String(row.custom_name || '').trim()]));
    setContacts((prev) => prev.map((c) => ({ ...c, custom_name: lookup.get(c.chat_id) || c.custom_name })));
    event.target.value = '';
  }

  async function exportExcel() {
    const rows = contacts.filter((c) => c.included).map((c, index) => ({ '#': index + 1, phone: c.phone, name: c.name, chat_id: c.chat_id, custom_name: c.custom_name }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Contacts');
    XLSX.writeFile(wb, 'contacts.xlsx');
  }

  async function logout() {
    await fetch('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sid: sessionId }) });
    localStorage.removeItem(CONTACTS_KEY);
    localStorage.removeItem(TEMPLATE_KEY);
    localStorage.removeItem(IMAGE_KEY);
    localStorage.removeItem(SESSION_ID_KEY);
    setContacts([]);
    setTemplate(TEMPLATES[0]);
    setImage(null);
    setQr(null);
    setConnected(false);
    setSyncCount(0);
    setSyncDone(false);
  }

  const stepClass = (step: Step) => activeStep === step ? 'step active' : 'step';

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">TypeScript + React migration</p>
          <h1>WhatsApp Bulk Sender</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="badge">{connected ? 'Connected' : 'Disconnected'}</span>
          <button className="step" onClick={logout}>Logout</button>
        </div>
      </header>

      <section className="card">
        <div className="step-row">
          <button className={stepClass(1)} onClick={() => setActiveStep(1)}>1. Connect</button>
          <button className={stepClass(2)} onClick={() => setActiveStep(2)}>2. Contacts</button>
          <button className={stepClass(25)} onClick={() => setActiveStep(25)}>2.5. Names</button>
          <button className={stepClass(3)} onClick={() => setActiveStep(3)}>3. Message</button>
          <button className={stepClass(4)} onClick={() => setActiveStep(4)}>4. Send</button>
        </div>

        {activeStep === 1 && (
          <div>
            <h2>Connect</h2>
            {qr ? <img src={qr} alt="QR" style={{ maxWidth: 260 }} /> : <p className="muted">Waiting for QR code...</p>}
            <p className="muted">Sync: <b>{syncCount}</b> contacts {syncDone ? '(done)' : '(in progress)'}</p>
            <button className="step active" onClick={loadContacts}>Load Contacts</button>
          </div>
        )}

        {activeStep === 2 && (
          <div>
            <h2>Contacts</h2>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search contacts" className="search-box" />
            <div className="toolbar">
              <button className="step" onClick={() => setContacts((prev) => prev.map((c) => ({ ...c, included: true }))) }>Include all</button>
              <button className="step" onClick={() => setContacts((prev) => prev.map((c) => ({ ...c, included: false }))) }>Exclude all</button>
              <button className="step" onClick={exportExcel}>Export Excel</button>
              <label className="step" style={{ cursor: 'pointer' }}>Import Excel<input type="file" accept=".xlsx,.xls" hidden onChange={handleImportExcel} /></label>
            </div>
            <div className="contact-count">Showing <b>{filteredContacts.length}</b> of {contacts.length}</div>
            <p className="muted">Named: <b>{contacts.filter((c) => c.custom_name).length}</b></p>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Include</th><th>#</th><th>Phone</th><th>Name</th><th>Custom</th></tr></thead>
                <tbody>
                  {filteredContacts.map((c) => (
                    <tr key={c.chat_id} className={c.included ? '' : 'excluded'}>
                      <td><button className={c.included ? 'toggle-include on' : 'toggle-include off'} onClick={() => updateContact(c.chat_id, { included: !c.included })} /></td>
                      <td>{c.id}</td>
                      <td>{c.phone}</td>
                      <td>{c.name || '—'}</td>
                      <td><input className="custom-name-input" value={c.custom_name} onChange={(e) => updateContact(c.chat_id, { custom_name: e.target.value })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeStep === 25 && (
          <div>
            <h2>Name processing</h2>
            <div className="toolbar">
              <input className="search-box" value={nameInput} onChange={(e) => setNameInput(e.target.value)} />
              <button className="step" onClick={previewName}>Preview</button>
            </div>
            <p className="muted">Processed: <b>{namePreview || '—'}</b></p>
            <button className="step active" onClick={() => setContacts((prev) => prev.map((c) => c.included ? { ...c, custom_name: c.custom_name || c.name.split(' ')[0] || c.custom_name } : c))}>Apply simple first-name rule</button>
          </div>
        )}

        {activeStep === 3 && (
          <div>
            <h2>Message</h2>
            <p className="muted">Use <b>{'{{name}}'}</b> in the template to personalize each message.</p>
            <textarea className="template-area" value={template} onChange={(e) => setTemplate(e.target.value)} />
            <div className="toolbar">
              {TEMPLATES.map((tpl) => <button key={tpl} className="step" onClick={() => setTemplate(tpl)}>Template</button>)}
            </div>
            {image && <img src={image} alt="Selected" style={{ maxWidth: 200 }} />}
            <input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setImage(await readFileAsDataUrl(file)); }} />
            <div className="preview-box"><div className="preview-label">Preview</div><div className="preview-bubble">{template.replace(/\{\{name\}\}/g, sendReady[0] ? getDisplayName(sendReady[0]) : 'محمد')}</div></div>
          </div>
        )}

        {activeStep === 4 && (
          <div>
            <h2>Send</h2>
            <p className="muted">Ready: <b>{sendReady.length}</b> · Included: <b>{includedContacts.length}</b></p>
            <button className="step active" onClick={sendTest} disabled={!sendReady.length}>Send test</button>
            <button className="step active" onClick={sendAll} disabled={sending || !sendReady.length}>{sending ? 'Sending...' : 'Send all'}</button>
            <div className="progress-wrap active">
              <div className="progress-text"><span>{progress.sent} sent</span><span>{progress.current}</span><span>{progress.failed} failed</span></div>
            </div>
            <div className="log-box">
              {liveLogs.map((log) => <div key={log} className="log-entry">{log}</div>)}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
