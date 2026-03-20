export type Contact = {
    phone: string;
    name: string;
    chat_id: string;
    custom_name: string;
    included: boolean;
    last_msg: number;
    whatsapp_name?: string;
    saved_name?: string;
    status?: string;
    isOnline?: boolean;
    lastSeen?: number;
    profilePicUrl?: string;
};
export type SessionState = {
    isConnected: boolean;
    historyDone: boolean;
    lastQr: string | null;
    lastActivity: number;
    contacts: Map<string, Contact>;
};
export type ProcessingOptions = {
    extractFirst?: boolean;
    arabicOnly?: boolean;
    maxLength?: number | null;
    removeTitles?: boolean;
    capitalize?: boolean;
};
export type ContactSummary = {
    id: number;
    phone: string;
    name: string;
    chat_id: string;
};
