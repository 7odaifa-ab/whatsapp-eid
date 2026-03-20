/**
 * WhatsApp Bulk Sender - Main Server Entry Point
 * 
 * This is the primary server file for the WhatsApp Bulk Sender application.
 * It handles HTTP requests, WebSocket connections, and serves the React frontend.
 * 
 * Stack: Node.js + Express + TypeScript + Socket.io + WhatsApp Web API
 * 
 * Features:
 * - RESTful API endpoints for WhatsApp operations
 * - Real-time WebSocket communication for live updates
 * - Static file serving for React frontend
 * - Contact management and message sending
 * - Session management for WhatsApp connections
 */

import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';
import { nameProcessor } from '../shared/nameProcessor';
import {
  connectWhatsApp,
  disconnectSession,
  getOrCreateSession,
  listContacts,
  sendMessageTo,
  updateContact,
  updateMany,
} from './whatsappService';

// Initialize Express application and HTTP server
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = Number(process.env.PORT || 3000);

// Middleware configuration
app.use(express.json({ limit: '10mb' })); // Parse large JSON payloads (Excel files)
app.use('/assets', express.static(path.resolve('dist/assets'))); // Serve static assets
app.use(express.static(path.resolve('dist/client'))); // Serve React frontend

// Health check endpoint - useful for monitoring and Docker health checks
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, mode: 'typescript-migration' });
});

// Contacts API endpoint - retrieves all WhatsApp contacts for a session
app.get('/api/contacts', (req: Request, res: Response) => {
  const sessionId = String(req.query.sid || '');
  if (!sessionId) {
    res.json({ contacts: [], total: 0, connected: false });
    return;
  }

  const { session } = getOrCreateSession(sessionId);
  res.json({
    contacts: listContacts(sessionId),
    total: session.contacts.size,
    connected: session.isConnected,
  });
});

app.get('/api/status', (req: Request, res: Response) => {
  const sessionId = String(req.query.sid || '');
  const session = sessionId ? getOrCreateSession(sessionId).session : null;
  if (!session) {
    res.json({ connected: false, contacts: 0, synced: false });
    return;
  }

  res.json({ connected: session.isConnected, contacts: session.contacts.size, synced: session.historyDone });
});

app.post('/api/logout', async (req: Request, res: Response) => {
  const sid = String(req.body?.sid || '');
  if (!sid) {
    res.json({ ok: true });
    return;
  }

  await disconnectSession(sid);
  res.json({ ok: true });
});

app.post('/api/send', async (req: Request, res: Response) => {
  try {
    const { sid, chatId, message, image } = req.body || {};
    if (!sid || !chatId || !message) {
      res.status(400).json({ error: 'Missing sid, chatId, or message' });
      return;
    }

    await sendMessageTo(String(sid), String(chatId), String(message), image ? String(image) : undefined);
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Send failed' });
  }
});

app.post('/api/name-preview', (req: Request, res: Response) => {
  const names = Array.isArray(req.body?.names) ? req.body.names : [];
  const options = req.body?.options || {};
  const results = names.map((name: string) => {
    const processed = nameProcessor.processName(name, options);
    return {
      original: name,
      processed,
      accepted: Boolean(processed),
    };
  });
  res.json({ results });
});

app.get(/^(?!\/api|\/socket\.io).*/, (_req: Request, res: Response) => {
  res.sendFile(path.resolve('dist/client/index.html'));
});

io.on('connection', (socket) => {
  socket.emit('status', { connected: false, migrated: true });
  socket.on('connect-wa', async ({ sessionId }: { sessionId?: string }) => {
    if (!sessionId) return;
    const { session } = getOrCreateSession(sessionId);
    await connectWhatsApp(sessionId, (event, payload) => socket.emit(event, payload));
    socket.emit('status', { connected: session.isConnected });
  });

  socket.on('sync-update', ({ sessionId, contact }: { sessionId?: string; contact?: { chatId: string; custom_name?: string; included?: boolean } }) => {
    if (!sessionId || !contact) return;
    updateMany(sessionId, [{ chatId: contact.chatId, custom_name: contact.custom_name, included: contact.included }]);
  });

  socket.on('contact-update', ({ sessionId, chatId, custom_name, included }: { sessionId?: string; chatId?: string; custom_name?: string; included?: boolean }) => {
    if (!sessionId || !chatId) return;
    updateContact(sessionId, chatId, (c) => {
      if (typeof custom_name === 'string') c.custom_name = custom_name.trim();
      if (typeof included === 'boolean') c.included = included;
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
