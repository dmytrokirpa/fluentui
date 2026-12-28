import { getMissingFeatures, type PlatformFeature } from '@fluentui/platform-primitives-core-preview';
import { refreshFocusgroups } from './refreshFocusgroups';

/**
 * Loads polyfills for the features that current versions of Firefox and Safari lack, if this browser lacks them.
 * Resolves to all missing features, including those without a polyfill here.
 *
 * Polyfills write attributes to the document. Call this after hydration on server-rendered pages.
 */
export async function loadPolyfills(targetWindow: Window & typeof globalThis): Promise<PlatformFeature[]> {
  const missing = getMissingFeatures(targetWindow);

  await Promise.all([
    missing.includes('focusgroup') &&
      import('@microsoft/focusgroup-polyfill').then(({ polyfillBodyAndObserve }) => {
        polyfillBodyAndObserve();
        // Listeners are deduplicated, so this can be called more than once.
        targetWindow.document.addEventListener('keydown', refreshFocusgroups, { capture: true });
      }),
    missing.includes('interest-invokers') && import('interestfor'),
    missing.includes('dialog-closedby') && import('dialog-closedby-polyfill'),
  ]);

  return missing;
}
