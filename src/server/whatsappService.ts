import fs from 'fs';
import path from 'path';
import pino from 'pino';
import QRCode from 'qrcode';
import {
  default as makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} from '@whiskeysockets/baileys';
import { randomUUID } from 'crypto';
import { Contact, SessionState } from '../shared/types';

const sessions = new Map<string, SessionState>();
const AUTH_DIR = path.resolve('auth_sessions');
const logger = pino({ level: 'silent' });

type EmitFn = (event: string, payload: unknown) => void;
type SessionWithSocket = SessionState & { sock?: any; lastQr?: string | null };

function toTimestamp(value: number | { low?: number } | null | undefined) {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && typeof value.low === 'number') return value.low;
  return 0;
}

function safeString(value: unknown) {
  return typeof value === 'string' ? value : undefined;
}

function createContact(jid: string): Contact {
  return {
    phone: jid.replace('@s.whatsapp.net', ''),
    name: '',
    chat_id: jid,
    custom_name: '',
    included: true,
    last_msg: 0,
  };
}

export function getOrCreateSession(sessionId?: string) {
  const id = sessionId || randomUUID();
  if (!sessions.has(id)) {
    sessions.set(id, {
      isConnected: false,
      historyDone: false,
      lastQr: null,
      lastActivity: Date.now(),
      contacts: new Map<string, Contact>(),
    });
  }
  return { id, session: sessions.get(id)! };
}

export function listContacts(sessionId: string) {
  const session = sessions.get(sessionId);
  if (!session) return [];
  return Array.from(session.contacts.values()).sort((a, b) => b.last_msg - a.last_msg);
}

export function updateLastActivity(sessionId: string) {
  const session = sessions.get(sessionId);
  if (session) session.lastActivity = Date.now();
}

export function removeSession(sessionId: string) {
  sessions.delete(sessionId);
}

function upsertContact(sessionId: string, jid?: string, opts: Partial<Pick<Contact, 'custom_name' | 'saved_name' | 'whatsapp_name' | 'last_msg' | 'included'>> = {}) {
  if (!jid || !jid.endsWith('@s.whatsapp.net')) return;
  const { session } = getOrCreateSession(sessionId);
  if (!session.contacts.has(jid)) session.contacts.set(jid, createContact(jid));
  const contact = session.contacts.get(jid)!;
  if (typeof opts.custom_name === 'string') contact.custom_name = opts.custom_name.trim();
  if (typeof opts.saved_name === 'string' && !contact.name) contact.name = opts.saved_name;
  if (typeof opts.whatsapp_name === 'string' && !contact.name) contact.name = opts.whatsapp_name;
  if (typeof opts.last_msg === 'number' && opts.last_msg > contact.last_msg) contact.last_msg = opts.last_msg;
  if (typeof opts.included === 'boolean') contact.included = opts.included;
  contact.name = contact.custom_name || contact.saved_name || contact.whatsapp_name || contact.name || contact.phone;
}

export async function connectWhatsApp(sessionId: string, emit: EmitFn) {
  const { session } = getOrCreateSession(sessionId);
  const sessionDir = path.join(AUTH_DIR, sessionId);
  fs.mkdirSync(sessionDir, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({ version, auth: state, printQRInTerminal: false, logger, syncFullHistory: true });
  (session as SessionWithSocket).sock = sock;

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('messaging-history.set', (data: any) => {
    for (const c of data?.chats || []) upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName, last_msg: toTimestamp(c.conversationTimestamp) });
    for (const c of data?.contacts || []) upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName });
    if (data.isLatest) session.historyDone = true;
    emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
  });
  sock.ev.on('chats.upsert', (chats: any[]) => {
    for (const c of chats || []) upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName, last_msg: toTimestamp(c.conversationTimestamp) });
    emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
  });
  sock.ev.on('chats.set' as any, (data: any) => {
    for (const c of data?.chats || []) upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName, last_msg: toTimestamp(c.conversationTimestamp) });
    emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
  });
  sock.ev.on('contacts.upsert', (contacts: any[]) => {
    for (const c of contacts || []) upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName });
    emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
  });
  sock.ev.on('contacts.set' as any, (data: any) => {
    for (const c of data?.contacts || []) upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName });
    emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
  });
  sock.ev.on('messages.upsert', (data: any) => {
    for (const m of data?.messages || []) upsertContact(sessionId, m.key?.remoteJid, { whatsapp_name: m.pushName, last_msg: toTimestamp(m.messageTimestamp) });
  });
  sock.ev.on('connection.update', async (update: any) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      session.lastQr = await QRCode.toDataURL(qr, { width: 300 });
      emit('qr', session.lastQr);
    }
    if (connection === 'close') {
      session.isConnected = false;
      emit('status', { connected: false });
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== DisconnectReason.loggedOut) {
        setTimeout(() => connectWhatsApp(sessionId, emit).catch(() => {}), 3000);
      } else {
        emit('logged-out', {});
      }
    }
    if (connection === 'open') {
      session.isConnected = true;
      session.lastQr = null;
      emit('status', { connected: true });
      emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
    }
  });
}

export async function disconnectSession(sessionId: string) {
  const session = sessions.get(sessionId) as (SessionWithSocket | undefined);
  if (!session) return;
  try {
    if (session.sock) await session.sock.logout();
  } catch {}
  try {
    fs.rmSync(path.join(AUTH_DIR, sessionId), { recursive: true, force: true });
  } catch {}
  sessions.delete(sessionId);
}

export async function sendMessageTo(sessionId: string, chatId: string, message: string, image?: string) {
  const session = sessions.get(sessionId) as (SessionWithSocket | undefined);
  if (!session || !session.isConnected || !session.sock) throw new Error('Not connected');
  session.lastActivity = Date.now();
  if (image) {
    const base64 = image.split(',')[1];
    await session.sock.sendMessage(chatId, { image: Buffer.from(base64, 'base64'), caption: message });
  } else {
    await session.sock.sendMessage(chatId, { text: message });
  }
}

export function updateContact(sessionId: string, chatId: string, updater: (contact: Contact) => void) {
  const { session } = getOrCreateSession(sessionId);
  if (!session.contacts.has(chatId)) session.contacts.set(chatId, createContact(chatId));
  const contact = session.contacts.get(chatId)!;
  updater(contact);
  contact.name = contact.custom_name || contact.saved_name || contact.whatsapp_name || contact.name || contact.phone;
  session.lastActivity = Date.now();
}

export function updateMany(sessionId: string, updates: Array<{ chatId: string; custom_name?: string; included?: boolean }>) {
  for (const item of updates) {
    updateContact(sessionId, item.chatId, (contact) => {
      if (typeof item.custom_name === 'string') contact.custom_name = item.custom_name.trim();
      if (typeof item.included === 'boolean') contact.included = item.included;
    });
  }
}
