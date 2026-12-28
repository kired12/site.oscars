/* Catalogs and shared loading states for actor and film images. */
(() => {
  const root = new URL('.', document.baseURI);
  const actors = window.__ACTOR_MEDIA_INDEX__ || {};
  const films = window.__FILM_MEDIA_INDEX__ || {};
  const load = (path, target) => fetch(new URL(path, root))
    .then(response => response.ok ? response.json() : {})
    .then(data => Object.assign(target, data)).catch(() => {});
  const ready = Promise.all([
    window.__ACTOR_MEDIA_INDEX__ ? null : load('media/catalog/actors.json', actors),
    window.__FILM_MEDIA_INDEX__ ? null : load('media/catalog/films.json', films),
  ]);

  function state(slot, value) {
    slot.classList.toggle('media-loading', value === 'loading');
    slot.classList.toggle('media-missing', value === 'missing');
    if (value === 'loading') slot.setAttribute('aria-busy', 'true');
    else slot.removeAttribute('aria-busy');
  }

  function sources(...paths) {
    return [...new Set(paths.filter(path => typeof path === 'string' &&
      (/^media\/(?:[\w-]+\/)*[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(path) || /^https:\/\//i.test(path))))]
      .map(path => new URL(path, root).href);
  }

  function trackImage(image, slot) {
    if (image.complete) {
      state(slot, image.naturalWidth ? 'ready' : 'missing');
      return;
    }
    state(slot, 'loading');
    function settled(event) {
      image.removeEventListener('load', settled);
      image.removeEventListener('error', settled);
      state(slot, event.type === 'load' ? 'ready' : 'missing');
    }
    image.addEventListener('load', settled);
    image.addEventListener('error', settled);
  }

  function loadImage(image, slot, urls, onMissing) {
    const queue = [...urls];
    function next() {
      const url = queue.shift();
      if (!url) {
        if (onMissing) return onMissing();
        image.removeAttribute('src');
        state(slot, 'missing');
        return;
      }
      const loaded = () => {
        image.removeEventListener('error', failed);
        state(slot, 'ready');
      };
      const failed = () => {
        image.removeEventListener('load', loaded);
        next();
      };
      image.addEventListener('load', loaded, {once: true});
      image.addEventListener('error', failed, {once: true});
      image.src = url;
    }
    state(slot, 'loading');
    next();
  }

  function render(slot, resolve, canvasSafe = false) {
    const image = new Image();
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    state(slot, 'loading');
    slot.append(image);
    ready.then(() => {
      if (!slot.isConnected) return;
      const {urls, credit} = resolve();
      if (credit) image.title = credit;
      if (!canvasSafe || !urls.length) {
        loadImage(image, slot, urls);
        return;
      }
      image.crossOrigin = 'anonymous';
      loadImage(image, slot, urls, () => {
        image.removeAttribute('crossorigin');
        loadImage(image, slot, urls.filter(url => new URL(url).origin !== root.origin));
      });
    });
  }

  const credit = item => [item?.author, item?.license, item?.source].filter(Boolean).join(' · ');
  function portrait(slot, id, ...preferred) {
    render(slot, () => {
      const item = actors[id];
      return {urls: sources(...preferred, item?.local, item?.url), credit: credit(item)};
    });
  }

  function poster(slot, id, local) {
    render(slot, () => {
      const item = films[id];
      return {urls: item?.fallbackLocal ? sources(local, item?.url, item?.local) : sources(local, item?.local, item?.url), credit: credit(item)};
    }, true);
  }

  window.ActorMedia = {ready, state, sources, trackImage, loadImage, portrait, poster,
    index: id => actors[id], film: id => films[id]};
})();
