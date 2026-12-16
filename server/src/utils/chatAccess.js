const mongoose = require('mongoose');
const Chat = require('../models/chat.model');
const Message = require('../models/message.model');
const HttpError = require('./httpError');

const isId = (v) => mongoose.isValidObjectId(v) && String(new mongoose.Types.ObjectId(String(v))) === String(v);

// The chat, if `userId` is one of its two people; otherwise null. Every chat and message route/event goes through here.
const findChatFor = async (chatId, userId) => {
	if (!isId(chatId)) return null;
	return Chat.findOne({ _id: chatId, participants: userId });
};

const requireChatFor = async (chatId, userId) => {
	if (!isId(chatId)) throw new HttpError(400, 'Invalid chat id');
	const chat = await findChatFor(chatId, userId);
	if (!chat) throw new HttpError(404, 'Chat not found');
	return chat;
};

// A message and its chat, if `userId` is in that chat. A stranger gets the same 404 as for a message that does not exist
const requireMessageFor = async (messageId, userId) => {
	if (!isId(messageId)) throw new HttpError(400, 'Invalid message id');
	const message = await Message.findById(messageId);
	const chat = message && (await findChatFor(message.chat, userId));
	if (!chat) throw new HttpError(404, 'Message not found');
	return { message, chat };
};

const otherParticipant = (chat, userId) => chat.participants.find((p) => String(p) !== String(userId));

module.exports = { isId, findChatFor, requireChatFor, requireMessageFor, otherParticipant };
