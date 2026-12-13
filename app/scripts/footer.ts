// The landscape runs only while the foot of the page is visible.
const castle = document.querySelector<HTMLElement>(".castle")!;
const inView = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  inView.disconnect();
  import("../pixel/castle").then(({ showCastle }) => showCastle(castle));
}, { rootMargin: "200px" });
inView.observe(castle);
