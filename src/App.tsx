import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import * as XLSX from 'xlsx';

type Step = 1 | 2 | 25 | 3 | 4;
type Lang = 'ar' | 'en';
type Contact = {
  id: number;
  phone: string;
  name: string;
  chat_id: string;
  custom_name: string;
  included: boolean;
};
type ProcessingOptions = {
  extractFirst: boolean;
  arabicOnly: boolean;
  removeTitles: boolean;
  maxLength: number | null;
};
type TemplateCard = { tag: string; title: string; text: string };
type MediaItem = { label: string; file: string };

const SESSION_ID_KEY = 'wa_session_id';
const CONTACTS_KEY = 'contacts';
const TEMPLATE_KEY = 'template';
const IMAGE_KEY = 'image';
const LANG_KEY = 'lang';
const GALLERY_KEY = 'gallery_idx';

const I18N = {
  ar: {
    title: 'مرسل رسائل واتساب',
    connected: 'متصل',
    disconnected: 'غير متصل',
    step_connect: 'الاتصال',
    step_contacts: 'جهات الاتصال',
    step_names: 'معالجة الأسماء',
    step_message: 'الرسالة',
    step_send: 'الإرسال',
    connect_title: 'اربط حساب واتساب',
    qr_waiting: 'في انتظار رمز QR...',
    connected_syncing: 'متصل! جاري مزامنة جهات الاتصال...',
    load_contacts_btn: 'تحميل جهات الاتصال →',
    logout_btn: 'تسجيل خروج',
    contacts_title: 'اختر جهات الاتصال وسمّهم',
    search_placeholder: '🔍 ابحث بالاسم أو رقم الجوال...',
    include_all: 'تضمين الكل',
    exclude_all: 'استثناء الكل',
    export_excel: 'تصدير Excel',
    import_excel: 'استيراد Excel',
    th_include: 'تضمين',
    th_phone: 'الجوال',
    th_name: 'الاسم',
    th_custom_name: 'اسمك له',
    custom_name_ph: 'كيف تناديه...',
    next_names: 'التالي: معالجة الأسماء →',
    names_title: 'معالجة الأسماء تلقائيًا',
    names_description: 'املأ حقل "اسمك له" تلقائيًا بناءً على شروط محددة:',
    extract_first: 'استخراج الاسم الأول فقط',
    arabic_only: 'الأسماء العربية فقط',
    remove_titles: 'إزالة الألقاب (دكتور، شيخ، إلخ)',
    max_length_label: 'الحد الأقصى لطول الاسم:',
    test_names: 'اختبار المعالجة:',
    test_btn: 'اختبار',
    process_all_btn: '🚀 معالجة جميع الأسماء',
    preview_btn: '👀 معاينة التغييرات',
    clear_all_btn: '🗑️ مسح الكل',
    preview_changes: 'معاينة التغييرات',
    th_original_name: 'الاسم الأصلي',
    th_processed_name: 'الاسم المعالج',
    th_status: 'الحالة',
    apply_changes: 'تطبيق التغييرات',
    cancel: 'إلغاء',
    next_message: 'التالي: كتابة الرسالة →',
    contact_count: (shown: number, total: number, inc: number, named: number) => `عرض <b>${shown}</b> من ${total} جهة اتصال · <b>${inc}</b> مضمنة · <b>${named}</b> مسماة`,
    message_title: 'قالب الرسالة',
    pick_template: 'اختر قالب جاهز أو اكتب رسالتك:',
    or_edit: 'أو عدّل الرسالة يدويًا:',
    template_hint: 'استخدم <b>{{name}}</b> في المكان الذي تريد أن يظهر فيه الاسم.',
    attach_image: '🖼️ إرفاق صورة (اختياري)',
    upload_custom: 'رفع صورة',
    remove_img: '✕ إزالة',
    no_image: 'بدون صورة',
    selected_image: 'الصورة المختارة:',
    preview: 'معاينة',
    next_send: 'التالي: مراجعة وإرسال →',
    summary: 'الملخص',
    total_recipients: 'إجمالي المستلمين',
    with_name: 'باسم مخصص',
    without_name: 'بدون اسم (يتم تخطيهم)',
    test_first: 'أرسل رسالة تجريبية أولاً',
    send_test: 'إرسال تجريبي',
    send_all: 'إرسال للجميع',
    stop: '⏹ إيقاف',
    loading: 'جاري التحميل...',
    syncing: (s: number) => `جاري المزامنة... (${s} ثانية)`,
    no_contacts: 'لم يتم العثور على جهات اتصال. انتظر قليلاً وحاول مرة أخرى.',
    imported: (n: number) => `تم الاستيراد! تم تحديث ${n} جهة اتصال.`,
    test_sent: (name: string) => `✅ تم الإرسال التجريبي لـ ${name}!`,
    send_confirm: (n: number) => `إرسال لـ ${n} جهة اتصال؟`,
    no_named: 'لا يوجد جهات اتصال بأسماء مخصصة!',
    done: (s: number, f: number) => `تم! ${s} تم إرسالها، ${f} فشلت.`,
    stopped: (s: number) => `⏹ تم الإيقاف بعد إرسال ${s}.`,
    synced: (n: number) => `تم مزامنة ${n} جهة اتصال`,
    templates: [
      'السلام عليكم {{name}}\nكل عام وأنتم بخير\nعيدكم مبارك',
      'عيد مبارك {{name}}\nتقبل الله منا ومنكم صالح الأعمال',
      'كل سنة وأنت طيب {{name}}',
    ],
    nameDefaults: {
      preview: 'محمد',
      sendPreview: 'محمد',
    },
  },
  en: {
    title: 'WhatsApp Bulk Sender',
    connected: 'Connected',
    disconnected: 'Disconnected',
    step_connect: 'Connect',
    step_contacts: 'Contacts',
    step_names: 'Name Processing',
    step_message: 'Message',
    step_send: 'Send',
    connect_title: 'Connect your WhatsApp',
    qr_waiting: 'Waiting for QR code...',
    connected_syncing: 'Connected! Syncing contacts...',
    load_contacts_btn: 'Load Contacts →',
    logout_btn: 'Logout',
    contacts_title: 'Select Contacts & Name Them',
    search_placeholder: '🔍 Search by name or phone...',
    include_all: 'Include All',
    exclude_all: 'Exclude All',
    export_excel: 'Export Excel',
    import_excel: 'Import Excel',
    th_include: 'Include',
    th_phone: 'Phone',
    th_name: 'Name',
    th_custom_name: 'Custom Name',
    custom_name_ph: 'How you call them...',
    next_names: 'Next: Process Names →',
    names_title: 'Automatic Name Processing',
    names_description: 'Fill the "Custom Name" field automatically based on specific conditions:',
    extract_first: 'Extract first name only',
    arabic_only: 'Arabic names only',
    remove_titles: 'Remove titles (Doctor, Sheikh, etc.)',
    max_length_label: 'Maximum name length:',
    test_names: 'Test Processing:',
    test_btn: 'Test',
    process_all_btn: '🚀 Process All Names',
    preview_btn: '👀 Preview Changes',
    clear_all_btn: '🗑️ Clear All',
    preview_changes: 'Preview Changes',
    th_original_name: 'Original Name',
    th_processed_name: 'Processed Name',
    th_status: 'Status',
    apply_changes: 'Apply Changes',
    cancel: 'Cancel',
    next_message: 'Next: Write Message →',
    contact_count: (shown: number, total: number, inc: number, named: number) => `Showing <b>${shown}</b> of ${total} contacts · <b>${inc}</b> included · <b>${named}</b> named`,
    message_title: 'Message Template',
    pick_template: 'Pick a ready template or write your own:',
    or_edit: 'Or edit the message manually:',
    template_hint: 'Use <b>{{name}}</b> where you want the custom name to appear.',
    attach_image: '🖼️ Attach Image (optional)',
    upload_custom: 'Upload Image',
    remove_img: '✕ Remove',
    no_image: 'No Image',
    selected_image: 'Selected image:',
    preview: 'Preview',
    next_send: 'Next: Review & Send →',
    summary: 'Summary',
    total_recipients: 'Total Recipients',
    with_name: 'With Custom Name',
    without_name: 'Without Name (skipped)',
    test_first: 'Send a Test Message First',
    send_test: 'Send Test',
    send_all: 'Send to All',
    stop: '⏹ Stop',
    loading: 'Loading...',
    syncing: (s: number) => `Syncing... (${s}s)`,
    no_contacts: 'No contacts found yet. Wait a bit and try again.',
    imported: (n: number) => `Imported! Updated ${n} contacts.`,
    test_sent: (name: string) => `✅ Test sent to ${name}!`,
    send_confirm: (n: number) => `Send to ${n} contacts?`,
    no_named: 'No contacts with custom names!',
    done: (s: number, f: number) => `Done! ${s} sent, ${f} failed.`,
    stopped: (s: number) => `⏹ Stopped after sending ${s}.`,
    synced: (n: number) => `${n} contacts synced`,
    templates: [
      'السلام عليكم {{name}}\nكل عام وأنتم بخير\nعيدكم مبارك',
      'عيد مبارك {{name}}\nتقبل الله منا ومنكم صالح الأعمال',
      'كل سنة وأنت طيب {{name}}',
    ],
    nameDefaults: {
      preview: 'محمد',
      sendPreview: 'Mohammed',
    },
  },
} as const;

type LocalizedText = typeof I18N.ar;

const TEMPLATE_CARDS: Record<Lang, TemplateCard[]> = {
  ar: [
    { tag: 'عيد الفطر', title: 'تهنئة رسمية', text: 'السلام عليكم {{name}}\nكل عام وأنتم بخير\nعيدكم مبارك\nتقبل الله صيامكم وقيامكم وأعاده الله علينا وعليكم أعوامًا عديدة في صحة وسلامة وسعادة وأمن وأمان' },
    { tag: 'عيد الفطر', title: 'تهنئة قصيرة', text: 'السلام عليكم {{name}}\nعيدكم مبارك وتقبل الله منا ومنكم\nكل عام وأنت بخير' },
    { tag: 'عيد الفطر', title: 'تهنئة حارة', text: 'يا هلا {{name}} 🌙\nعيدك مبارك وعساك من عواده\nالله يتقبل صيامك وقيامك ويعيده عليك بالصحة والعافية\nوحشتني والله' },
  ],
  en: [
    { tag: 'Eid Al-Fitr', title: 'Formal Greeting', text: 'Assalamu Alaikum {{name}},\nEid Mubarak!\nMay Allah accept your fasting and prayers, and may this blessed occasion bring you and your family joy, health, and prosperity.' },
    { tag: 'Eid Al-Fitr', title: 'Short & Sweet', text: 'Eid Mubarak {{name}}!\nMay Allah accept from us and from you.\nWishing you a wonderful Eid!' },
    { tag: 'Eid Al-Fitr', title: 'Warm Greeting', text: 'Hey {{name}}! 🌙\nEid Mubarak!\nHope this Eid brings you endless blessings, happiness, and beautiful moments with your loved ones.' },
  ],
};

const MEDIA_GALLERY: Record<Lang, MediaItem[]> = {
  ar: [
    { file: '/images/img-1.jpg', label: 'عيدكم مبارك (ورود)' },
    { file: '/images/img-3.jpg', label: 'عيدكم مبارك (وردي)' },
    { file: '/images/img-5.jpg', label: 'عيدكم مبارك (أنيق)' },
  ],
  en: [
    { file: '/images/img-1.jpg', label: 'Eid Mubarak (Flowers)' },
    { file: '/images/img-3.jpg', label: 'Eid Mubarak (Pink)' },
    { file: '/images/img-5.jpg', label: 'Eid Mubarak (Elegant)' },
  ],
};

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
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(LANG_KEY) as Lang) || 'ar');
  const [activeStep, setActiveStep] = useState<Step>(1);
  const [connected, setConnected] = useState(false);
  const [syncCount, setSyncCount] = useState(0);
  const [syncDone, setSyncDone] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [contacts, setContacts] = useState<Contact[]>(() => safeJson(localStorage.getItem(CONTACTS_KEY), []));
  const [search, setSearch] = useState('');
  const [template, setTemplate] = useState(localStorage.getItem(TEMPLATE_KEY) || I18N.ar.templates[0]);
  const [image, setImage] = useState<string | null>(localStorage.getItem(IMAGE_KEY));
  const [galleryIdx, setGalleryIdx] = useState<number>(() => Number(localStorage.getItem(GALLERY_KEY) || '-1'));
  const [nameInput, setNameInput] = useState('محمد أحمد علي');
  const [namePreview, setNamePreview] = useState('');
  const [processing, setProcessing] = useState<ProcessingOptions>({ extractFirst: true, arabicOnly: true, removeTitles: true, maxLength: 8 });
  const [previewRows, setPreviewRows] = useState<Array<{ original: string; processed: string; accepted: boolean }>>([]);
  const [sending, setSending] = useState(false);
  const [stopSending, setStopSending] = useState(false);
  const [testRecipient, setTestRecipient] = useState('');
  const [progress, setProgress] = useState({ sent: 0, failed: 0, current: '' });
  const [liveLogs, setLiveLogs] = useState<string[]>([]);
  const stopSendingRef = useRef(false);
  const text = I18N[lang] as LocalizedText;
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const align = lang === 'ar' ? 'right' : 'left';
  const localizedTemplates = text.templates;

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [dir, lang]);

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
  useEffect(() => { localStorage.setItem(GALLERY_KEY, String(galleryIdx)); }, [galleryIdx]);

  const filteredContacts = useMemo(() => contacts.filter((c) => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search) || c.custom_name.toLowerCase().includes(search.toLowerCase())), [contacts, search]);
  const includedContacts = useMemo(() => contacts.filter((c) => c.included), [contacts]);
  const sendReady = useMemo(() => includedContacts.filter((c) => getDisplayName(c)), [includedContacts]);
  const selectedTestContact = useMemo(() => sendReady.find((c) => c.chat_id === testRecipient) || sendReady[0] || null, [sendReady, testRecipient]);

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
    const res = await fetch('/api/name-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ names: [nameInput], options: processing }) });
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
    const contact = selectedTestContact;
    if (!contact) return;
    await sendOne(contact.chat_id, template.replace(/\{\{name\}\}/g, getDisplayName(contact)));
  }

  async function sendAll() {
    if (!sendReady.length) return;
    if (!confirm(t('send_confirm')(sendReady.length))) return;
    setSending(true);
    setStopSending(false);
    stopSendingRef.current = false;
    setProgress({ sent: 0, failed: 0, current: '' });
    for (const contact of sendReady) {
      if (stopSendingRef.current) break;
      const message = template.replace(/\{\{name\}\}/g, getDisplayName(contact));
      try {
        await sendOne(contact.chat_id, message);
        setProgress((p) => ({ ...p, sent: p.sent + 1, current: getDisplayName(contact) }));
        setLiveLogs((logs) => [`✓ ${getDisplayName(contact)} (${contact.phone})`, ...logs].slice(0, 50));
      } catch (error) {
        setProgress((p) => ({ ...p, failed: p.failed + 1, current: getDisplayName(contact) }));
        setLiveLogs((logs) => [`✗ ${getDisplayName(contact)} — ${error instanceof Error ? error.message : 'Failed'}`, ...logs].slice(0, 50));
      }
      if (stopSendingRef.current) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    setSending(false);
  }

  async function handleImportExcel(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const rows = XLSX.utils.sheet_to_json<any>(wb.Sheets[wb.SheetNames[0]]);
    const lookup = new Map(
      rows.map((row) => {
        const chatId = String(row.chat_id || `${row.phone}@s.whatsapp.net`);
        return [chatId, {
          custom_name: String(row.custom_name || '').trim(),
          included: row.include ? String(row.include).trim().toUpperCase() !== 'NO' : undefined,
        }];
      }),
    );
    setContacts((prev) => prev.map((c) => {
      const match = lookup.get(c.chat_id);
      return {
        ...c,
        custom_name: match?.custom_name || c.custom_name,
        included: typeof match?.included === 'boolean' ? match.included : c.included,
      };
    }));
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
    setTemplate(I18N.ar.templates[0]);
    setImage(null);
    setQr(null);
    setConnected(false);
    setSyncCount(0);
    setSyncDone(false);
    setLang('ar');
    setGalleryIdx(-1);
    setTestRecipient('');
  }

  function t<K extends keyof LocalizedText>(key: K): LocalizedText[K] {
    return text[key];
  }

  function stopSendingNow() {
    stopSendingRef.current = true;
    setStopSending(true);
  }

  const stepClass = (step: Step) => activeStep === step ? 'step active' : 'step';
  const templateCards = TEMPLATE_CARDS[lang];
  const mediaGallery = MEDIA_GALLERY[lang];

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">TypeScript + React migration</p>
          <h1>{t('title')}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className={`step ${lang === 'ar' ? 'active' : ''}`} onClick={() => setLang('ar')}>عربي</button>
          <button className={`step ${lang === 'en' ? 'active' : ''}`} onClick={() => setLang('en')}>EN</button>
          <span className="badge">{connected ? t('connected') : t('disconnected')}</span>
          <button className="step" onClick={logout}>Logout</button>
        </div>
      </header>

      <section className="card">
        <div className="step-row">
          <button className={stepClass(1)} onClick={() => setActiveStep(1)}>1. {t('step_connect')}</button>
          <button className={stepClass(2)} onClick={() => setActiveStep(2)}>2. {t('step_contacts')}</button>
          <button className={stepClass(25)} onClick={() => setActiveStep(25)}>2.5. {t('step_names')}</button>
          <button className={stepClass(3)} onClick={() => setActiveStep(3)}>3. {t('step_message')}</button>
          <button className={stepClass(4)} onClick={() => setActiveStep(4)}>4. {t('step_send')}</button>
        </div>

        {activeStep === 1 && (
          <div>
            <h2>{t('connect_title')}</h2>
            {qr ? <img src={qr} alt="QR" style={{ maxWidth: 260 }} /> : <p className="muted">{t('qr_waiting')}</p>}
            <p className="muted">{syncDone ? t('synced')(syncCount) : t('connected_syncing')}</p>
            <button className="step active" onClick={loadContacts}>{t('load_contacts_btn')}</button>
          </div>
        )}

        {activeStep === 2 && (
          <div>
            <h2>{t('contacts_title')}</h2>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search_placeholder')} className="search-box" />
            <div className="toolbar">
              <button className="step" onClick={() => setContacts((prev) => prev.map((c) => ({ ...c, included: true }))) }>{t('include_all')}</button>
              <button className="step" onClick={() => setContacts((prev) => prev.map((c) => ({ ...c, included: false }))) }>{t('exclude_all')}</button>
              <button className="step" onClick={exportExcel}>{t('export_excel')}</button>
              <label className="step" style={{ cursor: 'pointer' }}>{t('import_excel')}<input type="file" accept=".xlsx,.xls" hidden onChange={handleImportExcel} /></label>
            </div>
            <div className="contact-count" dangerouslySetInnerHTML={{ __html: text.contact_count(filteredContacts.length, contacts.length, includedContacts.length, contacts.filter((c) => c.included && c.custom_name).length) }} />
            <p className="muted">{t('with_name')}: <b>{contacts.filter((c) => c.included && c.custom_name).length}</b></p>
            <div className="table-wrap">
              <table>
                <thead><tr><th>{t('th_include')}</th><th>#</th><th>{t('th_phone')}</th><th>{t('th_name')}</th><th>{t('th_custom_name')}</th></tr></thead>
                <tbody>
                  {filteredContacts.map((c) => (
                    <tr key={c.chat_id} className={c.included ? '' : 'excluded'}>
                      <td><button className={c.included ? 'toggle-include on' : 'toggle-include off'} onClick={() => updateContact(c.chat_id, { included: !c.included })} /></td>
                      <td>{c.id}</td>
                      <td>{c.phone}</td>
                      <td>{c.name || '—'}</td>
                      <td><input className="custom-name-input" value={c.custom_name} placeholder={t('custom_name_ph')} onChange={(e) => updateContact(c.chat_id, { custom_name: e.target.value })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="toolbar">
              <button className="step active" onClick={() => setActiveStep(25)}>{t('next_names')}</button>
            </div>
          </div>
        )}

        {activeStep === 25 && (
          <div>
            <h2>{t('names_title')}</h2>
            <p className="muted">{t('names_description')}</p>
            <div className="name-options">
              <label><input type="checkbox" checked={processing.extractFirst} onChange={(e) => setProcessing((p) => ({ ...p, extractFirst: e.target.checked }))} /> {t('extract_first')}</label>
              <label><input type="checkbox" checked={processing.arabicOnly} onChange={(e) => setProcessing((p) => ({ ...p, arabicOnly: e.target.checked }))} /> {t('arabic_only')}</label>
              <label><input type="checkbox" checked={processing.removeTitles} onChange={(e) => setProcessing((p) => ({ ...p, removeTitles: e.target.checked }))} /> {t('remove_titles')}</label>
              <label><input type="checkbox" checked={processing.maxLength !== null} onChange={(e) => setProcessing((p) => ({ ...p, maxLength: e.target.checked ? (p.maxLength || 8) : null }))} /> {t('max_length_label')} <input type="number" min="1" max="20" value={processing.maxLength ?? 8} disabled={processing.maxLength === null} onChange={(e) => setProcessing((p) => ({ ...p, maxLength: Number(e.target.value) }))} style={{ width: 72, marginInlineStart: 8 }} /></label>
            </div>
            <div className="toolbar">
              <input className="search-box" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder={t('test_names')} />
              <button className="step" onClick={previewName}>{t('test_btn')}</button>
            </div>
            <p className="muted">{t('preview')}: <b>{namePreview || '—'}</b></p>
            <div className="preview-box">
              <div className="preview-label">{t('preview_changes')}</div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>#</th><th>{t('th_original_name')}</th><th>{t('th_processed_name')}</th><th>{t('th_status')}</th></tr></thead>
                  <tbody>
                    {previewRows.slice(0, 10).map((row, idx) => <tr key={`${row.original}-${idx}`}><td>{idx + 1}</td><td>{row.original}</td><td>{row.processed || '—'}</td><td>{row.accepted ? '✅' : '❌'}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="toolbar">
              <button className="step active" onClick={async () => {
                const names = contacts.filter((c) => c.included).map((c) => c.name).filter(Boolean);
                const res = await fetch('/api/name-preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ names, options: processing }) });
                const data = await res.json();
                const previewMap = new Map<string, string>();
                data.results?.forEach((row: { original: string; processed: string }) => previewMap.set(row.original, row.processed));
                setPreviewRows(data.results || []);
                setContacts((prev) => prev.map((c) => {
                  const processed = previewMap.get(c.name);
                  return processed ? { ...c, custom_name: processed } : c;
                }));
              }}>{t('process_all_btn')}</button>
              <button className="step" onClick={() => setContacts((prev) => prev.map((c) => ({ ...c, custom_name: '' })))}>{t('clear_all_btn')}</button>
            </div>
            <div className="toolbar">
              <button className="step active" onClick={() => setActiveStep(3)}>{t('next_message')}</button>
            </div>
          </div>
        )}

        {activeStep === 3 && (
          <div>
            <h2>{t('message_title')}</h2>
            <p className="muted">{t('pick_template')}</p>
            <p className="muted"><b>{'{{name}}'}</b> {t('template_hint')}</p>
            <div className="template-cards">
              {templateCards.map((tpl) => (
                <button key={`${tpl.tag}-${tpl.title}`} type="button" className="template-card" onClick={() => setTemplate(tpl.text)}>
                  <div className="card-tag">{tpl.tag}</div>
                  <div className="card-title">{tpl.title}</div>
                  <div className="card-preview">{tpl.text.replace(/\{\{name\}\}/g, '___')}</div>
                </button>
              ))}
            </div>
            <textarea className="template-area" value={template} onChange={(e) => setTemplate(e.target.value)} style={{ direction: dir, textAlign: align as 'left' | 'right' }} />
            <div className="toolbar">
              {localizedTemplates.map((tpl) => <button key={tpl} className="step" onClick={() => setTemplate(tpl)}>{t('message_title')}</button>)}
            </div>
            <div className="media-gallery">
              <button type="button" className={`media-card ${galleryIdx === -1 ? 'selected' : ''}`} onClick={() => { setGalleryIdx(-1); setImage(null); }}>{t('no_image')}</button>
              {mediaGallery.map((media, idx) => (
                <button key={media.file} type="button" className={`media-card ${galleryIdx === idx ? 'selected' : ''}`} onClick={() => { setGalleryIdx(idx); setImage(media.file); }}>
                  <div className="media-label">{media.label}</div>
                </button>
              ))}
            </div>
            {image && <img src={image} alt="Selected" style={{ maxWidth: 200 }} />}
            <input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setImage(await readFileAsDataUrl(file)); }} />
            <div className="preview-box"><div className="preview-label">{t('preview')}</div><div className="preview-bubble" style={{ direction: dir, textAlign: align as 'left' | 'right' }}>{template.replace(/\{\{name\}\}/g, sendReady[0] ? getDisplayName(sendReady[0]) : text.nameDefaults.sendPreview)}</div></div>
          </div>
        )}

        {activeStep === 4 && (
          <div>
            <h2>{t('summary')}</h2>
            <p className="muted">{t('total_recipients')}: <b>{contacts.length}</b> · {t('with_name')}: <b>{sendReady.length}</b> · {t('without_name')}: <b>{contacts.filter((c) => c.included && !getDisplayName(c)).length}</b></p>
            <p className="muted">{t('test_first')}</p>
            <div className="toolbar">
              <select className="search-box" value={testRecipient || selectedTestContact?.chat_id || ''} onChange={(e) => setTestRecipient(e.target.value)}>
                {sendReady.map((c) => <option key={c.chat_id} value={c.chat_id}>{getDisplayName(c)} ({c.phone})</option>)}
              </select>
              <button className="step active" onClick={sendTest} disabled={!sendReady.length}>{t('send_test')}</button>
              <button className="step active" onClick={sendAll} disabled={sending || !sendReady.length}>{sending ? t('loading') : t('send_all')}</button>
              <button className="step" onClick={stopSendingNow} disabled={!sending}>{t('stop')}</button>
            </div>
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
