(() => {
  const form = document.getElementById("login-form");
  const usernameInput = document.getElementById("username");
  const dobInput = document.getElementById("dob");
  const pwInput = document.getElementById("password");
  const togglePwBtn = document.getElementById("toggle-pw");
  const statusBanner = document.getElementById("form-status");
  const tapStream = document.getElementById("tap-stream");

  const roamUsername = document.getElementById("roam-username");
  const roamPassword = document.getElementById("roam-password");
  const boxDob = document.getElementById("box-dob");

  const targetBoxes = {
    username: { box: roamUsername, input: usernameInput, nozzle: roamUsername.querySelector(".tap-nozzle") },
    password: { box: roamPassword, input: pwInput, nozzle: roamPassword.querySelector(".tap-nozzle") },
    dob: { box: boxDob, input: dobInput, nozzle: boxDob.querySelector(".tap-nozzle") }
  };

  let activeTarget = null; // No tap runs until user clicks a box
  let chaosStarted = false;

  // ── 1. PERSISTENT ACTIVE TARGET & TAP SWITCHING ─────────────────────────
  function setActiveTarget(target) {
    if (!targetBoxes[target]) return;
    activeTarget = target;
    for (const [key, entry] of Object.entries(targetBoxes)) {
      const isSelected = key === target;
      entry.box.classList.toggle("is-active", isSelected);
      entry.box.querySelector(".target-pill").textContent = isSelected
        ? "Tap On"
        : "Click to Target";
    }
  }

  // Clicking a box turns on its tap & stops the others;
  // clicking anywhere else preserves the current active box.
  for (const [key, entry] of Object.entries(targetBoxes)) {
    entry.box.addEventListener("pointerdown", () => setActiveTarget(key));
  }

  function formatDobDigits(digits) {
    const clean = digits.replace(/\D/g, "").slice(0, 8);
    if (clean.length <= 4) return clean;
    if (clean.length <= 6) return `${clean.slice(0, 4)}-${clean.slice(4)}`;
    return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6)}`;
  }

  function validateDobValue() {
    const val = dobInput.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      dobInput.setCustomValidity("Catch 8 digits in YYYY-MM-DD format.");
      return;
    }
    const [y, m, d] = val.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const isRealDate =
      dt.getFullYear() === y &&
      dt.getMonth() === m - 1 &&
      dt.getDate() === d &&
      y >= 1900 &&
      dt <= new Date();
    dobInput.setCustomValidity(isRealDate ? "" : "Please enter a valid past date of birth.");
  }

  document.querySelectorAll(".backspace-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const targetId = btn.dataset.clearFor;
      const input = document.getElementById(targetId);
      if (!input || input.value.length === 0) return;

      if (targetId === "dob") {
        const digits = input.value.replace(/\D/g, "").slice(0, -1);
        input.value = formatDobDigits(digits);
        validateDobValue();
      } else {
        input.value = input.value.slice(0, -1);
      }
      markInteracted(input);
    });
  });

  // Accessible Show / Hide Password Toggle
  togglePwBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = pwInput.type === "password";
    pwInput.type = isHidden ? "text" : "password";
    togglePwBtn.setAttribute("aria-pressed", String(isHidden));
    togglePwBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    togglePwBtn.textContent = isHidden ? "Hide" : "Show";
  });

  // ── 2. VALIDATION & ARIA SYNC ───────────────────────────────────────────
  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  };

  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();

  const syncField = (el) => {
    if (!el.matches?.("input")) return;
    if (el === dobInput) validateDobValue();
    const invalid = supportsUserInvalid ? el.matches(":user-invalid") : !el.validity.valid;
    if (!supportsUserInvalid) {
      el.classList.toggle("user-invalid-fallback", invalid);
      el.classList.toggle("user-valid-fallback", !invalid);
    }
    el.setAttribute("aria-invalid", invalid ? "true" : "false");
    linkError(el, invalid);
  };

  const markInteracted = (el) => {
    dirtyState.set(el, { interacted: true, blurred: true });
    if (el === dobInput) validateDobValue();
    const invalid = !el.validity.valid;
    el.classList.toggle("user-invalid-fallback", invalid);
    el.classList.toggle("user-valid-fallback", !invalid);
    el.setAttribute("aria-invalid", invalid ? "true" : "false");
    linkError(el, invalid);
  };

  const allInputs = Array.from(document.querySelectorAll("#login-stage input"));
  allInputs.forEach((el) => el.setAttribute("aria-invalid", "false"));

  document.addEventListener("blur", (e) => {
    const el = e.target;
    if (!el.matches?.("#login-stage input")) return;
    const state = dirtyState.get(el) || { interacted: false, blurred: false };
    state.blurred = true;
    dirtyState.set(el, state);
    if (supportsUserInvalid || state.interacted) syncField(el);
  }, true);

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.matches?.("#login-stage input")) return;
    const state = dirtyState.get(el) || { interacted: false, blurred: false };
    state.interacted = true;
    dirtyState.set(el, state);
    if (supportsUserInvalid || state.blurred) syncField(el);
  });

  form.addEventListener("invalid", (e) => {
    dirtyState.set(e.target, { interacted: true, blurred: true });
    syncField(e.target);
  }, true);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    validateDobValue();
    if (!form.checkValidity()) {
      allInputs.forEach((el) => markInteracted(el));
      const firstInvalid = allInputs.find((el) => !el.validity.valid);
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const user = usernameInput.value.trim();
    const dob = dobInput.value;
    statusBanner.textContent = `ACCESS GRANTED // WELCOME, ${user.toUpperCase()} (${dob})`;
    statusBanner.classList.add("show");
  });

  // ── 3. ROAMING MOTION FOR USERNAME & PASSWORD PODS ──────────────────────
  const roamers = [
    { el: roamUsername, x: 40, y: 50, vx: 1.85, vy: 1.35 },
    { el: roamPassword, x: Math.max(80, window.innerWidth - 360), y: Math.max(80, window.innerHeight - 240), vx: -1.65, vy: -1.5 }
  ];

  function stepRoamers() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (const r of roamers) {
      const rect = r.el.getBoundingClientRect();
      const w = rect.width || 280;
      const h = rect.height || 140;

      if (Math.random() < 0.025) {
        r.vx += (Math.random() - 0.5) * 0.9;
        r.vy += (Math.random() - 0.5) * 0.9;
        const speed = Math.hypot(r.vx, r.vy) || 1;
        const targetSpeed = 2.1;
        r.vx = (r.vx / speed) * targetSpeed;
        r.vy = (r.vy / speed) * targetSpeed;
      }

      r.x += r.vx;
      r.y += r.vy;

      if (r.x <= 12) {
        r.x = 12;
        r.vx = Math.abs(r.vx);
      } else if (r.x + w >= vw - 12) {
        r.x = Math.max(12, vw - w - 12);
        r.vx = -Math.abs(r.vx);
      }

      if (r.y <= 12) {
        r.y = 12;
        r.vy = Math.abs(r.vy);
      } else if (r.y + h >= vh - 12) {
        r.y = Math.max(12, vh - h - 12);
        r.vy = -Math.abs(r.vy);
      }

      r.el.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`;
    }
  }

  // ── 4. TAP SPRAY: THROW RANDOM CHARACTERS FROM ACTIVE BOX'S TAP ─────────
  const CHAR_POOL =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ012345678901234567890123456789_@!#";
  const thrownChars = [];
  let lastSpawn = 0;
  let usernameSpawnCount = 0;

  function spawnFromActiveTap() {
    if (!activeTarget || thrownChars.length >= 26) return;
    const nozzle = targetBoxes[activeTarget].nozzle;
    if (!nozzle) return;

    const rect = nozzle.getBoundingClientRect();
    const startX = rect.right - 6;
    const startY = rect.bottom - 10;

    const char = CHAR_POOL[Math.floor(Math.random() * CHAR_POOL.length)];
    const el = document.createElement("button");
    el.type = "button";
    el.className = "thrown-char";
    el.textContent = char;
    el.setAttribute("aria-label", `Catch character ${char}`);

    // Assign varied speed profiles: some slow/floaty, some medium, some fast/zippy
    const roll = Math.random();
    let vx, vy, gravity;
    if (roll < 0.35) {
      // Slow & floaty
      vx = 0.9 + Math.random() * 1.3;
      vy = -(1.4 + Math.random() * 1.7);
      gravity = 0.045;
    } else if (roll < 0.7) {
      // Medium
      vx = 2.4 + Math.random() * 2.2;
      vy = -(3.0 + Math.random() * 2.3);
      gravity = 0.13;
    } else {
      // Fast & zippy
      vx = 5.4 + Math.random() * 3.6;
      vy = -(5.4 + Math.random() * 3.2);
      gravity = 0.24;
    }

    // Username tap: 4/5 characters are slow (0.5x), every 5th is ultra fast (3x of username speed = 1.5x)
    let speedScale = 1;
    if (activeTarget === "username") {
      usernameSpawnCount++;
      const isUltraFast = usernameSpawnCount % 5 === 0;
      speedScale = isUltraFast ? 1.5 : 0.5;
    }
    vx *= speedScale;
    vy *= speedScale;
    gravity *= speedScale * speedScale;

    const item = {
      el,
      char,
      x: startX,
      y: startY,
      vx,
      vy,
      gravity,
      rot: (Math.random() - 0.5) * 30,
      vrot: (Math.random() - 0.5) * (roll >= 0.7 ? 7 : 3) * speedScale
    };

    el.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!activeTarget) return;
      const targetInput = targetBoxes[activeTarget].input;

      if (activeTarget === "dob") {
        if (!/^\d$/.test(item.char)) return;
        const currentDigits = targetInput.value.replace(/\D/g, "");
        if (currentDigits.length < 8) {
          targetInput.value = formatDobDigits(currentDigits + item.char);
          markInteracted(targetInput);
        }
      } else {
        const maxLen = Number(targetInput.maxLength) > 0 ? Number(targetInput.maxLength) : 32;
        if (targetInput.value.length < maxLen) {
          targetInput.value += item.char;
          markInteracted(targetInput);
        }
      }

      el.remove();
      const idx = thrownChars.indexOf(item);
      if (idx !== -1) thrownChars.splice(idx, 1);
    });

    tapStream.appendChild(el);
    thrownChars.push(item);
  }

  function stepTapStream(now) {
    if (activeTarget && now - lastSpawn > 280) {
      spawnFromActiveTap();
      lastSpawn = now;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (let i = thrownChars.length - 1; i >= 0; i--) {
      const c = thrownChars[i];
      c.x += c.vx;
      c.y += c.vy;
      c.vy += c.gravity;
      c.rot += c.vrot;

      // Bounce off left/right screen edges so thrown characters stay catchable
      if (c.x <= 6) {
        c.x = 6;
        c.vx = Math.abs(c.vx) * 0.8;
      } else if (c.x + 42 >= vw - 6) {
        c.x = vw - 48;
        c.vx = -Math.abs(c.vx) * 0.8;
      }

      if (c.y > vh + 60) {
        c.el.remove();
        thrownChars.splice(i, 1);
        continue;
      }

      c.el.style.transform = `translate3d(${c.x}px, ${c.y}px, 0) rotate(${c.rot}deg)`;
    }
  }

  function loop(now) {
    if (!chaosStarted) return;
    stepRoamers();
    stepTapStream(now);
    requestAnimationFrame(loop);
  }

  window.addEventListener("zip:unlocked", () => {
    if (chaosStarted) return;
    chaosStarted = true;
    requestAnimationFrame(loop);
  });
})();
