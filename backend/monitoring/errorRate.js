/**
 * Counts unexpected server errors (HTTP 5xx) in a sliding window. The status monitor uses it,
 * so a burst of server errors shows up on the public status page as a failing check.
 */
const createErrorRate = ({ windowMs = 5 * 60 * 1000, now = () => Date.now(), max = 10000 } = {}) => {
  const times = [];
  const prune = () => {
    const cutoff = now() - windowMs;
    while (times.length && times[0] < cutoff) times.shift();
  };
  return {
    record() {
      times.push(now());
      if (times.length > max) times.shift();
    },
    count() {
      prune();
      return times.length;
    },
    windowMs,
  };
};

const serverErrors = createErrorRate({ windowMs: (Number(process.env.STATUS_ERROR_WINDOW_SEC) || 300) * 1000 });

module.exports = { createErrorRate, serverErrors };
