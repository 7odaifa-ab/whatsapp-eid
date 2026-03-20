"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const path_1 = __importDefault(require("path"));
const socket_io_1 = require("socket.io");
const nameProcessor_1 = require("../shared/nameProcessor");
const whatsappService_1 = require("./whatsappService");
const app = (0, express_1.default)();
const server = http_1.default.createServer(app);
const io = new socket_io_1.Server(server);
const PORT = Number(process.env.PORT || 3000);
app.use(express_1.default.json({ limit: '10mb' }));
app.use('/assets', express_1.default.static(path_1.default.resolve('dist/assets')));
app.use(express_1.default.static(path_1.default.resolve('dist/client')));
app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'typescript-migration' });
});
app.get('/api/contacts', (req, res) => {
    const sessionId = String(req.query.sid || '');
    if (!sessionId) {
        res.json({ contacts: [], total: 0, connected: false });
        return;
    }
    const { session } = (0, whatsappService_1.getOrCreateSession)(sessionId);
    res.json({
        contacts: (0, whatsappService_1.listContacts)(sessionId),
        total: session.contacts.size,
        connected: session.isConnected,
    });
});
app.get('/api/status', (req, res) => {
    const sessionId = String(req.query.sid || '');
    const session = sessionId ? (0, whatsappService_1.getOrCreateSession)(sessionId).session : null;
    if (!session) {
        res.json({ connected: false, contacts: 0, synced: false });
        return;
    }
    res.json({ connected: session.isConnected, contacts: session.contacts.size, synced: session.historyDone });
});
app.post('/api/logout', async (req, res) => {
    const sid = String(req.body?.sid || '');
    if (!sid) {
        res.json({ ok: true });
        return;
    }
    await (0, whatsappService_1.disconnectSession)(sid);
    res.json({ ok: true });
});
app.post('/api/send', async (req, res) => {
    try {
        const { sid, chatId, message, image } = req.body || {};
        if (!sid || !chatId || !message) {
            res.status(400).json({ error: 'Missing sid, chatId, or message' });
            return;
        }
        await (0, whatsappService_1.sendMessageTo)(String(sid), String(chatId), String(message), image ? String(image) : undefined);
        res.json({ ok: true });
    }
    catch (error) {
        res.status(500).json({ error: error instanceof Error ? error.message : 'Send failed' });
    }
});
app.post('/api/name-preview', (req, res) => {
    const names = Array.isArray(req.body?.names) ? req.body.names : [];
    const results = names.map((name) => ({ original: name, processed: nameProcessor_1.nameProcessor.processName(name) }));
    res.json({ results });
});
app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => {
    res.sendFile(path_1.default.resolve('dist/client/index.html'));
});
io.on('connection', (socket) => {
    socket.emit('status', { connected: false, migrated: true });
    socket.on('connect-wa', async ({ sessionId }) => {
        if (!sessionId)
            return;
        const { session } = (0, whatsappService_1.getOrCreateSession)(sessionId);
        await (0, whatsappService_1.connectWhatsApp)(sessionId, (event, payload) => socket.emit(event, payload));
        socket.emit('status', { connected: session.isConnected });
    });
    socket.on('sync-update', ({ sessionId, contact }) => {
        if (!sessionId || !contact)
            return;
        (0, whatsappService_1.updateMany)(sessionId, [{ chatId: contact.chatId, custom_name: contact.custom_name, included: contact.included }]);
    });
    socket.on('contact-update', ({ sessionId, chatId, custom_name, included }) => {
        if (!sessionId || !chatId)
            return;
        (0, whatsappService_1.updateContact)(sessionId, chatId, (c) => {
            if (typeof custom_name === 'string')
                c.custom_name = custom_name.trim();
            if (typeof included === 'boolean')
                c.included = included;
            c.name = c.custom_name || c.saved_name || c.whatsapp_name || c.phone;
        });
    });
    socket.on('disconnect', () => {
        void socket.id;
    });
});
server.listen(PORT, () => {
    console.log(`TypeScript server listening on ${PORT}`);
});
