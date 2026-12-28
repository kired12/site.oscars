(() => {
  const cover = document.querySelector('.historical-intro');
  const horizontal = cover?.querySelector('.cover-ruler');
  const vertical = document.querySelector('#story > .reel .release-ruler');
  if (!horizontal || !vertical) return;
  const from = [...horizontal.querySelectorAll('a')];
  const to = [...vertical.querySelectorAll('a')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const overlay = document.createElement('div');
  overlay.className = 'ruler-transition';
  overlay.hidden = true;
  overlay.setAttribute('aria-hidden', 'true');
  const tracks = from.slice(1).map(() => document.createElement('i'));
  const dots = from.map(() => document.createElement('b'));
  const years = from.map(link => {
    const year = document.createElement('span');
    year.textContent = link.textContent;
    return year;
  });
  overlay.append(...tracks, ...dots, ...years);
  document.body.append(overlay);

  const blend = (from, to, amount) => from + (to - from) * amount;
  const unit = number => Math.max(0, Math.min(1, number));
  const position = ({x, y}) => `translate3d(${x}px, ${y}px, 0)`;

  function measure(link, onCover) {
    const range = document.createRange();
    range.selectNodeContents(link);
    const text = range.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    const css = getComputedStyle(link);
    const marker = getComputedStyle(link, onCover ? '::after' : '::before');
    const size = parseFloat(marker.width);
    return {
      center: {x: text.left + text.width / 2, y: text.top + text.height / 2},
      marker: onCover ? {x: box.left + box.width / 2, y: box.bottom - size / 2} :
        {x: box.left + parseFloat(marker.left) + size / 2, y: box.top + box.height / 2},
      size, font: parseFloat(css.fontSize), weight: Number(css.fontWeight), color: css.color,
    };
  }

  let scheduled = false;
  function paint() {
    scheduled = false;
    const edge = cover.getBoundingClientRect().bottom;
    const rulerEdge = horizontal.getBoundingClientRect().bottom;
    const start = innerHeight * .57;
    const end = innerHeight * .16;
    const progress = unit((start - rulerEdge) / (start - end));
    const canAnimate = !reduced.matches && !horizontal.matches(':focus-within') && !vertical.matches(':focus-within');
    const moving = canAnimate && progress > 0 && progress < 1;
    const root = document.documentElement;
    root.classList.toggle('ruler-at-cover', canAnimate && progress === 0);
    root.classList.toggle('ruler-at-reel', canAnimate && progress === 1);
    root.classList.toggle('ruler-in-transit', moving);
    overlay.hidden = !moving;
    if (!moving) return;

    const amount = progress * progress * (3 - 2 * progress);
    // Move toward the left gutter before descending over the film stills.
    const across = amount * (2 - amount);
    const coords = (first, last) => ({
      x: blend(first.x, last.x, across), y: blend(first.y, last.y, amount),
    });
    const colorAt = (y, first, last) =>
      `color-mix(in srgb, ${last} ${100 * unit((y - edge + 19) / 38)}%, ${first})`;
    const points = years.map((label, index) => {
      const first = measure(from[index], true);
      const last = measure(to[index], false);
      const center = coords(first.center, last.center);
      const marker = coords(first.marker, last.marker);
      label.style.transform = position(center) + ' translate(-50%, -50%)';
      label.style.fontSize = blend(first.font, last.font, amount) + 'px';
      label.style.fontWeight = String(blend(first.weight, last.weight, amount));
      label.style.color = colorAt(center.y, first.color, last.color);
      const dot = dots[index];
      dot.style.width = blend(first.size, last.size, amount) + 'px';
      dot.style.transform = position(marker) + ' translate(-50%, -50%)';
      dot.style.color = colorAt(marker.y, '#c8b17a', '#9e8655');
      return marker;
    });
    tracks.forEach((track, index) => {
      const first = points[index], last = points[index + 1];
      const dx = last.x - first.x, dy = last.y - first.y;
      track.style.width = Math.hypot(dx, dy) + 'px';
      track.style.transform = position(first) + ` rotate(${Math.atan2(dy, dx)}rad)`;
      track.style.color = colorAt((first.y + last.y) / 2, '#c8b17a', '#9e8655');
    });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(paint);
  }
  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule);
  document.addEventListener('focusin', schedule);
  document.addEventListener('focusout', schedule);
  reduced.addEventListener('change', schedule);
  document.fonts.ready.then(schedule);
  schedule();
})();
