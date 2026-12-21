interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  amp: number;
  freq: number;
  alpha: number;
}

export function startSnow(): void {
  const canvas = document.getElementById('snow') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let animationEnabled = true;
  try {
    animationEnabled = JSON.parse(localStorage.getItem('sa.anim') ?? 'true') !== false;
  } catch {
    animationEnabled = true;
  }
  const animate = !reduced && animationEnabled;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0;
  let height = 0;
  const flakes: Flake[] = [];
  let frame = 0;
  let running = false;
  let last = 0;

  const isDark = (): boolean =>
    document.documentElement.getAttribute('data-theme') !== 'light';

  const makeFlake = (initial: boolean): Flake => {
    const radius = 1 + Math.random() * 1.8;
    return {
      x: Math.random() * width,
      y: initial ? Math.random() * height : -6,
      r: radius,
      vy: 8 + radius * 6 + Math.random() * 9,
      phase: Math.random() * Math.PI * 2,
      amp: 6 + Math.random() * 16,
      freq: 0.15 + Math.random() * 0.35,
      alpha: 0.22 + Math.random() * 0.34
    };
  };

  const resize = (): void => {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = Math.round(Math.min(140, Math.max(36, width / 13)));
    while (flakes.length > target) flakes.pop();
    while (flakes.length < target) flakes.push(makeFlake(true));
  };

  const draw = (dt: number): void => {
    ctx.clearRect(0, 0, width, height);
    const dark = isDark();
    for (const flake of flakes) {
      flake.phase += flake.freq * dt;
      flake.y += flake.vy * dt;
      const x = flake.x + Math.sin(flake.phase) * flake.amp;
      if (flake.y - flake.r > height) {
        flake.y = -flake.r;
        flake.x = Math.random() * width;
      }
      ctx.beginPath();
      ctx.arc(x, flake.y, flake.r, 0, Math.PI * 2);
      ctx.fillStyle = dark
        ? `rgba(255,255,255,${flake.alpha})`
        : `rgba(96,106,138,${flake.alpha * 0.7})`;
      ctx.fill();
    }
  };

  const loop = (now: number): void => {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(dt);
    frame = requestAnimationFrame(loop);
  };

  const startLoop = (): void => {
    if (running) return;
    running = true;
    last = 0;
    frame = requestAnimationFrame(loop);
  };

  const stopLoop = (): void => {
    running = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  resize();
  window.addEventListener('resize', () => {
    resize();
    if (!animate) draw(0);
  });

  if (!animate) {
    draw(0);
    return;
  }

  startLoop();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else startLoop();
  });
}
