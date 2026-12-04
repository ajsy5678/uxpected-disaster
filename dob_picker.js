(() => {
  const modal = document.getElementById("dob-modal");
  const canvas = document.getElementById("dob-canvas");
  const ctx = canvas.getContext("2d");
  const stepBadge = document.getElementById("dob-step-badge");
  const modalTitle = document.getElementById("dob-modal-title");
  const instructionEl = document.getElementById("dob-instruction");
  const readoutEl = document.getElementById("dob-readout");
  const prevBtn = document.getElementById("dob-prev-btn");
  const nextBtn = document.getElementById("dob-next-btn");
  const closeBtn = document.getElementById("dob-close-btn");
  const dobInput = document.getElementById("dob");

  const MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const today = new Date();
  const TODAY_YEAR = today.getFullYear();
  const TODAY_MONTH = today.getMonth();
  const TODAY_DAY = today.getDate();

  const W = canvas.width;
  const H = canvas.height;
  const CX = W / 2;
  const CY = H / 2;

  let step = 1; // 1 = Day (Clock), 2 = Month (Earth Spin), 3 = Year (Sun & Earth Orbit)
  let clockAngle = 0;       // 2*PI rad = 1 day
  let earthSpinAngle = 0;   // 2*PI rad = 1 day
  let earthSpinVel = 0;     // flick momentum for Earth spin
  let orbitAngle = 0;       // 2*PI rad = 1 year (negative = back in time)

  let isDragging = false;
  let lastPointerAngle = 0;
  let rafId = null;

  function getSelectedDay() {
    const deltaDays = Math.round(clockAngle / (Math.PI * 2));
    return ((TODAY_DAY - 1 + deltaDays) % 31 + 31) % 31 + 1;
  }

  function getSelectedMonthInfo() {
    const deltaDays = Math.round(earthSpinAngle / (Math.PI * 2));
    const ref = new Date(TODAY_YEAR, TODAY_MONTH, TODAY_DAY + deltaDays);
    return {
      month: ref.getMonth(),
      name: MONTHS[ref.getMonth()],
      deltaDays
    };
  }

  function getSelectedYear() {
    const deltaYears = Math.round(orbitAngle / (Math.PI * 2));
    return Math.max(1900, Math.min(TODAY_YEAR, TODAY_YEAR + deltaYears));
  }

  function updateStepUI() {
    prevBtn.hidden = step === 1;

    if (step === 1) {
      stepBadge.textContent = "Step 1 of 3 · Day";
      modalTitle.textContent = "Revolve the Clock Hand";
      instructionEl.textContent =
        `Drag the hour hand in full circles from today (Day ${TODAY_DAY}). 1 full revolution = 1 day.`;
      nextBtn.textContent = "Confirm Day →";
      const deltaDays = Math.round(clockAngle / (Math.PI * 2));
      const sign = deltaDays >= 0 ? "+" : "";
      readoutEl.textContent = `Ref: Day ${TODAY_DAY} → Selected: Day ${getSelectedDay()} (${sign}${deltaDays}d)`;
    } else if (step === 2) {
      stepBadge.textContent = "Step 2 of 3 · Month";
      modalTitle.textContent = "Spin the Earth";
      instructionEl.textContent =
        `Rotate (or flick) the Earth on its axis from ${MONTHS[TODAY_MONTH]}. 1 full spin = 1 day.`;
      nextBtn.textContent = "Confirm Month →";
      const info = getSelectedMonthInfo();
      const sign = info.deltaDays >= 0 ? "+" : "";
      readoutEl.textContent = `Month: ${info.name} (${sign}${info.deltaDays} spins/days)`;
    } else {
      stepBadge.textContent = "Step 3 of 3 · Year";
      modalTitle.textContent = "Orbit Earth Around Sun";
      instructionEl.textContent =
        `Revolve Earth around the Sun from ${TODAY_YEAR}. 1 full revolution = 1 year (↺ back, ↻ forward).`;
      nextBtn.textContent = "Set Date of Birth ✓";
      const yr = getSelectedYear();
      const diff = yr - TODAY_YEAR;
      readoutEl.textContent = `Ref: ${TODAY_YEAR} → Selected Year: ${yr} (${diff} yrs)`;
    }
  }

  // ── POINTER ANGLE UNWRAPPING ────────────────────────────────────────────
  function pointerAngleFromCenter(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const scaleY = H / rect.height;
    const x = (e.clientX - rect.left) * scaleX - CX;
    const y = (e.clientY - rect.top) * scaleY - CY;
    return Math.atan2(y, x);
  }

  function normalizeDelta(d) {
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  canvas.addEventListener("pointerdown", (e) => {
    isDragging = true;
    earthSpinVel = 0;
    lastPointerAngle = pointerAngleFromCenter(e);
    canvas.classList.add("dragging");
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const angle = pointerAngleFromCenter(e);
    const delta = normalizeDelta(angle - lastPointerAngle);
    lastPointerAngle = angle;

    if (step === 1) {
      clockAngle += delta;
    } else if (step === 2) {
      earthSpinAngle += delta;
      earthSpinVel = delta * 0.85;
    } else {
      const minAngle = (1900 - TODAY_YEAR) * Math.PI * 2;
      orbitAngle = Math.max(minAngle, Math.min(0, orbitAngle + delta));
    }
    updateStepUI();
  });

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    canvas.classList.remove("dragging");
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  };

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  // ── CANVAS RENDERERS ────────────────────────────────────────────────────
  function drawClock() {
    const r = 122;
    // Outer bezel
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(CX, CY, r, 0, Math.PI * 2);
    ctx.stroke();

    // Hour ticks & numbers
    for (let h = 1; h <= 12; h++) {
      const a = (h / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = h % 3 === 0 ? "#00f5d4" : "#64748b";
      ctx.lineWidth = h % 3 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(CX + Math.cos(a) * (r - 14), CY + Math.sin(a) * (r - 14));
      ctx.lineTo(CX + Math.cos(a) * (r - 4), CY + Math.sin(a) * (r - 4));
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(h), CX + Math.cos(a) * (r - 28), CY + Math.sin(a) * (r - 28));
    }

    // Minute hand (spins 12x faster)
    const minAngle = clockAngle * 12 - Math.PI / 2;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(CX + Math.cos(minAngle) * (r - 34), CY + Math.sin(minAngle) * (r - 34));
    ctx.stroke();

    // Hour hand (draggable!)
    const hrAngle = clockAngle - Math.PI / 2;
    const hx = CX + Math.cos(hrAngle) * (r - 48);
    const hy = CY + Math.sin(hrAngle) * (r - 48);

    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Grab knob on hour hand
    ctx.fillStyle = "#ff2a85";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Center pin
    ctx.fillStyle = "#fee440";
    ctx.beginPath();
    ctx.arc(CX, CY, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawEarthGlobe(x, y, radius, spinRad) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();

    // Ocean base
    const ocean = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, radius * 0.1, x, y, radius);
    ocean.addColorStop(0, "#38bdf8");
    ocean.addColorStop(0.65, "#0284c7");
    ocean.addColorStop(1, "#0c4a6e");
    ctx.fillStyle = ocean;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    // Continents shifting horizontally with spinRad (wraps seamlessly)
    const offset = ((spinRad / (Math.PI * 2)) * radius * 2.2) % (radius * 4);
    ctx.fillStyle = "#22c55e";
    for (let rep = -1; rep <= 1; rep++) {
      const ox = x + offset + rep * radius * 4;
      ctx.beginPath();
      ctx.ellipse(ox - radius * 0.3, y - radius * 0.2, radius * 0.42, radius * 0.28, 0.3, 0, Math.PI * 2);
      ctx.ellipse(ox + radius * 0.55, y + radius * 0.25, radius * 0.35, radius * 0.32, -0.4, 0, Math.PI * 2);
      ctx.ellipse(ox - radius * 1.1, y + radius * 0.15, radius * 0.3, radius * 0.4, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle cloud bands
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    for (let rep = -1; rep <= 1; rep++) {
      const cxOff = x + offset * 1.25 + rep * radius * 4;
      ctx.beginPath();
      ctx.ellipse(cxOff, y - radius * 0.52, radius * 0.55, radius * 0.1, 0.1, 0, Math.PI * 2);
      ctx.ellipse(cxOff - radius * 0.8, y + radius * 0.48, radius * 0.45, radius * 0.08, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spherical shading
    const shade = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.2, x, y, radius);
    shade.addColorStop(0, "rgba(255,255,255,0.18)");
    shade.addColorStop(0.7, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = shade;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);

    ctx.restore();

    // Atmosphere rim
    ctx.strokeStyle = "rgba(56, 189, 248, 0.65)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawEarthSpin() {
    // Axis line
    ctx.strokeStyle = "rgba(254, 228, 64, 0.5)";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(CX, CY - 122);
    ctx.lineTo(CX, CY + 122);
    ctx.stroke();
    ctx.setLineDash([]);

    drawEarthGlobe(CX, CY, 92, earthSpinAngle);

    // Rotation indicator arrow
    ctx.strokeStyle = "#00f5d4";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(CX, CY, 110, -0.45, 0.45);
    ctx.stroke();
  }

  function drawSunAndEarthOrbit() {
    const orbitR = 112;

    // Orbit path
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(CX, CY, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Blazing Sun in the center
    const sunGlow = ctx.createRadialGradient(CX, CY, 10, CX, CY, 54);
    sunGlow.addColorStop(0, "#fffbeb");
    sunGlow.addColorStop(0.45, "#facc15");
    sunGlow.addColorStop(0.8, "rgba(249, 115, 22, 0.45)");
    sunGlow.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(CX, CY, 54, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(CX, CY, 28, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting Earth
    const ex = CX + Math.cos(orbitAngle - Math.PI / 2) * orbitR;
    const ey = CY + Math.sin(orbitAngle - Math.PI / 2) * orbitR;
    drawEarthGlobe(ex, ey, 22, orbitAngle * 4);
  }

  function renderLoop() {
    if (!modal.open) {
      rafId = null;
      return;
    }

    // Apply flick momentum during Step 2 (Earth Spin)
    if (step === 2 && !isDragging && Math.abs(earthSpinVel) > 0.002) {
      earthSpinAngle += earthSpinVel;
      earthSpinVel *= 0.965;
      updateStepUI();
    }

    ctx.clearRect(0, 0, W, H);
    if (step === 1) drawClock();
    else if (step === 2) drawEarthSpin();
    else drawSunAndEarthOrbit();

    rafId = requestAnimationFrame(renderLoop);
  }

  function openPicker() {
    step = 1;
    clockAngle = 0;
    earthSpinAngle = 0;
    earthSpinVel = 0;
    orbitAngle = 0;
    updateStepUI();
    if (!modal.open) modal.showModal();
    if (!rafId) rafId = requestAnimationFrame(renderLoop);
  }

  prevBtn.addEventListener("click", () => {
    if (step > 1) {
      step--;
      earthSpinVel = 0;
      updateStepUI();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (step < 3) {
      step++;
      earthSpinVel = 0;
      updateStepUI();
      return;
    }

    // Finalize YYYY-MM-DD
    const year = getSelectedYear();
    const month = getSelectedMonthInfo().month;
    const rawDay = getSelectedDay();
    const maxDaysInMonth = new Date(year, month + 1, 0).getDate();
    const finalDay = Math.min(rawDay, maxDaysInMonth);

    const mm = String(month + 1).padStart(2, "0");
    const dd = String(finalDay).padStart(2, "0");
    dobInput.value = `${year}-${mm}-${dd}`;
    dobInput.dispatchEvent(new Event("input", { bubbles: true }));
    modal.close();
  });

  closeBtn.addEventListener("click", () => modal.close());

  window.addEventListener("dob:open", openPicker);
})();

