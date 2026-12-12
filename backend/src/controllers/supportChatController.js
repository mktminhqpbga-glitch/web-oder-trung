import {
  listSupportChats, readCustomerChat, readSupportChat, replySupportChat, sendCustomerMessage,
} from '../services/supportChatService.js';

export async function getChat(req, res) {
  res.json(await readCustomerChat(req.shopSession, req.query));
}

export async function postMessage(req, res) {
  const result = await sendCustomerMessage(req.shopSession, req.body);
  res.status(result.replayed ? 200 : 201).json(result);
}

export async function getSupportChats(req, res) {
  res.json(await listSupportChats(req.shopSession, req.query));
}

export async function getSupportMessages(req, res) {
  res.json(await readSupportChat(req.shopSession, req.params.id, req.query));
}

export async function postSupportReply(req, res) {
  const result = await replySupportChat(req.shopSession, req.params.id, req.body);
  res.status(result.replayed ? 200 : 201).json(result);
}
