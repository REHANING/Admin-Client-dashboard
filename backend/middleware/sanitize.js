/**
 * Strips keys starting with "$" or containing "." from body/params/query to
 * prevent MongoDB operator injection (e.g. { "email": { "$gt": "" } }).
 */
const clean = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(clean);
  Object.keys(obj).forEach((key) => {
    if (key.startsWith('$') || key.includes('.')) {
      delete obj[key];
    } else {
      obj[key] = clean(obj[key]);
    }
  });
  return obj;
};

const mongoSanitize = (req, _res, next) => {
  clean(req.body);
  clean(req.params);
  clean(req.query);
  next();
};

module.exports = mongoSanitize;
