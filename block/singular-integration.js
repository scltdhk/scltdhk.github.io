/* Singular Web SDK 1.4.8 supplies the clipboard payload. The browser confirms the write. */
(function () {
  'use strict';
  const c = window.BLOCK_SINGULAR_CONFIG || {};
  const entries = Object.freeze({
    'one-clipboard': {policy:'first_ad_1', clipboard:true},
    'two-clipboard': {policy:'first_ad_2', clipboard:true},
    'one-ordinary': {policy:'first_ad_1', clipboard:false},
    'two-ordinary': {policy:'first_ad_2', clipboard:false}
  });
  const requested = new URL(location.href).searchParams.getAll('entry');
  // Fixed reviewed choices only. Missing, duplicated or unknown inputs keep baseline policy.
  const entry = requested.length === 1 && Object.hasOwn(entries, requested[0]) ? entries[requested[0]] : null;
  let ready = false;
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const notice = document.querySelector('#clipboard-notice');
  const checkbox = document.querySelector('#clipboard-use');
  const status = document.querySelector('#clipboard-status');
  const clipboardEntry = !!(entry?.clipboard && isIos);
  const showStatus = message => { if (status) status.textContent = message; };
  const setState = state => {
    document.documentElement.dataset.singularState = state;
    if (!clipboardEntry) return;
    const messages = {
      loading: 'Loading Singular…',
      ready: 'Singular is ready. Check the box and tap App Store.',
      disabled: 'Clipboard testing is unavailable.',
      configuration_missing: 'Clipboard testing configuration is missing.',
      sdk_load_failed: 'Singular could not load. Reload this page and try again.',
      initialization_failed: 'Singular could not start. Reload this page and try again.'
    };
    showStatus(messages[state] || '');
  };
  if (clipboardEntry && notice) notice.hidden = false;
  const validHttps = value => {try {const u = new URL(value);return u.protocol === 'https:' && !u.username && !u.password;} catch {return false;}};
  const validBase = value => {if (!validHttps(value)) return false;const u = new URL(value);return u.hostname.endsWith('.sng.link') && u.pathname !== '/' && !u.hash;};
  const buttons = [...document.querySelectorAll('.store')];
  buttons.forEach((button, index) => {
    const store = index === 0 ? c.androidStoreUrl : c.iosStoreUrl;
    const expected = index === 0 ? 'play.google.com' : 'apps.apple.com';
    if (validHttps(store) && new URL(store).hostname === expected) button.href = store;
  });
  if (c.testOnly === true && !entry) {setState('test_entry_required');return;}
  if (c.enabled !== true) {setState('disabled');return;}
  if (!c.sdkKey || !c.sdkSecret || !c.productId || !validBase(c.iosBaseLink)) {setState('configuration_missing');return;}
  setState('loading');
  // Script is async: neither hero painting nor download links wait for the SDK/network.
  const script = document.createElement('script');
  script.src = 'https://web-sdk-cdn.singular.net/singular-sdk/1.4.8/singular-sdk.js';
  script.async = true;
  script.onerror = () => setState('sdk_load_failed');
  script.onload = () => {
    try {
      const config = new window.SingularConfig(c.sdkKey, c.sdkSecret, c.productId)
        .withInitFinishedCallback(() => {ready = true;setState('ready');});
      window.singularSdk.init(config);
    } catch {setState('initialization_failed');}
  };
  document.head.appendChild(script);
  async function openWithVerifiedClipboard(sdk, link) {
    const enriched = sdk.enrichUrlWithClipboardDdlFlow(link);
    const destination = new URL(enriched);
    if (!validHttps(enriched) || destination.origin !== new URL(link).origin) throw new Error('Invalid destination');
    // The pinned SDK puts the exact string it attempts to copy in the new ecid parameter.
    const values = destination.searchParams.getAll('ecid');
    const payload = values.at(-1);
    const previousValues = new URL(link).searchParams.getAll('ecid');
    if (values.length !== previousValues.length + 1 || !validHttps(payload)) throw new Error('Missing clipboard payload');
    const clipboardUrl = new URL(payload);
    if (clipboardUrl.origin !== location.origin || !/^\/__singular_ddl__\/[^/]+$/.test(clipboardUrl.pathname) ||
        clipboardUrl.search || clipboardUrl.hash) throw new Error('Invalid clipboard payload');

    await navigator.clipboard.writeText(payload);
    showStatus('Clipboard saved. Opening App Store…');
    document.documentElement.dataset.singularLastAction = 'clipboard_written';
    location.assign(destination.href);
  }

  let writing = false;
  buttons.forEach((button, index) => {
    const base = index === 0 ? c.androidBaseLink : c.iosBaseLink;
    button.addEventListener('click', async event => {
      const clipboard = clipboardEntry && index === 1 && checkbox?.checked;
      if (index === 1 && writing) {
        event.preventDefault();
        return;
      }
      if (clipboard) event.preventDefault();
      if (!ready || !validBase(base)) {
        if (clipboard) {
          const state = document.documentElement.dataset.singularState;
          showStatus(state === 'loading' ? 'Singular is still loading. Wait for the ready message, then tap again.' :
            'Singular is unavailable. Reload this page and try again.');
        }
        return;
      }
      if (clipboard && (!window.isSecureContext || typeof navigator.clipboard?.writeText !== 'function')) {
        showStatus('Clipboard writing is unavailable in this browser. Open this page in Safari and try again.');
        return;
      }

      const sdk = window.singularSdk;
      try {
        const target = entry ? 'blockdoku-bdki://startup?policy=' + entry.policy + '&v=1' : undefined;
        const marker = entry ? 'block_startup_v1:' + (clipboard ? 'clipboard' : 'ordinary') : undefined;
        const installedTarget = entry ? 'blockdoku-bdki://navigate?page=daily&v=1' : undefined;
        const link = sdk.buildWebToAppLink(base, installedTarget, marker, target);
        if (!validHttps(link) || new URL(link).origin !== new URL(base).origin) throw new Error('Invalid tracking link');
        if (clipboard) {
          writing = true;
          showStatus('Saving to the clipboard…');
          await openWithVerifiedClipboard(sdk, link);
        } else {
          button.href = link;
          document.documentElement.dataset.singularLastAction = 'ordinary_link';
        }
      } catch {
        if (clipboard) {
          showStatus('Clipboard writing could not be confirmed. App Store was not opened. Tap again to retry.');
          document.documentElement.dataset.singularLastAction = 'clipboard_failed';
        } else {
          const store = index === 0 ? c.androidStoreUrl : c.iosStoreUrl;
          button.href = validHttps(store) && new URL(store).hostname === (index === 0 ? 'play.google.com' : 'apps.apple.com') ? store : 'https://www.google.com/';
          document.documentElement.dataset.singularLastAction = 'fallback';
        }
      } finally {
        if (clipboard) writing = false;
      }
    });
  });
})();
