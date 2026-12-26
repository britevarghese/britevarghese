// The Windows app's window, in the game's own colours: Windows draws no title bar on it (desktop/main.js), the page does.
//
// In a window there is a bar along the top: the app's menu, the name, full screen, and a place for Windows' own minimise,
// maximise and close buttons, which take the colour of the world picked, as the pages do. The page stands below it
// (:root.win-bar in style.css). Over the whole screen, which is how the game opens, there is no bar: the front page has
// the buttons in its corner instead, and the pause menu has Quit game.

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICONS = {
  menu: icon('M4 7h16M4 12h16M4 17h16'),
  minimize: icon('M5 12h14'),
  full: icon('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'),
  window: icon('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'),
  close: icon('M6 6l12 12M18 6L6 18'),
};

/** A colour as the app takes it, #rrggbb, from the page's own (null for anything else). */
export function hex(colour) {
  const c = String(colour || '').trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(c) ? c : /^#[0-9a-f]{3}$/.test(c) ? `#${[...c.slice(1)].map((k) => k + k).join('')}` : null;
}

/**
 * Put the bar on the app's window, and the buttons on the front page. `app` is window.trailbreakDesktop (none in a
 * browser: nothing happens); `full` is whether the player has the game over the whole screen, and `keep(on)` is told
 * when that changes, by whichever way (F11, the bar, the settings).
 */
export function windowBar(app, { full = true, keep = () => {} } = {}) {
  if (!app?.windowMenu) return;
  const root = document.documentElement;
  const button = (what, title, run) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `wb wb-${what}`; b.title = title; b.setAttribute('aria-label', title); b.innerHTML = ICONS[what];
    b.tabIndex = -1;                                  // (Enter and Space are the game's: the bar never holds them)
    b.onclick = () => { b.blur(); run(b); };
    return b;
  };
  const menu = () => button('menu', 'Menu (Alt)', (b) => { const r = b.getBoundingClientRect(); app.windowMenu(Math.round(r.left), Math.round(r.bottom + 2)); });

  const bar = document.createElement('div');
  bar.id = 'win-bar';
  const name = document.createElement('div');
  name.className = 'wb-name';
  name.innerHTML = '<svg class="logo-peaks" aria-hidden="true"><use href="#i-peaks"/></svg><i>OFFROAD</i><b>LEGENDS</b>';
  bar.append(menu(), name, button('full', 'Full screen (F11)', () => app.fullScreen(true)));
  root.insertBefore(bar, document.body);

  const corner = document.createElement('div');
  corner.className = 'win-ctl';
  corner.append(menu(), button('minimize', 'Minimise', () => app.minimize()), button('window', 'Play in a window (F11)', () => app.fullScreen(false)), button('close', 'Quit the game', () => app.quit()));
  document.querySelector('#lobby .topbar')?.append(corner);

  const quit = document.getElementById('menu-quit');
  if (quit) {
    // (twice, as it is among the buttons a player presses mid-drive)
    const label = quit.querySelector('span'), says = label.textContent;
    let sure = 0;
    quit.classList.remove('hidden');
    quit.onclick = () => {
      if (sure) { app.quit(); return; }
      label.textContent = 'Press again to quit';
      sure = setTimeout(() => { sure = 0; label.textContent = says; }, 3000);
    };
  }

  const stand = (on) => {
    root.classList.toggle('win-full', on);
    root.classList.toggle('win-bar', !on);
    dispatchEvent(new Event('resize'));               // (the page is as tall as the window again, or less the bar)
  };
  stand(!!app.isFullScreen());
  app.onFullScreen((on) => { stand(on); keep(on); });
  app.fullScreen(full);

  const paint = () => { const c = hex(getComputedStyle(root).getPropertyValue('--accent-hi')); if (c) app.barColour(c); };
  paint();
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ['data-world'] });
}
