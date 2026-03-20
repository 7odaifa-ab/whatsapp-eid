import { Contact, SessionState } from '../shared/types';
type EmitFn = (event: string, payload: unknown) => void;
export declare function getOrCreateSession(sessionId?: string): {
    id: string;
    session: SessionState;
};
export declare function listContacts(sessionId: string): Contact[];
export declare function updateLastActivity(sessionId: string): void;
export declare function removeSession(sessionId: string): void;
export declare function connectWhatsApp(sessionId: string, emit: EmitFn): Promise<void>;
export declare function disconnectSession(sessionId: string): Promise<void>;
export declare function sendMessageTo(sessionId: string, chatId: string, message: string, image?: string): Promise<void>;
export declare function updateContact(sessionId: string, chatId: string, updater: (contact: Contact) => void): void;
export declare function updateMany(sessionId: string, updates: Array<{
    chatId: string;
    custom_name?: string;
    included?: boolean;
}>): void;
export {};
