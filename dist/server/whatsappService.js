"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrCreateSession = getOrCreateSession;
exports.listContacts = listContacts;
exports.updateLastActivity = updateLastActivity;
exports.removeSession = removeSession;
exports.connectWhatsApp = connectWhatsApp;
exports.disconnectSession = disconnectSession;
exports.sendMessageTo = sendMessageTo;
exports.updateContact = updateContact;
exports.updateMany = updateMany;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const pino_1 = __importDefault(require("pino"));
const qrcode_1 = __importDefault(require("qrcode"));
const baileys_1 = __importStar(require("@whiskeysockets/baileys"));
const crypto_1 = require("crypto");
const sessions = new Map();
const AUTH_DIR = path_1.default.resolve('auth_sessions');
const logger = (0, pino_1.default)({ level: 'silent' });
function toTimestamp(value) {
    if (typeof value === 'number')
        return value;
    if (value && typeof value === 'object' && typeof value.low === 'number')
        return value.low;
    return 0;
}
function safeString(value) {
    return typeof value === 'string' ? value : undefined;
}
function createContact(jid) {
    return {
        phone: jid.replace('@s.whatsapp.net', ''),
        name: '',
        chat_id: jid,
        custom_name: '',
        included: true,
        last_msg: 0,
    };
}
function getOrCreateSession(sessionId) {
    const id = sessionId || (0, crypto_1.randomUUID)();
    if (!sessions.has(id)) {
        sessions.set(id, {
            isConnected: false,
            historyDone: false,
            lastQr: null,
            lastActivity: Date.now(),
            contacts: new Map(),
        });
    }
    return { id, session: sessions.get(id) };
}
function listContacts(sessionId) {
    const session = sessions.get(sessionId);
    if (!session)
        return [];
    return Array.from(session.contacts.values()).sort((a, b) => b.last_msg - a.last_msg);
}
function updateLastActivity(sessionId) {
    const session = sessions.get(sessionId);
    if (session)
        session.lastActivity = Date.now();
}
function removeSession(sessionId) {
    sessions.delete(sessionId);
}
function upsertContact(sessionId, jid, opts = {}) {
    if (!jid || !jid.endsWith('@s.whatsapp.net'))
        return;
    const { session } = getOrCreateSession(sessionId);
    if (!session.contacts.has(jid))
        session.contacts.set(jid, createContact(jid));
    const contact = session.contacts.get(jid);
    if (typeof opts.custom_name === 'string')
        contact.custom_name = opts.custom_name.trim();
    if (typeof opts.saved_name === 'string' && !contact.name)
        contact.name = opts.saved_name;
    if (typeof opts.whatsapp_name === 'string' && !contact.name)
        contact.name = opts.whatsapp_name;
    if (typeof opts.last_msg === 'number' && opts.last_msg > contact.last_msg)
        contact.last_msg = opts.last_msg;
    if (typeof opts.included === 'boolean')
        contact.included = opts.included;
    contact.name = contact.custom_name || contact.saved_name || contact.whatsapp_name || contact.name || contact.phone;
}
async function connectWhatsApp(sessionId, emit) {
    const { session } = getOrCreateSession(sessionId);
    const sessionDir = path_1.default.join(AUTH_DIR, sessionId);
    fs_1.default.mkdirSync(sessionDir, { recursive: true });
    const { state, saveCreds } = await (0, baileys_1.useMultiFileAuthState)(sessionDir);
    const { version } = await (0, baileys_1.fetchLatestBaileysVersion)();
    const sock = (0, baileys_1.default)({ version, auth: state, printQRInTerminal: false, logger, syncFullHistory: true });
    session.sock = sock;
    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('messaging-history.set', (data) => {
        for (const c of data?.chats || [])
            upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName, last_msg: toTimestamp(c.conversationTimestamp) });
        for (const c of data?.contacts || [])
            upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName });
        if (data.isLatest)
            session.historyDone = true;
        emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
    });
    sock.ev.on('chats.upsert', (chats) => {
        for (const c of chats || [])
            upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName, last_msg: toTimestamp(c.conversationTimestamp) });
        emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
    });
    sock.ev.on('chats.set', (data) => {
        for (const c of data?.chats || [])
            upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName, last_msg: toTimestamp(c.conversationTimestamp) });
        emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
    });
    sock.ev.on('contacts.upsert', (contacts) => {
        for (const c of contacts || [])
            upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName });
        emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
    });
    sock.ev.on('contacts.set', (data) => {
        for (const c of data?.contacts || [])
            upsertContact(sessionId, c.id, { saved_name: c.name, whatsapp_name: c.pushName });
        emit('sync-progress', { count: session.contacts.size, done: session.historyDone });
    });
    sock.ev.on('messages.upsert', (data) => {
        for (const m of data?.messages || [])
            upsertContact(sessionId, m.key?.remoteJid, { whatsapp_name: m.pushName, last_msg: toTimestamp(m.messageTimestamp) });
    });
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            session.lastQr = await qrcode_1.default.toDataURL(qr, { width: 300 });
            emit('qr', session.lastQr);
        }
        if (connection === 'close') {
            session.isConnected = false;
            emit('status', { connected: false });
            const code = lastDisconnect?.error?.output?.statusCode;
            if (code !== baileys_1.DisconnectReason.loggedOut) {
                setTimeout(() => connectWhatsApp(sessionId, emit).catch(() => { }), 3000);
            }
            else {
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
async function disconnectSession(sessionId) {
    const session = sessions.get(sessionId);
    if (!session)
        return;
    try {
        if (session.sock)
            await session.sock.logout();
    }
    catch { }
    try {
        fs_1.default.rmSync(path_1.default.join(AUTH_DIR, sessionId), { recursive: true, force: true });
    }
    catch { }
    sessions.delete(sessionId);
}
async function sendMessageTo(sessionId, chatId, message, image) {
    const session = sessions.get(sessionId);
    if (!session || !session.isConnected || !session.sock)
        throw new Error('Not connected');
    session.lastActivity = Date.now();
    if (image) {
        const base64 = image.split(',')[1];
        await session.sock.sendMessage(chatId, { image: Buffer.from(base64, 'base64'), caption: message });
    }
    else {
        await session.sock.sendMessage(chatId, { text: message });
    }
}
function updateContact(sessionId, chatId, updater) {
    const { session } = getOrCreateSession(sessionId);
    if (!session.contacts.has(chatId))
        session.contacts.set(chatId, createContact(chatId));
    const contact = session.contacts.get(chatId);
    updater(contact);
    contact.name = contact.custom_name || contact.saved_name || contact.whatsapp_name || contact.name || contact.phone;
    session.lastActivity = Date.now();
}
function updateMany(sessionId, updates) {
    for (const item of updates) {
        updateContact(sessionId, item.chatId, (contact) => {
            if (typeof item.custom_name === 'string')
                contact.custom_name = item.custom_name.trim();
            if (typeof item.included === 'boolean')
                contact.included = item.included;
        });
    }
}
