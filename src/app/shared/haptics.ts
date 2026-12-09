let tick: HTMLLabelElement | null = null;

/**
 * A short tap of haptic feedback, where the device allows it.
 * Android browsers support the Vibration API. iOS Safari does not, but toggling a hidden `<input switch>` makes
 * iOS 17.4+ play its switch tick, so we click one. That only works from inside a tap handler, which is where this is called.
 */
export function haptic(): void {
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
      return;
    }
    if (!tick) {
      tick = document.createElement('label');
      tick.setAttribute('aria-hidden', 'true');
      tick.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      tick.appendChild(input);
      document.body.appendChild(tick);
    }
    tick.click();
  } catch {
    // No haptics available: nothing to do.
  }
}
