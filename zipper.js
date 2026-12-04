(() => {
  const stage = document.getElementById("zipper-stage");
  const canvas = document.getElementById("zipper-canvas");
  const ctx = canvas.getContext("2d");
  const zipHud = document.getElementById("zip-hud");
  const zipPill = document.getElementById("zip-pill");
  const loginStage = document.getElementById("login-stage");

  // Offscreen canvas for the dark metallic outer fabric (allows punch-out reveal)
  const fabricCanvas = document.createElement("canvas");
  const fctx = fabricCanvas.getContext("2d");

  let width = 0;
  let height = 0;
  let dpr = 1;
  let spiralPoints = [];
  let progress = 0;
  let targetIdx = 0;
  let isDragging = false;
  let isOnTrack = false;
  let isUnlocked = false;
  let particles = [];
  let sweatDrops = [];
  let animTime = 0;

  const TOTAL_SAMPLES = 720;
  const TURNS = 2.65;
  const TRACK_TOLERANCE = 68; // px from spiral before considered "off track"

  function buildSpiral() {
    spiralPoints = [];
    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.41;
    const minR = 16;
    const totalAngle = TURNS * Math.PI * 2;
    const startAngle = -Math.PI * 0.5;

    for (let i = 0; i < TOTAL_SAMPLES; i++) {
      const t = i / (TOTAL_SAMPLES - 1);
      const theta = startAngle + t * totalAngle;
      const r = maxR - t * (maxR - minR);
      const x = cx + r * Math.cos(theta);
      const y = cy + r * Math.sin(theta);
      spiralPoints.push({ x, y, r, theta, t });
    }

    for (let i = 0; i < TOTAL_SAMPLES; i++) {
      const prev = spiralPoints[Math.max(0, i - 1)];
      const next = spiralPoints[Math.min(TOTAL_SAMPLES - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      spiralPoints[i].tx = dx / len;
      spiralPoints[i].ty = dy / len;
      spiralPoints[i].nx = -dy / len;
      spiralPoints[i].ny = dx / len;
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    fabricCanvas.width = canvas.width;
    fabricCanvas.height = canvas.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildSpiral();
  }

  function spawnBurst(x, y, count = 18) {
    const colors = ["#ff2a85", "#00f5d4", "#fee440", "#9b5de5", "#00bbf9", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 5.5;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.5 + Math.random() * 4.5,
        life: 1,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  function spawnSweat(x, y) {
    sweatDrops.push({
      x: x + (Math.random() - 0.5) * 10,
      y: y - 14,
      vx: (Math.random() - 0.5) * 2.4,
      vy: -1.8 - Math.random() * 1.6,
      life: 1
    });
  }

  function completeUnlock() {
    if (isUnlocked) return;
    isUnlocked = true;
    isDragging = false;
    isOnTrack = false;
    canvas.classList.remove("dragging");
    progress = 1;
    targetIdx = TOTAL_SAMPLES - 1;
    zipPill.textContent = "UNZIPPED: 100%";
    spawnBurst(width / 2, height / 2, 70);

    setTimeout(() => {
      stage.classList.add("opened");
      zipHud.classList.add("hidden");
      zipPill.classList.add("hidden");
      loginStage.classList.add("visible");
      loginStage.setAttribute("aria-hidden", "false");
      window.dispatchEvent(new CustomEvent("zip:unlocked"));
    }, 280);
  }

  function getPointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  }

  function updateProgressFromPointer(px, py) {
    const backWindow = 40;
    const fwdWindow = 65;
    const start = Math.max(0, targetIdx - backWindow);
    const end = Math.min(TOTAL_SAMPLES - 1, targetIdx + fwdWindow);

    let bestIdx = targetIdx;
    let bestDist = Infinity;
    for (let i = start; i <= end; i++) {
      const pt = spiralPoints[i];
      const d = Math.hypot(px - pt.x, py - pt.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }

    // If cursor drifts off the spiral track, Mario takes over and pushes back!
    if (bestDist > TRACK_TOLERANCE) {
      isOnTrack = false;
      return;
    }

    isOnTrack = true;
    if (bestIdx !== targetIdx) {
      if (bestIdx > targetIdx && Math.random() < 0.45) {
        const pt = spiralPoints[bestIdx];
        spawnBurst(pt.x, pt.y, 2);
      }
      targetIdx = bestIdx;
      progress = targetIdx / (TOTAL_SAMPLES - 1);
      zipPill.textContent = `UNZIPPED: ${Math.round(progress * 100)}%`;

      if (progress >= 0.965) {
        completeUnlock();
      }
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (isUnlocked) return;
    const pos = getPointerPos(e);
    const pullPt = spiralPoints[targetIdx];
    const distToPull = Math.hypot(pos.x - pullPt.x, pos.y - pullPt.y);

    if (distToPull <= 58) {
      isDragging = true;
      isOnTrack = true;
      canvas.classList.add("dragging");
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging || isUnlocked) return;
    const pos = getPointerPos(e);
    updateProgressFromPointer(pos.x, pos.y);
  });

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    isOnTrack = false;
    canvas.classList.remove("dragging");
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  function drawMetallicTooth(x, y, angle, sideSign) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-4, -3, 4, 3);
    grad.addColorStop(0, "#f8fafc");
    grad.addColorStop(0.5, "#94a3b8");
    grad.addColorStop(1, "#334155");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 0.8;

    ctx.beginPath();
    ctx.roundRect(-3.2, sideSign > 0 ? 0 : -6.5, 6.4, 6.5, 1.8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawZipperPull(pt) {
    ctx.save();
    ctx.translate(pt.x, pt.y);
    const angle = Math.atan2(pt.ty, pt.tx);
    ctx.rotate(angle);

    const haloRadius = isDragging && isOnTrack ? 26 : 24 + Math.sin(animTime * 0.08) * 5;
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, haloRadius);
    halo.addColorStop(0, "rgba(255, 42, 133, 0.7)");
    halo.addColorStop(0.6, "rgba(0, 245, 212, 0.25)");
    halo.addColorStop(1, "rgba(0, 245, 212, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createLinearGradient(-14, -10, 14, 10);
    bodyGrad.addColorStop(0, "#f1f5f9");
    bodyGrad.addColorStop(0.45, "#64748b");
    bodyGrad.addColorStop(1, "#1e293b");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#020617";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-13, -10, 26, 20, 6);
    ctx.fill();
    ctx.stroke();

    const tabGrad = ctx.createLinearGradient(-34, -7, -6, 7);
    tabGrad.addColorStop(0, "#e2e8f0");
    tabGrad.addColorStop(0.5, "#94a3b8");
    tabGrad.addColorStop(1, "#334155");
    ctx.fillStyle = tabGrad;
    ctx.beginPath();
    ctx.roundRect(-36, -6.5, 26, 13, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ff2a85";
    ctx.beginPath();
    ctx.roundRect(-31, -2.5, 11, 5, 2.5);
    ctx.fill();

    ctx.restore();
  }

  function drawSmallMario(pt, state) {
    // Position Mario right on the opposite side of the zipper pull (ahead along spiral)
    // Facing backward (-tx, -ty) so he pushes against the user's unzipping direction!
    const aheadOffset = 23;
    const mx = pt.x + pt.tx * aheadOffset;
    const my = pt.y + pt.ty * aheadOffset;

    const isSweating = state === "sweating";
    const isHappyPushing = state === "happy-pushing";

    // Spawn sweat droplets periodically when user is pushing him back
    if (isSweating && animTime % 7 === 0) {
      spawnSweat(mx, my);
    }

    ctx.save();
    ctx.translate(mx, my);

    // Keep Mario upright, flip horizontally depending on which way he's pushing (-pt.tx)
    const pushDirX = -pt.tx;
    const facing = pushDirX >= 0 ? 1 : -1;
    ctx.scale(facing, 1);

    // Subtle effort shake when sweating, bouncy hop when happy
    const jitterX = isSweating ? Math.sin(animTime * 0.9) * 1.4 : 0;
    const bounceY = isHappyPushing
      ? -Math.abs(Math.sin(animTime * 0.25)) * 4.5
      : isSweating
        ? Math.abs(Math.sin(animTime * 0.6)) * 1.2
        : 0;
    const leanAngle = isSweating ? 0.24 : isHappyPushing ? 0.14 : 0;

    ctx.translate(jitterX, bounceY);
    ctx.rotate(leanAngle);

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
    ctx.beginPath();
    ctx.ellipse(0, 17, 11, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated boots
    const stride = (isSweating || isHappyPushing) ? Math.sin(animTime * (isSweating ? 0.7 : 0.35)) * 4 : 0;
    ctx.fillStyle = "#5c2e0e";
    ctx.beginPath();
    ctx.roundRect(-7 + stride, 10, 8, 6, 2.5);
    ctx.roundRect(-1 - stride, 10, 8, 6, 2.5);
    ctx.fill();

    // Blue overalls body
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.roundRect(-7, -1, 14, 12, 3);
    ctx.fill();

    // Red shirt sleeves/chest
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-7, -2, 14, 5);

    // Yellow overall buttons
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(-3.5, 3, 1.4, 0, Math.PI * 2);
    ctx.arc(3.5, 3, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Pushing arms & white gloves braced toward the zipper pull (+x in flipped local space)
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(12, isSweating ? -1 : -3);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(13, isSweating ? -1 : -3, 3.3, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = "#fdba74";
    ctx.beginPath();
    ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Red Cap
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(0, -10.5, 7.8, Math.PI, 0);
    ctx.fill();
    // Cap visor
    ctx.fillRect(0, -11.5, 10, 2.8);
    // White M badge
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(2.5, -13.5, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Mustache
    ctx.fillStyle = "#451a03";
    ctx.fillRect(1, -6.2, 6, 2.2);

    // Expression: strained eyes/grimace vs happy eyes/smile
    if (isSweating) {
      // Strained ">" eye
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(4.5, -8.8);
      ctx.lineTo(2, -7.6);
      ctx.stroke();
    } else {
      // Happy eye
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(3.5, -8.8, 1.3, 0, Math.PI * 2);
      ctx.fill();
      if (isHappyPushing) {
        // Happy rosy cheek / smile cue
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.arc(1.5, -6.8, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Floating status badge above Mario (drawn upright)
    if (isHappyPushing) {
      ctx.save();
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#00f5d4";
      ctx.fillText("♪ WAHOO!", mx, my - 26 - Math.abs(Math.sin(animTime * 0.2)) * 4);
      ctx.restore();
    } else if (isSweating) {
      ctx.save();
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde047";
      ctx.fillText("💦 NOOO!", mx, my - 26);
      ctx.restore();
    }
  }

  function render() {
    animTime++;

    // Mario pushes the zip back toward 0 whenever user isn't actively holding on-track
    const isUserPushing = isDragging && isOnTrack;
    let marioState = "idle";

    if (!isUnlocked) {
      if (isUserPushing) {
        marioState = "sweating";
      } else if (targetIdx > 0) {
        marioState = "happy-pushing";
        targetIdx = Math.max(0, targetIdx - 2);
        progress = targetIdx / (TOTAL_SAMPLES - 1);
        zipPill.textContent = `UNZIPPED: ${Math.round(progress * 100)}%`;
      }
    }

    ctx.clearRect(0, 0, width, height);

    fctx.globalCompositeOperation = "source-over";
    const bgGrad = fctx.createRadialGradient(
      width / 2, height / 2, 20,
      width / 2, height / 2, Math.max(width, height) * 0.72
    );
    bgGrad.addColorStop(0, "#181822");
    bgGrad.addColorStop(0.6, "#0d0d14");
    bgGrad.addColorStop(1, "#050508");
    fctx.fillStyle = bgGrad;
    fctx.fillRect(0, 0, width, height);

    fctx.strokeStyle = "rgba(255, 255, 255, 0.028)";
    fctx.lineWidth = 1;
    fctx.beginPath();
    for (let d = -height; d < width + height; d += 18) {
      fctx.moveTo(d, 0);
      fctx.lineTo(d + height, height);
    }
    fctx.stroke();

    if (targetIdx > 0) {
      fctx.globalCompositeOperation = "destination-out";
      fctx.lineCap = "round";
      fctx.lineJoin = "round";

      for (let i = 1; i <= targetIdx; i += 2) {
        const p0 = spiralPoints[Math.max(0, i - 2)];
        const p1 = spiralPoints[i];
        const distBehind = (targetIdx - i) / TOTAL_SAMPLES;
        const gapWidth = 16 + Math.min(1, distBehind * 2.2) * 34 + progress * 22;

        fctx.strokeStyle = "rgba(0,0,0,1)";
        fctx.lineWidth = gapWidth;
        fctx.beginPath();
        fctx.moveTo(p0.x, p0.y);
        fctx.lineTo(p1.x, p1.y);
        fctx.stroke();
      }

      if (progress > 0.78) {
        const bloomR = ((progress - 0.78) / 0.22) * Math.max(width, height) * 0.75;
        fctx.beginPath();
        fctx.arc(width / 2, height / 2, bloomR, 0, Math.PI * 2);
        fctx.fill();
      }
    }

    ctx.drawImage(fabricCanvas, 0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = "#161922";
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = targetIdx; i < TOTAL_SAMPLES; i++) {
      const pt = spiralPoints[i];
      if (i === targetIdx) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
    ctx.restore();

    const toothStep = 5;
    for (let i = 0; i < TOTAL_SAMPLES; i += toothStep) {
      const pt = spiralPoints[i];
      const angle = Math.atan2(pt.ty, pt.tx);

      if (i <= targetIdx) {
        const distBehind = (targetIdx - i) / TOTAL_SAMPLES;
        const splitOffset = 7 + Math.min(1, distBehind * 2.2) * 16 + progress * 10;
        drawMetallicTooth(pt.x + pt.nx * splitOffset, pt.y + pt.ny * splitOffset, angle, 1);
        drawMetallicTooth(pt.x - pt.nx * splitOffset, pt.y - pt.ny * splitOffset, angle, -1);
      } else {
        const interlock = Math.floor(i / toothStep) % 2 === 0 ? 1 : -1;
        drawMetallicTooth(pt.x + pt.nx * interlock * 1.5, pt.y + pt.ny * interlock * 1.5, angle, interlock);
      }
    }

    if (!isUnlocked && spiralPoints.length > 0) {
      drawZipperPull(spiralPoints[targetIdx]);
      drawSmallMario(spiralPoints[targetIdx], marioState);
    }

    // Update & draw Mario's sweat droplets
    for (let i = sweatDrops.length - 1; i >= 0; i--) {
      const s = sweatDrops[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.16; // gravity
      s.life -= 0.035;
      if (s.life <= 0) {
        sweatDrops.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life;
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Update & draw celebratory burst particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= 0.022;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(render);
  }

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(render);
})();
