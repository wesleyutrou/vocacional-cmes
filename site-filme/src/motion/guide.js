// The guide: the scroll brake. The page always scrolls tied to the gesture and never stops by itself, but it never flies.
// Wheel (mouse and trackpad): the scroll target never gets more than ADVANCE screens ahead of where the page is; however
// strong the gesture, the page moves at most ~1.8 screens per second and each scene has time to play.
// Touch (Lenis drives touch, with syncTouch): the dragging finger moves the page along, and the film follows the finger; on
// release, the momentum is done here, with a ceiling of INERTIA screens. The phone's native momentum would pass several screens of
// film in one flick; with a ceiling too short, it tires the finger. In between: twice Lenis's momentum, up to 2.4 screens, more
// or less one flick per scene.
// A touch with no drag (a tap) and a two-finger one (pinch) go straight through, with no preventDefault: canceling touchend
// would kill every button's click, and the pinch belongs to the browser.

const ADVANCE = 0.3; // screens of slack between the target and the page (Lenis damps at 6/s: ~1.8 screens/s at most)
const INERTIA = 2.4; // screens, at most, the page moves on its own after the finger lets go
const GAIN = 2; // touch momentum yields twice Lenis's (|v|^1.7)

export function createGuide({ lenis }) {
  if (!lenis) return null;

  function run(data) {
    const { deltaY, event } = data;
    if (event.ctrlKey || !deltaY) return true;
    const target = lenis.targetScroll;
    const right = Math.sign(deltaY);
    const lim = lenis.animatedScroll + right * ADVANCE * innerHeight;
    const fresh = right > 0 ? Math.max(target, Math.min(target + deltaY, lim)) : Math.min(target, Math.max(target + deltaY, lim));
    data.deltaY = fresh - target;
    if (Math.abs(data.deltaY) < 0.5) { if (event.cancelable) event.preventDefault(); return false; }
    return true;
  }

  function touch(data) {
    const { deltaY, event } = data;
    if (event.touches?.length > 1) return false; // pinch: the browser does the zoom
    if (event.type !== 'touchend' || !deltaY) return true; // arrasto e clique: o Lenis cuida (o clique passa direto)
    // let go after dragging: the momentum, with a ceiling (Lenis would do |v|^1.7 with no limit)
    const v = Math.abs(lenis.velocity);
    if (v < 0.5) return false;
    const d = Math.sign(deltaY) * Math.min(GAIN * v ** lenis.options.touchInertiaExponent, INERTIA * innerHeight);
    lenis.scrollTo(lenis.targetScroll + d, { lerp: lenis.options.syncTouchLerp, programmatic: false });
    return false;
  }

  lenis.options.virtualScroll = (data) => (data.event.type.includes('touch') ? touch(data) : run(data));
  return {};
}
