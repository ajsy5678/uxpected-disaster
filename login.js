(() => {
  const form = document.getElementById("login-form");
  const dobInput = document.getElementById("dob");
  const pwInput = document.getElementById("password");
  const togglePwBtn = document.getElementById("toggle-pw");
  const statusBanner = document.getElementById("form-status");

  // Cap DOB to today's date
  dobInput.max = new Date().toISOString().split("T")[0];

  // Accessible Show / Hide Password Toggle
  togglePwBtn.addEventListener("click", () => {
    const isHidden = pwInput.type === "password";
    pwInput.type = isHidden ? "text" : "password";
    togglePwBtn.setAttribute("aria-pressed", String(isHidden));
    togglePwBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
    togglePwBtn.textContent = isHidden ? "Hide" : "Show";
  });

  // Sync ARIA invalid/describedby states after user interaction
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
    const invalid = supportsUserInvalid ? el.matches(":user-invalid") : !el.validity.valid;
    if (!supportsUserInvalid) {
      el.classList.toggle("user-invalid-fallback", invalid);
      el.classList.toggle("user-valid-fallback", !invalid);
    }
    el.setAttribute("aria-invalid", invalid ? "true" : "false");
    linkError(el, invalid);
  };

  form.querySelectorAll("input").forEach((el) => el.setAttribute("aria-invalid", "false"));

  form.addEventListener("blur", (e) => {
    const el = e.target;
    if (!el.matches?.("input")) return;
    const state = dirtyState.get(el) || { interacted: false, blurred: false };
    state.blurred = true;
    dirtyState.set(el, state);
    if (supportsUserInvalid || state.interacted) syncField(el);
  }, true);

  form.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.matches?.("input")) return;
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
    if (!form.checkValidity()) {
      form.querySelectorAll("input").forEach((el) => {
        dirtyState.set(el, { interacted: true, blurred: true });
        syncField(el);
      });
      const firstInvalid = form.querySelector(":invalid");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const user = document.getElementById("username").value.trim();
    const dob = dobInput.value;
    statusBanner.textContent = `ACCESS GRANTED // WELCOME, ${user.toUpperCase()} (${dob})`;
    statusBanner.classList.add("show");
  });
})();

