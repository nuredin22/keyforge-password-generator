(() => {
  'use strict';

  /* ============================================
     Character sets
     ============================================ */
  const CHAR_SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    numbers: '0123456789',
    symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?/~'
  };

  /* ============================================
     DOM references
     ============================================ */
  const lengthSlider = document.getElementById('lengthSlider');
  const lengthValue = document.getElementById('lengthValue');

  const optUpper = document.getElementById('optUpper');
  const optLower = document.getElementById('optLower');
  const optNumbers = document.getElementById('optNumbers');
  const optSymbols = document.getElementById('optSymbols');
  const allToggles = [optUpper, optLower, optNumbers, optSymbols];

  const generateBtn = document.getElementById('generateBtn');
  const regenerateBtn = document.getElementById('regenerateBtn');
  const copyBtn = document.getElementById('copyBtn');
  const copyIcon = document.getElementById('copyIcon');
  const checkIcon = document.getElementById('checkIcon');
  const copyFeedback = document.getElementById('copyFeedback');

  const readout = document.querySelector('.readout');
  const passwordOutput = document.getElementById('passwordOutput');
  const errorMsg = document.getElementById('errorMsg');

  const strengthLabel = document.getElementById('strengthLabel');
  const bars = Array.from(document.querySelectorAll('.bar'));

  let currentPassword = '';

  /* ============================================
     Secure randomness helpers
     ============================================ */

  // Returns a cryptographically secure random integer in [0, max)
  // using rejection sampling to avoid modulo bias.
  function secureRandomInt(max) {
    if (max <= 0) return 0;
    const array = new Uint32Array(1);
    const limit = Math.floor(0xFFFFFFFF / max) * max;
    let value;
    do {
      crypto.getRandomValues(array);
      value = array[0];
    } while (value >= limit);
    return value % max;
  }

  function secureRandomChar(str) {
    return str[secureRandomInt(str.length)];
  }

  // Fisher-Yates shuffle using secure randomness
  function secureShuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = secureRandomInt(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ============================================
     UI helpers
     ============================================ */
  function getSelectedSets() {
    const sets = [];
    if (optUpper.checked) sets.push(CHAR_SETS.upper);
    if (optLower.checked) sets.push(CHAR_SETS.lower);
    if (optNumbers.checked) sets.push(CHAR_SETS.numbers);
    if (optSymbols.checked) sets.push(CHAR_SETS.symbols);
    return sets;
  }

  function updateLengthDisplay() {
    lengthValue.textContent = lengthSlider.value;
    lengthSlider.setAttribute('aria-valuenow', lengthSlider.value);
  }

  function setError(message) {
    errorMsg.textContent = message;
    if (message) {
      readout.classList.remove('shake');
      // force reflow to restart animation
      void readout.offsetWidth;
      readout.classList.add('shake');
    }
  }

  function updateGenerateAvailability() {
    const hasSelection = getSelectedSets().length > 0;
    generateBtn.disabled = !hasSelection;
    regenerateBtn.disabled = !hasSelection;
    generateBtn.style.opacity = hasSelection ? '1' : '0.5';
    generateBtn.style.cursor = hasSelection ? 'pointer' : 'not-allowed';
    regenerateBtn.style.opacity = hasSelection ? '1' : '0.5';
    regenerateBtn.style.cursor = hasSelection ? 'pointer' : 'not-allowed';
    if (hasSelection) setError('');
    return hasSelection;
  }

  /* ============================================
     Password generation
     ============================================ */
  function generatePassword() {
    const selectedSets = getSelectedSets();
    const length = parseInt(lengthSlider.value, 10);

    if (selectedSets.length === 0) {
      setError('Select at least one character type.');
      return null;
    }

    if (length < selectedSets.length) {
      setError(`Length must be at least ${selectedSets.length} to include every selected type.`);
      return null;
    }

    setError('');

    const passwordChars = [];

    // Guarantee at least one character from each selected category.
    selectedSets.forEach(set => {
      passwordChars.push(secureRandomChar(set));
    });

    // Fill the remainder from the combined pool of all selected sets.
    const combinedPool = selectedSets.join('');
    while (passwordChars.length < length) {
      passwordChars.push(secureRandomChar(combinedPool));
    }

    secureShuffle(passwordChars);

    return passwordChars.join('');
  }

  function renderPassword(password) {
    currentPassword = password;
    passwordOutput.textContent = password;
    passwordOutput.classList.remove('is-placeholder');
    readout.classList.add('has-value');
    updateStrength(password);
  }

  function handleGenerate() {
    const password = generatePassword();
    if (password === null) return;
    renderPassword(password);
    resetCopyState();
  }

  /* ============================================
     Strength meter
     ============================================ */
  function calculateStrength(password) {
    if (!password) return { level: 0, label: '—' };

    const length = password.length;
    let varietyCount = 0;
    if (/[A-Z]/.test(password)) varietyCount++;
    if (/[a-z]/.test(password)) varietyCount++;
    if (/[0-9]/.test(password)) varietyCount++;
    if (/[^A-Za-z0-9]/.test(password)) varietyCount++;

    // Rough entropy estimate: log2(poolSize^length)
    let poolSize = 0;
    if (/[A-Z]/.test(password)) poolSize += 26;
    if (/[a-z]/.test(password)) poolSize += 26;
    if (/[0-9]/.test(password)) poolSize += 10;
    if (/[^A-Za-z0-9]/.test(password)) poolSize += 28;
    const entropy = length * Math.log2(poolSize || 1);

    let level;
    if (entropy < 40 || (length < 8)) {
      level = 1; // Weak
    } else if (entropy < 70 || varietyCount < 3) {
      level = 2; // Medium
    } else if (entropy < 100) {
      level = 3; // Strong
    } else {
      level = 4; // Very Strong
    }

    const labels = { 1: 'Weak', 2: 'Medium', 3: 'Strong', 4: 'Very Strong' };
    const dataLevels = { 1: 'weak', 2: 'medium', 3: 'strong', 4: 'very-strong' };

    return { level, label: labels[level], dataLevel: dataLevels[level] };
  }

  function updateStrength(password) {
    const { level, label, dataLevel } = calculateStrength(password);
    strengthLabel.textContent = label;

    bars.forEach((bar, index) => {
      if (index < level) {
        bar.classList.add('active');
        bar.setAttribute('data-level', dataLevel);
      } else {
        bar.classList.remove('active');
        bar.removeAttribute('data-level');
      }
    });
  }

  /* ============================================
     Copy to clipboard
     ============================================ */
  function resetCopyState() {
    copyIcon.hidden = false;
    checkIcon.hidden = true;
    copyFeedback.classList.remove('show');
    copyFeedback.textContent = '';
  }

  async function handleCopy() {
    if (!currentPassword) return;

    try {
      await navigator.clipboard.writeText(currentPassword);
      showCopyFeedback('Copied!');
    } catch (err) {
      // Fallback for environments without Clipboard API access
      const textarea = document.createElement('textarea');
      textarea.value = currentPassword;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        showCopyFeedback('Copied!');
      } catch (fallbackErr) {
        showCopyFeedback('Copy failed');
      }
      document.body.removeChild(textarea);
    }
  }

  function showCopyFeedback(message) {
    copyFeedback.textContent = message;
    copyFeedback.classList.add('show');
    copyIcon.hidden = true;
    checkIcon.hidden = false;

    clearTimeout(showCopyFeedback._timer);
    showCopyFeedback._timer = setTimeout(() => {
      copyFeedback.classList.remove('show');
      copyIcon.hidden = false;
      checkIcon.hidden = true;
    }, 1800);
  }

  /* ============================================
     Event listeners
     ============================================ */
  lengthSlider.addEventListener('input', () => {
    updateLengthDisplay();
  });

  lengthSlider.addEventListener('change', () => {
    if (updateGenerateAvailability()) handleGenerate();
  });

  allToggles.forEach(toggle => {
    toggle.addEventListener('change', () => {
      if (updateGenerateAvailability()) handleGenerate();
    });
  });

  generateBtn.addEventListener('click', () => {
    if (updateGenerateAvailability()) handleGenerate();
  });

  regenerateBtn.addEventListener('click', () => {
    if (updateGenerateAvailability()) handleGenerate();
  });

  copyBtn.addEventListener('click', handleCopy);

  /* ============================================
     Init
     ============================================ */
  function init() {
    updateLengthDisplay();
    passwordOutput.classList.add('is-placeholder');
    if (updateGenerateAvailability()) {
      handleGenerate();
    }
  }

  init();
})();
