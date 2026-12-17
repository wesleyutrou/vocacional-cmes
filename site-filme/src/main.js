// the CSS doesn't come in here: it comes through <link> in index.html (src/styles/site.css). Imported by JS, the page
// showed raw for an instant on reload.
import './motion/scrolling.js';
import { createScroll } from './motion/smooth.js';
import { createGuide } from './motion/guide.js';
import { scrollbar } from './motion/scrollbar.js';
import { createFilm } from './motion/film.js';
import { createMenu } from './motion/menu.js';
import { createEtapas } from './motion/etapas.js';

document.documentElement.classList.add('js');
// reloading always goes back to the top: the hero is the loading screen, and the film's height only exists after the JS (with the
// browser's restoration, it sometimes came back to the middle, sometimes not)
history.scrollRestoration = 'manual';

const lenis = createScroll();
createGuide({ lenis });
scrollbar({ lenis });
createFilm({ lenis });
createMenu({ lenis });
createEtapas({ lenis });
