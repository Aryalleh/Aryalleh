// Photo slider: swiping works without this file; it adds the buttons and dots.
document.querySelectorAll('[data-slider]').forEach((root) => {
  const track = root.querySelector('.slides');
  const slides = [...track.children];
  const dots = [...root.querySelectorAll('[data-go]')];
  let at = 0;
  const go = (i) => {
    const n = (i + slides.length) % slides.length;
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Rect difference is signed, so this works in RTL and LTR.
    track.scrollBy({ left: slides[n].getBoundingClientRect().left - track.getBoundingClientRect().left, behavior: smooth ? 'smooth' : 'auto' });
    mark(n);
  };
  const mark = (i) => { at = i; dots.forEach((d, n) => (n === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'))); };
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && mark(slides.indexOf(e.target))), { root: track, threshold: 0.6 });
  slides.forEach((s) => io.observe(s));
  root.querySelector('[data-prev]').addEventListener('click', () => go(at - 1));
  root.querySelector('[data-next]').addEventListener('click', () => go(at + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  root.querySelector('.slide-nav').hidden = false;
  mark(0);
});
