(function () {
  const DEPLOYED_API_BASE_URL = 'https://otokwikk-backend.onrender.com';
  const localHosts = ['localhost', '127.0.0.1'];
  const isLocal = localHosts.includes(window.location.hostname);
  const isGitHubPages = window.location.hostname.endsWith('github.io');
  const configuredUrl = window.OTOKWIKK_API_BASE_URL || DEPLOYED_API_BASE_URL;

  if (configuredUrl) {
    window.OTOKWIKK_API_BASE_URL = configuredUrl.replace(/\/$/, '');
    return;
  }

  window.OTOKWIKK_API_BASE_URL = window.location.origin + '/api';

  if (isGitHubPages && !isLocal) {
    console.warn('Set DEPLOYED_API_BASE_URL in js/app-config.js to your deployed backend /api URL.');
  }
})();
