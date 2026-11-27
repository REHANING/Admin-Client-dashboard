/**
 * Uniform success envelope: { success, message?, data, meta? }
 */
const sendSuccess = (res, { data = null, message, meta, statusCode = 200 } = {}) => {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  if (meta) body.meta = meta;
  return res.status(statusCode).json(body);
};

module.exports = { sendSuccess };
