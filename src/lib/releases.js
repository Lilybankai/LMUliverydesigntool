// The "What's new" pop-up content. To announce a release, replace LATEST_RELEASE
// and give it a new `id`: everyone who has been here before then sees it once.
export const LATEST_RELEASE = {
  id: '2027-01-01',
  date: '30 December 2026',
  title: 'Camaro ZL1, Car Parts and Chrome',
  // `icon` is a key of ICONS in WhatsNewDialog.jsx.
  items: [
    {
      icon: 'car',
      title: 'New car: Chevrolet Camaro ZL1',
      text: 'Find it under the new IC class. That makes 39 cars to paint.',
    },
    {
      icon: 'parts',
      title: 'Car Parts',
      text: "Pick a body panel by name from the left panel and add it as a layer. Hover over one to see where it is. Works on every car.",
    },
    {
      icon: 'mask',
      title: 'Mask artwork to a panel',
      text: 'Put a shape, sticker or image in a folder with car parts and it stays inside them. Change it with Mask to in Properties.',
    },
    {
      icon: 'chrome',
      title: 'Make Chrome',
      text: "One switch in Properties gives a layer a mirror finish. Then set the option it names to Chrome / Reflective in LMU's Material Settings.",
    },
    {
      icon: 'overlay',
      title: 'Recolour your images',
      text: 'Turn on Colour Overlay to make an imported logo or sticker any colour. Switch it off to get the original back.',
    },
    {
      icon: 'material',
      title: 'Material regions',
      text: 'Set a layer or folder to base paint, carbon, option 1, option 2 or stickers. Turn on Region Map to preview it.',
    },
  ],
  notice: {
    title: 'Exports now come with two files',
    text: 'Put both customskin.tga and customskin_region.tga in your livery folder. The second one tells LMU which finish goes where.',
  },
};

const SEEN_KEY = 'lmu_release_seen';

export function markReleaseSeen() {
  try { localStorage.setItem(SEEN_KEY, LATEST_RELEASE.id); } catch { /* ignore */ }
}

/** Storage being blocked counts as seen, so the pop-up can't return on every load. */
export function hasSeenRelease() {
  try { return localStorage.getItem(SEEN_KEY) === LATEST_RELEASE.id; } catch { return true; }
}
