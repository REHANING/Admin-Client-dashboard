/**
 * Staging infrastructure provider, selected with STAGING_PROVIDER:
 *   simulated (default) - timed steps, no infrastructure
 *   docker              - WordPress staging on a local Docker stack (demo on this computer)
 * Neither is connected to PKHosting. A provider for PKHosting's own hosting nodes
 * (not built yet: needs server access) would plug in here with the same interface:
 *   { name, run(stepKey, ctx), applySettings?(env, { passwordProtected, password }) }
 */
const PROVIDERS = {
  simulated: () => require('./simulated'),
  docker: () => require('./docker'),
};

const getProvider = () => {
  const key = (process.env.STAGING_PROVIDER || 'simulated').toLowerCase();
  if (!PROVIDERS[key]) throw new Error(`Unknown STAGING_PROVIDER "${key}". Use: ${Object.keys(PROVIDERS).join(', ')}`);
  return PROVIDERS[key]();
};

module.exports = { getProvider };
