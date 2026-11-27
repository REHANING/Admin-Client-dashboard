const router = require('express').Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok', uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
});

router.use('/auth', require('./authRoutes'));
router.use('/public', require('./publicRoutes'));
router.use('/client', require('./clientRoutes'));
router.use('/staging', require('./stagingRoutes'));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
