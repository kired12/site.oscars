(() => {
  "use strict";

  const body = document.body;
  const sections = [...document.querySelectorAll("[data-section-path]")];
  const byPath = new Map(sections.map(section => [section.dataset.sectionPath, section]));
  const sequence = document.getElementById("distance-sequence");
  const pin = document.getElementById("distance-pin");
  const personal = document.getElementById("personal-story");
  const finale = sections.at(-1);
  const name = () => location.pathname.replace(/\/$/, "") || "/";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;

  function distanceTravel() {
    return Math.max(0, sequence.offsetHeight - pin.offsetHeight);
  }

  function scrollTarget(section) {
    const travel = section.dataset.distanceStop && distanceTravel();
    if (travel) {
      const top = scrollY + sequence.getBoundingClientRect().top;
      scrollTo({top: Math.round(top + travel * Number(section.dataset.distanceStop)), behavior: "instant"});
    } else {
      section.scrollIntoView({block: "start", behavior: "instant"});
    }
  }

  function updateAddress() {
    frame = 0;
    let path = body.classList.contains("opening-active") ? "/" : "/find";
    if (body.classList.contains("story-locked")) {
      // A shared actor route still opens with its own pair and mode.
      if (name().startsWith("/route/") || location.search) return;
    } else {
      const readingLine = Math.min(96, innerHeight * 0.2);
      const sequenceTop = sequence.getBoundingClientRect().top;
      const travel = distanceTravel();
      for (const section of sections) {
        const {distanceStop, distanceStart, sectionPath} = section.dataset;
        const pinned = distanceStop && travel;
        const top = pinned ? sequenceTop + travel * Number(distanceStart) : section.getBoundingClientRect().top;
        if (top <= (pinned ? 1 : readingLine)) {
          path = section === personal ? personal.dataset.routePath || sectionPath : sectionPath;
        }
      }
      // A short finale can fill most of the viewport before its top reaches the reading line.
      if (finale.getBoundingClientRect().top <= innerHeight / 2 ||
          scrollY + innerHeight >= document.documentElement.scrollHeight - 1) {
        path = finale.dataset.sectionPath;
      }
    }
    if (location.protocol !== "file:" && path !== location.pathname) {
      history.replaceState(history.state, "", path);
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(updateAddress);
  }

  const legacyFilm = location.hash.startsWith("#film-") && document.getElementById(location.hash.slice(1));
  const initial = legacyFilm || byPath.get(name());
  if (initial || name() === "/find") {
    document.dispatchEvent(new CustomEvent("oscars:open-section", {detail: Boolean(initial)}));
    if (initial) {
      scrollTarget(initial);
      // A webfont can change the height of every section above the deep link.
      const initialY = scrollY;
      document.fonts?.ready.then(() => {
        if (Math.abs(scrollY - initialY) <= 1) scrollTarget(initial);
        schedule();
      });
    }
  }

  for (const link of document.querySelectorAll(".cover-ruler a, .release-ruler a")) {
    link.addEventListener("click", event => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const section = byPath.get(new URL(link.href).pathname);
      if (!section) return;
      event.preventDefault();
      section.scrollIntoView({block: "start", behavior: reduced.matches ? "instant" : "smooth"});
      schedule();
    });
  }

  addEventListener("scroll", schedule, {passive: true});
  addEventListener("resize", schedule);
  new ResizeObserver(schedule).observe(body);
  new MutationObserver(schedule).observe(body, {attributes: true, attributeFilter: ["class"]});
  schedule();
})();
