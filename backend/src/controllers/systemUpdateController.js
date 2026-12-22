import { systemUpdate } from '../services/systemUpdateService.js';

export const updateAction = (command) => async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const result = await systemUpdate(req.shopSession, command, req.body);
  res.status(command === 'apply' ? 202 : 200).json(result);
};
