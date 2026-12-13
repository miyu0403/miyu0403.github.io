(() => {
  const canvas = document.querySelector('.footer-particles');
  const footer = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, active: false, strength: 0 };
  const ripples = [];
  let width, height, columns, rows, dust, pointerRadius;
  let visible = false;
  let frame, lastTime, time = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    // Keep the full resolution on small screens and bound the work on HiDPI desktops.
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(2200000 / (width * height)));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    columns = Math.min(268, Math.ceil(width / 5.5));
    rows = Math.min(40, Math.round(height / 12));
    pointerRadius = Math.min(165, height * .32);
    dust = Array.from({ length: columns * 4 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      phase: Math.random() * tau,
      size: .7 + Math.random() ** 3 * 2.4
    }));
    updateColors();
  }

  function updateColors() {
    const dark = document.documentElement.dataset.theme === 'dark';
    const palette = dark
      ? ['#53ffdc', '#58edff', '#86b5ff', '#c6a3ff', '#ffa6e5']
      : ['#00bda2', '#009cdc', '#365aff', '#8240ef', '#de53ab'];
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    palette.forEach((color, i) => gradient.addColorStop(i / (palette.length - 1), color));
    ctx.fillStyle = gradient;
    if (visible && reduced.matches) draw();
  }

  function particle(x, y, size, opacity, sparkle = false) {
    let energy = 0;
    if (pointer.strength > .001 && Math.abs(x - pointer.x) < pointerRadius) {
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const force = Math.max(0, 1 - (dx * dx + dy * dy) / (pointerRadius * pointerRadius));
      energy = force * force * pointer.strength;
      x += (dx - dy * .65) * energy;
      y += (dy + dx * .65) * energy;
    }
    for (const ripple of ripples) {
      const dx = x - ripple.x;
      const dy = y - ripple.y;
      const distance2 = dx * dx + dy * dy;
      if (distance2 < ripple.inner2 || distance2 > ripple.outer2) continue;
      const distance = Math.sqrt(distance2) || 1;
      const band = (distance - ripple.radius) / 54;
      const force = (1 - band * band) ** 2 * ripple.strength;
      x += dx / distance * force * 32;
      y += dy / distance * force * 32;
      energy += force;
    }
    size *= 1.05 + energy * .8;
    const fade = Math.min(1, y / (height * .15), (.94 - y / height) / .22);
    if (fade <= 0) return;
    ctx.globalAlpha = fade * Math.min(1, opacity + energy * .5);
    if (sparkle) {
      const ray = size * 2.4;
      const core = size * .35;
      ctx.beginPath();
      ctx.moveTo(x, y - ray);
      ctx.quadraticCurveTo(x + core, y - core, x + ray, y);
      ctx.quadraticCurveTo(x + core, y + core, x, y + ray);
      ctx.quadraticCurveTo(x - core, y + core, x - ray, y);
      ctx.quadraticCurveTo(x - core, y - core, x, y - ray);
      ctx.fill();
    } else if (size < 3) {
      // Reserve circle paths for large highlights and interaction effects.
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    } else {
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, tau);
      ctx.fill();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const star of dust) {
      const phase = star.phase + time * .6;
      particle(star.x + 14 * Math.sin(phase), star.y + 10 * Math.cos(phase),
        star.size, .36 + .25 * Math.sin(phase * 3), star.size > 3);
    }

    // Sample a folded sheet, with the nearest rows larger and brighter.
    const waveHeight = height * Math.min(1, .64 + width / 1800);
    const sway = .65 * Math.sin(time * .52);
    for (let row = 0; row < rows; row++) {
      const depth = row / (rows - 1);
      const v = 2 * depth - 1;
      const drift = (time * 2.5 + row * .36 + .5 * Math.sin(time + v)) % 1;
      for (let col = -1; col <= columns; col++) {
        const u = (col + drift) / columns;
        const angle = u * tau;
        const edge = (2 * u - 1) ** 2;
        const wave = .13 * Math.cos(2 * angle + v * 1.6 + sway)
          + .12 * v * Math.sin(1.5 * angle + time * .48)
          + .055 * Math.sin(angle * 3 - time * .76 + v * 2.8);
        const y = .34 + edge * .19 + wave * (.65 + edge);
        const light = .5 + .5 * Math.sin(angle * 2 - time + v * 4);
        particle(u * width, y * waveHeight, .9 + depth + .5 * light, .25 + depth * .45 + .2 * light);
      }
    }
  }

  function animate(now) {
    const dt = Math.min((now - lastTime) / 1000, .05);
    lastTime = now;
    time += dt;
    const ease = 1 - Math.exp(-dt * 18);
    pointer.x += (pointer.targetX - pointer.x) * ease;
    pointer.y += (pointer.targetY - pointer.y) * ease;
    pointer.strength += (Number(pointer.active) - pointer.strength) * (1 - Math.exp(-dt * 9));
    while (ripples.length && time - ripples[0].start >= 1.4) ripples.shift();
    for (const ripple of ripples) {
      const age = time - ripple.start;
      ripple.radius = age * 400;
      ripple.inner2 = Math.max(0, ripple.radius - 54) ** 2;
      ripple.outer2 = (ripple.radius + 54) ** 2;
      ripple.strength = 1 - age / 1.4;
    }
    draw();
    frame = requestAnimationFrame(animate);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    if (!visible || document.hidden || reduced.matches) {
      pointer.active = false;
      pointer.strength = 0;
      ripples.length = 0;
      if (visible && !document.hidden) draw();
      return;
    }
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  }

  function follow(event) {
    if (reduced.matches || !event.isPrimary) return;
    const bounds = canvas.getBoundingClientRect();
    pointer.targetX = event.clientX - bounds.left;
    pointer.targetY = event.clientY - bounds.top;
    if (!pointer.active) {
      pointer.x = pointer.targetX;
      pointer.y = pointer.targetY;
    }
    pointer.active = true;
  }
  footer.addEventListener('pointermove', follow);
  footer.addEventListener('pointerdown', event => {
    if (reduced.matches || !event.isPrimary || event.button !== 0 || event.target.closest('a')) return;
    follow(event);
    if (ripples.length >= 3) ripples.shift();
    ripples.push({ x: pointer.targetX, y: pointer.targetY, start: time });
  });
  const release = () => { pointer.active = false; };
  footer.addEventListener('pointerleave', release);
  footer.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  reduced.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  new MutationObserver(updateColors).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(footer);
})();
