const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { startTestServer } = require('./helpers');
const Message = require('../src/models/message.model');
const { DELETE_FOR_EVERYONE_MS } = require('../src/services/messageService');

let t, ann, bob, cat, chatId;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const del = (who, messageId, scope) => t.api('DELETE', `/messages/${messageId}?for=${scope}`, { token: who.token });
const messagesOf = async (who) => (await t.api('GET', `/messages/${chatId}`, { token: who.token })).body.messages;
const lastMessageOf = async (who) => (await t.api('GET', '/chats', { token: who.token })).body.chats[0].lastMessage;

// Sends a text from `who` over a socket and resolves with its id once the server has saved it
const senders = new Map();
const sendText = async (who, text) => {
	if (!senders.has(who)) senders.set(who, await t.socketFor(who.token));
	const s = senders.get(who);
	const id = new mongoose.Types.ObjectId().toHexString();
	const ack = await new Promise((r) => s.emit('newMessage', { chatId, message: text, _id: id }, r));
	assert.equal(ack.ok, true);
	return id;
};

before(async () => {
	t = await startTestServer();
	[ann, bob, cat] = [await t.register('Ann'), await t.register('Bob'), await t.register('Cat')];
	chatId = (await t.api('POST', '/chats', { token: ann.token, body: { userId: bob.user._id } })).body.chat._id;
});
after(() => t.stop());

test('the sender deletes for everyone: both people see it live and after a reload, text wiped', async () => {
	const [a, b] = [await t.socketFor(ann.token), await t.socketFor(bob.token)];
	const id = await sendText(ann, 'a secret');

	const toAnn = t.waitFor(a, 'messageDeleted');
	const toBob = t.waitFor(b, 'messageDeleted');
	const res = await del(ann, id, 'everyone');
	assert.equal(res.status, 200);
	assert.equal(res.body.message.content, '');
	assert.ok(res.body.message.deletedAt);

	for (const event of await Promise.all([toAnn, toBob])) {
		assert.equal(event._id, id);
		assert.equal(event.chat, chatId);
		assert.equal(event.content, '');
		assert.ok(event.deletedAt);
	}

	const stored = (await messagesOf(bob)).find((m) => m._id === id);
	assert.equal(stored.content, '');
	assert.ok(stored.deletedAt);
	assert.equal((await Message.findById(id).lean()).content, '', 'the text is gone from the database too');

	const preview = await lastMessageOf(bob);
	assert.equal(preview._id, id);
	assert.equal(preview.deleted, true);
	assert.equal(preview.content, '');
});

test('deleting an attachment for everyone removes its file from disk', async () => {
	const form = new FormData();
	form.append('chatId', chatId);
	form.append('files', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
	const upload = await fetch(`${t.url}/api/messages/attachments`, { method: 'POST', headers: { Authorization: `Bearer ${ann.token}` }, body: form });
	const { message } = await upload.json();
	const fileUrl = `${t.url}${message.attachments[0].url}`;
	assert.equal((await fetch(fileUrl)).status, 200);

	assert.equal((await del(ann, message._id, 'everyone')).status, 200);
	assert.equal((await fetch(fileUrl)).status, 404);
	const stored = (await messagesOf(ann)).find((m) => m._id === message._id);
	assert.deepEqual(stored.attachments, []);
});

test('only the sender may delete for everyone; a stranger cannot delete at all', async () => {
	const id = await sendText(ann, 'mine to delete');

	const byReceiver = await del(bob, id, 'everyone');
	assert.equal(byReceiver.status, 403);
	assert.equal((await del(cat, id, 'everyone')).status, 404);
	assert.equal((await del(cat, id, 'me')).status, 404);
	assert.equal((await t.api('DELETE', `/messages/${id}?for=everyone`)).status, 401);

	const stillThere = (await messagesOf(bob)).find((m) => m._id === id);
	assert.equal(stillThere.content, 'mine to delete');
	assert.equal(stillThere.deletedAt, null);
});

test('bad requests are refused: unknown scope, invalid id, unknown message', async () => {
	const id = await sendText(ann, 'hello');
	assert.equal((await del(ann, id, 'nobody')).status, 400);
	assert.equal((await t.api('DELETE', `/messages/${id}`, { token: ann.token })).status, 400);
	assert.equal((await del(ann, 'not-an-id', 'everyone')).status, 400);
	assert.equal((await del(ann, '65f0000000000000000000ff', 'everyone')).status, 404);
});

test('delete for everyone is refused after the time limit', async () => {
	const id = await sendText(ann, 'too old to take back');
	// createdAt is immutable in Mongoose: move it back with the driver
	await Message.collection.updateOne({ _id: new mongoose.Types.ObjectId(id) }, { $set: { createdAt: new Date(Date.now() - DELETE_FOR_EVERYONE_MS - 1000) } });

	const res = await del(ann, id, 'everyone');
	assert.equal(res.status, 403);
	assert.match(res.body.message, /within 60 minutes/);
	assert.equal((await messagesOf(bob)).find((m) => m._id === id).content, 'too old to take back');
	// "for me" has no time limit
	assert.equal((await del(ann, id, 'me')).status, 200);
});

test('delete for me hides it only for me, syncs my other apps, and the chat list falls back', async () => {
	const [a, bobsLaptop] = [await t.socketFor(ann.token), await t.socketFor(bob.token)];
	let annWasTold = false;
	a.on('messageHidden', () => (annWasTold = true));

	const first = await sendText(ann, 'first');
	const second = await sendText(ann, 'second');

	const synced = t.waitFor(bobsLaptop, 'messageHidden');
	assert.equal((await del(bob, second, 'me')).status, 200);
	assert.deepEqual(await synced, { chatId, messageId: second });

	assert.equal((await messagesOf(bob)).some((m) => m._id === second), false);
	assert.equal((await messagesOf(ann)).some((m) => m._id === second), true);
	assert.equal((await lastMessageOf(bob))._id, first);
	assert.equal((await lastMessageOf(ann))._id, second);

	await sleep(150);
	assert.equal(annWasTold, false, 'the other person is not told about "delete for me"');
});

test('deleting twice is safe: one event, same result', async () => {
	const b = await t.socketFor(bob.token);
	const id = await sendText(ann, 'double click');
	let events = 0;
	b.on('messageDeleted', (m) => m._id === id && events++);

	const [one, two] = await Promise.all([del(ann, id, 'everyone'), del(ann, id, 'everyone')]);
	assert.equal(one.status, 200);
	assert.equal(two.status, 200);
	assert.equal(one.body.message.deletedAt, two.body.message.deletedAt);

	await sleep(150);
	assert.equal(events, 1);
});
