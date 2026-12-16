export interface User {
	_id: string;
	name: string;
	email?: string;
	avatarUrl?: string;
	about?: string;
	lastSeenAt?: string | null;
}

export type MessageStatus = 'sending' | 'failed' | 'sent' | 'delivered' | 'read';

export interface Attachment {
	url: string;
	name?: string;
	kind?: 'image' | 'video' | 'audio' | 'file';
	mimetype?: string;
	size?: number;
}

export interface Message {
	_id: string;
	chat: string;
	/** the sender's user id */
	sender: string;
	content: string;
	attachments?: Attachment[];
	type?: 'text';
	status: MessageStatus;
	createdAt: string;
	/** set when the sender deleted it for everyone: content and attachments are then empty */
	deletedAt?: string | null;
}

/** "me": only I stop seeing it. "everyone": the sender takes it back for both people */
export type DeleteScope = 'me' | 'everyone';

export interface Partner extends User {
	online?: boolean;
}

export interface LastMessage {
	_id?: string;
	content: string;
	hasAttachments: boolean;
	senderId: string;
	status: MessageStatus;
	createdAt: string;
	deleted?: boolean;
}

export interface ChatSummary {
	_id: string;
	partner: Partner | null;
	lastActivityAt: string;
	lastMessage?: LastMessage | null;
	unreadCount?: number;
}
