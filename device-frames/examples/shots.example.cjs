// Example shot list for capture.cjs. Copy it next to the project, point `url` at the running app
// and keep only the devices the deliverable needs.
module.exports = {
  url: 'http://localhost:5173',        // or try the demo app: python3 -m http.server 5173 --directory examples/demo
  colorScheme: 'light',
  storage: { 'tour.done': '1' },        // skip first-run tours, banners, consent dialogs
  waitFor: '#app',
  delay: 600,
  hide: [],                             // e.g. ['.cookie-banner', '#intercom-container']
  frame: { bg: 'transparent', scale: 2 },
  shots: [
    { name: 'home-phone', device: 'iphone-18-pro', path: '/' },
    { name: 'home-phone-dark', device: 'iphone-18-pro', path: '/', colorScheme: 'dark' },
    { name: 'home-duo', device: 'iphone-duo-open', path: '/' },
    { name: 'home-tablet', device: 'ipad-pro-11', path: '/', landscape: true },
    { name: 'home-laptop', device: 'macbook-pro-14', path: '/' },
    { name: 'home-browser', device: 'browser', path: '/', frame: { urlLabel: 'example.com' } },
    // a state reached by interaction: scroll, open a panel, type
    { name: 'scrolled', device: 'iphone-17', path: '/', run: async page => { await page.mouse.wheel(0, 400); } },
  ],
};
