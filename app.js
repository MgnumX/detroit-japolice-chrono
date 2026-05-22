/**
 * DETROIT JAPOLICE CHRONO // CRONO ROCK SIN LEY
 * Core Controller & Audio Synthesizer Engine
 */

// State Variables
let isRunning = false;
let currentMode = 'stopwatch'; // 'stopwatch' | 'timer'
let themeMode = 'japolice';    // 'japolice' | 'detroit'
let startTime = 0;
let elapsedTime = 0;           // Cumulative active time in ms
let timerDuration = 300000;    // Default 5 mins in ms (5 * 60 * 1000)
let timerTimeLeft = 300000;
let animationFrameId = null;
let patrolLogs = [];           // Recorded laps
let isMuted = false;

// Audio System Variables
let audioCtx = null;
let masterGain = null;
let analyser = null;
let synthInterval = null;      // Backing loop scheduler
let beatStep = 0;              // Sub-beat sequencer counter
const BPM = 135;
const stepDuration = 60 / BPM / 4; // 16th note duration in seconds

// Timer Input Dial Targets
let minDialVal = 5;
let secDialVal = 0;

// DOM Selectors
const bodyEl = document.body;
const hmsDisplay = document.getElementById('hmsDisplay');
const msDisplay = document.getElementById('msDisplay');
const activeModeLabel = document.getElementById('activeModeLabel');
const statusText = document.getElementById('statusText');
const hudClock = document.getElementById('hudClock');
const modeBanner = document.getElementById('modeBanner');
const systemToggle = document.getElementById('systemToggle');
const btnModeStopwatch = document.getElementById('btnModeStopwatch');
const btnModeTimer = document.getElementById('btnModeTimer');
const timerInputsContainer = document.getElementById('timerInputsContainer');
const minDial = document.getElementById('minDial');
const secDial = document.getElementById('secDial');
const btnStartPause = document.getElementById('btnStartPause');
const startPauseText = document.getElementById('startPauseText');
const startPauseIconWrapper = document.getElementById('startPauseIconWrapper');
const btnLapReset = document.getElementById('btnLapReset');
const lapResetText = document.getElementById('lapResetText');
const lapResetIconWrapper = document.getElementById('lapResetIconWrapper');
const btnMute = document.getElementById('btnMute');
const muteIconWrapper = document.getElementById('muteIconWrapper');
const muteText = document.getElementById('muteText');
const logContainer = document.getElementById('logContainer');
const canvas = document.getElementById('waveformCanvas');
const canvasCtx = canvas?.getContext('2d');
const audioSplash = document.getElementById('audioSplash');
const btnSplashAccept = document.getElementById('btnSplashAccept');

/* ==========================================================================
   INITIALIZATION & SPLASH OVERLAY
   ========================================================================== */

// Event listener for audio splash accept
btnSplashAccept.addEventListener('click', () => {
  initAudio();
  audioSplash.classList.add('fade-out');
  writeLog('COGNITIVE AUDIO SYNTHESIS ACTIVE', 'system');
  writeLog('SYS_MODE: JAPOLICE surveillance matrix online.', 'info');
  // Start the backing sequencer
  startSequencer();
});

// Setup Clock HUD
setInterval(() => {
  const now = new Date();
  const pad = (num) => String(num).padStart(2, '0');
  hudClock.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}, 1000);

/* ==========================================================================
   AUDIO SYNTHESIZER ENGINE (Web Audio API)
   ========================================================================== */

function initAudio() {
  if (audioCtx) return;
  
  // Create browser audio context
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  audioCtx = new AudioContextClass();
  
  // Set up Master Gain and Analyser
  masterGain = audioCtx.createGain();
  masterGain.gain.setValueAtTime(isMuted ? 0.0 : 0.6, audioCtx.currentTime);
  
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  
  // Node routing: Synth -> MasterGain -> Analyser -> Output
  masterGain.connect(analyser);
  analyser.connect(audioCtx.destination);
  
  // Start canvas drawing
  initCanvasVisualizer();
}

/**
 * Play a tactical click (High-pass noise click)
 */
function playClick() {
  if (!audioCtx || isMuted) return;
  
  // Small click synth using brief pitch sweep
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(masterGain);
  
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(800, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.05);
  
  gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
  
  osc.start();
  osc.stop(audioCtx.currentTime + 0.06);
}

/**
 * Play futuristic scanning pitch sweep for lap records
 */
function playSweep() {
  if (!audioCtx || isMuted) return;
  
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(masterGain);
  
  if (themeMode === 'japolice') {
    // Tactical laser sweep
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, audioCtx.currentTime + 0.35);
    
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.38);
  } else {
    // Aggressive synth growl
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(800, audioCtx.currentTime + 0.4);
    
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, audioCtx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2000, audioCtx.currentTime + 0.4);
    
    osc.disconnect(gain);
    osc.connect(filter);
    filter.connect(gain);
    
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.45);
  }
  
  osc.start();
  osc.stop(audioCtx.currentTime + 0.5);
}

/**
 * Rhythmic Sequencer supporting two loops depending on theme mode.
 * Scheduled using a simple loop.
 */
function startSequencer() {
  if (synthInterval) clearInterval(synthInterval);
  
  synthInterval = setInterval(() => {
    if (!audioCtx || audioCtx.state === 'suspended' || isMuted) return;
    
    const time = audioCtx.currentTime;
    
    if (themeMode === 'japolice') {
      // JAPOLICE SEQUENCER: 135 BPM Radar Ticks
      // Ticks on every quarter beat (beatStep % 4 === 0)
      if (beatStep % 4 === 0) {
        playRadarTick(time);
      }
    } else {
      // DETROIT ROCK SEQUENCER: Heavy rock bass synthesizer
      // Play heavy gritty riff steps
      playRockStep(time, beatStep % 16);
    }
    
    beatStep++;
  }, stepDuration * 1000);
}

/**
 * Precise pulse tick for Japolice Mode
 */
function playRadarTick(time) {
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.connect(gain);
  gain.connect(masterGain);
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1000, time);
  
  gain.gain.setValueAtTime(0.08, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
  
  osc.start(time);
  osc.stop(time + 0.08);
}

/**
 * Generates modular synth notes for a heavy metal riff in Detroit mode
 */
function playRockStep(time, step) {
  // Gritty industrial synth rock pattern: E (41.2Hz / 82.4Hz), G, A, B, D notes
  // Riff steps: [Note, Octave, volume, duration_factor]
  const riff = [
    [41.20, 1, 0.4, 1.0],  // E1 (Heavy intro)
    [41.20, 1, 0.2, 0.5],  // E1
    [0,     0, 0.0, 0.0],  // Rest
    [82.41, 1, 0.3, 0.5],  // E2 (Syncopated)
    [49.00, 1, 0.35, 1.0], // G1
    [0,     0, 0.0, 0.0],  // Rest
    [55.00, 1, 0.4, 1.0],  // A1
    [73.42, 1, 0.3, 0.8],  // D2
    
    [82.41, 1, 0.4, 1.0],  // E2
    [82.41, 1, 0.25, 0.5], // E2
    [98.00, 1, 0.35, 0.8], // G2
    [0,     0, 0.0, 0.0],  // Rest
    [110.0, 1, 0.38, 1.0], // A2
    [73.42, 1, 0.3, 0.5],  // D2
    [65.41, 1, 0.4, 0.8],  // C2
    [58.27, 1, 0.45, 1.2], // Bb1 (Growl transition)
  ];
  
  const currentStep = riff[step];
  const freq = currentStep[0];
  const vol = currentStep[2];
  const dur = currentStep[3] * stepDuration;
  
  if (freq === 0 || vol === 0) return; // Rest step
  
  // Double-oscillator synth stack (gritty rock guitar simulator)
  const osc1 = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  
  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  
  // Sawtooth + Square = Raw heavy industrial synth tone
  osc1.type = 'sawtooth';
  osc1.frequency.setValueAtTime(freq, time);
  // Detune second oscillator for heavy chorus-like guitar distortion
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(freq * 1.015, time);
  
  // Lowpass filter envelope to create guitar "plucking" / resonance
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(200, time);
  filter.frequency.exponentialRampToValueAtTime(1400, time + 0.04);
  filter.frequency.exponentialRampToValueAtTime(120, time + dur);
  filter.Q.setValueAtTime(6, time);
  
  // Amplifier Envelope
  gain.gain.setValueAtTime(vol * 0.35, time);
  gain.gain.exponentialRampToValueAtTime(vol * 0.08, time + 0.03);
  gain.gain.linearRampToValueAtTime(0.001, time + dur);
  
  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + dur + 0.05);
  osc2.stop(time + dur + 0.05);
}

/**
 * Cyber Alarm sound loop for Timer finish
 */
let alarmTimer = null;
function playAlarmLoop() {
  if (!audioCtx || isMuted) return;
  
  const triggerSingleAlarm = () => {
    if (isMuted) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    
    osc.connect(gain);
    gain.connect(masterGain);
    
    osc.type = 'sawtooth';
    // Sirens pitch sweeping rapidly
    osc.frequency.setValueAtTime(300, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(900, audioCtx.currentTime + 0.35);
    osc.frequency.linearRampToValueAtTime(300, audioCtx.currentTime + 0.7);
    
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.75);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.8);
  };
  
  triggerSingleAlarm();
  alarmTimer = setInterval(triggerSingleAlarm, 800);
}

function stopAlarmLoop() {
  if (alarmTimer) {
    clearInterval(alarmTimer);
    alarmTimer = null;
  }
}

/* ==========================================================================
   CANVAS EQUALIZER VISUALIZER
   ========================================================================== */

function initCanvasVisualizer() {
  if (!canvasCtx || !analyser) return;
  
  // Set proper canvas sizing
  const resizeCanvas = () => {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  };
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  
  function draw() {
    requestAnimationFrame(draw);
    
    const width = canvas.width;
    const height = canvas.height;
    
    // Smooth trail background clearing
    canvasCtx.fillStyle = 'rgba(6, 8, 14, 0.25)';
    canvasCtx.fillRect(0, 0, width, height);
    
    // Fetch time-domain data (waveforms)
    analyser.getByteTimeDomainData(dataArray);
    
    // Draw background reference grid
    canvasCtx.strokeStyle = themeMode === 'japolice' ? 'rgba(0, 243, 255, 0.04)' : 'rgba(255, 60, 0, 0.05)';
    canvasCtx.lineWidth = 1;
    for (let i = 0; i < width; i += 40) {
      canvasCtx.beginPath();
      canvasCtx.moveTo(i, 0);
      canvasCtx.lineTo(i, height);
      canvasCtx.stroke();
    }
    for (let i = 0; i < height; i += 30) {
      canvasCtx.beginPath();
      canvasCtx.moveTo(0, i);
      canvasCtx.lineTo(width, i);
      canvasCtx.stroke();
    }
    
    // Render the wave visual
    canvasCtx.lineWidth = themeMode === 'japolice' ? 2 : 4;
    canvasCtx.strokeStyle = themeMode === 'japolice' ? '#00f3ff' : '#ff3c00';
    canvasCtx.shadowBlur = themeMode === 'japolice' ? 5 : 12;
    canvasCtx.shadowColor = canvasCtx.strokeStyle;
    
    canvasCtx.beginPath();
    
    const sliceWidth = width / bufferLength;
    let x = 0;
    
    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      let y = (v * height) / 2;
      
      // Amplified glitch scaling for rock mode
      if (themeMode === 'detroit') {
        const offset = (Math.random() - 0.5) * (isRunning ? 6 : 1);
        y += offset;
      }
      
      if (i === 0) {
        canvasCtx.moveTo(x, y);
      } else {
        canvasCtx.lineTo(x, y);
      }
      
      x += sliceWidth;
    }
    
    canvasCtx.lineTo(width, height / 2);
    canvasCtx.stroke();
    
    // Draw extra technical radar scopes for Japolice Mode
    if (themeMode === 'japolice') {
      canvasCtx.shadowBlur = 0;
      canvasCtx.fillStyle = 'rgba(0, 255, 170, 0.15)';
      // Mini indicator box
      canvasCtx.fillRect(10, 10, 80, 4);
      canvasCtx.fillStyle = '#00ffaa';
      canvasCtx.fillRect(10, 10, (isRunning ? Math.abs(Math.sin(Date.now() / 150)) : 0.2) * 80, 4);
    }
  }
  
  draw();
}

/* ==========================================================================
   STOPWATCH & TIMER ENGINE
   ========================================================================== */

function updateTimeDisplay() {
  let displayMs = 0;
  let displaySec = 0;
  let displayMin = 0;
  let displayHr = 0;
  
  if (currentMode === 'stopwatch') {
    displayMs = elapsedTime;
  } else {
    displayMs = timerTimeLeft;
  }
  
  // Calculations
  const ms = Math.floor((displayMs % 1000) / 10);
  const totalSeconds = Math.floor(displayMs / 1000);
  const sec = totalSeconds % 60;
  const min = Math.floor(totalSeconds / 60) % 60;
  const hr = Math.floor(totalSeconds / 3600);
  
  // Format strings
  const pad = (val) => String(val).padStart(2, '0');
  
  hmsDisplay.textContent = `${pad(hr)}:${pad(min)}:${pad(sec)}`;
  msDisplay.textContent = `.${pad(ms)}`;
}

function updateEngine() {
  if (!isRunning) return;
  
  const now = Date.now();
  const delta = now - startTime;
  startTime = now;
  
  if (currentMode === 'stopwatch') {
    elapsedTime += delta;
    updateTimeDisplay();
    animationFrameId = requestAnimationFrame(updateEngine);
  } else {
    // Timer Count Down Mode
    timerTimeLeft -= delta;
    if (timerTimeLeft <= 0) {
      timerTimeLeft = 0;
      updateTimeDisplay();
      triggerTimerAlarm();
    } else {
      updateTimeDisplay();
      animationFrameId = requestAnimationFrame(updateEngine);
    }
  }
}

function startEngine() {
  playClick();
  
  if (isRunning) return;
  isRunning = true;
  startTime = Date.now();
  
  // Change Status HUD
  statusText.textContent = currentMode === 'stopwatch' ? 'LOGGING DETROIT RIFF' : 'CYBER TIMER RUNNING';
  statusText.parentElement.classList.add('active');
  
  // Shift controls to running state
  btnStartPause.classList.add('running');
  btnStartPause.style.background = 'var(--color-secondary)';
  startPauseText.textContent = 'PAUSAR SISTEMA';
  startPauseIconWrapper.innerHTML = '<i data-lucide="pause" class="btn-icon"></i>';
  
  btnLapReset.classList.remove('disabled');
  lapResetText.textContent = currentMode === 'stopwatch' ? 'MARCAR RIFF' : 'REINICIAR';
  lapResetIconWrapper.innerHTML = `<i data-lucide="${currentMode === 'stopwatch' ? 'flag' : 'rotate-ccw'}" class="btn-icon"></i>`;
  lucide.createIcons();
  
  writeLog(`${currentMode.toUpperCase()} RUNNING`, 'status');
  
  // Start the request animation ticking
  animationFrameId = requestAnimationFrame(updateEngine);
}

function pauseEngine() {
  playClick();
  
  if (!isRunning) return;
  isRunning = false;
  
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }
  
  // Change Status HUD
  statusText.textContent = 'SYSTEM PAUSED';
  
  btnStartPause.classList.remove('running');
  btnStartPause.style.background = 'var(--color-primary)';
  startPauseText.textContent = 'REANUDAR SISTEMA';
  startPauseIconWrapper.innerHTML = '<i data-lucide="play" class="btn-icon"></i>';
  lucide.createIcons();
  
  writeLog(`${currentMode.toUpperCase()} PAUSED`, 'status');
}

function resetEngine() {
  playClick();
  pauseEngine();
  stopAlarmLoop();
  
  // Reset container shakings
  bodyEl.classList.remove('chaos-shaking');
  
  if (currentMode === 'stopwatch') {
    elapsedTime = 0;
    patrolLogs = [];
    clearLogs();
    writeLog('STOPWATCH ENGINE RESET', 'system');
  } else {
    // Reset timer to dial values
    timerTimeLeft = (minDialVal * 60 + secDialVal) * 1000;
    writeLog(`TIMER RESET TO ${String(minDialVal).padStart(2, '0')}:${String(secDialVal).padStart(2, '0')}`, 'system');
  }
  
  statusText.textContent = 'SYSTEM STANDBY';
  
  btnStartPause.classList.remove('running');
  startPauseText.textContent = 'INICIAR PATRULLA';
  btnLapReset.classList.add('disabled');
  
  if (currentMode === 'stopwatch') {
    lapResetText.textContent = 'REGISTROS VACÍOS';
    lapResetIconWrapper.innerHTML = '<i data-lucide="flag" class="btn-icon"></i>';
  } else {
    lapResetText.textContent = 'REINICIAR';
    lapResetIconWrapper.innerHTML = '<i data-lucide="rotate-ccw" class="btn-icon"></i>';
  }
  
  lucide.createIcons();
  updateTimeDisplay();
}

/**
 * Capture Lap Time ("Mark Riff")
 */
function recordLap() {
  if (currentMode !== 'stopwatch') {
    // Reset function for timer mode when paused
    resetEngine();
    return;
  }
  
  if (!isRunning && elapsedTime === 0) return;
  
  playSweep();
  
  const lapTime = elapsedTime;
  const lapIndex = patrolLogs.length + 1;
  
  let lapDifference = 0;
  if (patrolLogs.length > 0) {
    lapDifference = lapTime - patrolLogs[patrolLogs.length - 1].time;
  } else {
    lapDifference = lapTime;
  }
  
  patrolLogs.push({ index: lapIndex, time: lapTime, diff: lapDifference });
  
  // Formatter helpers
  const formatTime = (msTotal) => {
    const ms = Math.floor((msTotal % 1000) / 10);
    const sec = Math.floor(msTotal / 1000) % 60;
    const min = Math.floor(msTotal / 60000) % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
  };
  
  // Print lap row to visual logs
  const logRowHtml = `
    <div class="log-lap-row">
      <span><span class="log-lap-num">RIFF_${String(lapIndex).padStart(2, '0')}</span> &gt; ${formatTime(lapTime)}</span>
      <span class="log-lap-diff">+${formatTime(lapDifference)}</span>
    </div>
  `;
  writeLog(logRowHtml, 'lap');
}

/**
 * Triggers Alarm Sequence upon timer completion
 */
function triggerTimerAlarm() {
  isRunning = false;
  if (animationFrameId) cancelAnimationFrame(animationFrameId);
  
  statusText.textContent = 'WARNING: COMPROMISED SYSTEM';
  writeLog('ALARM METRIC COMPLETED: DETROIT CRITICAL STATE!', 'alert');
  
  // Flash warning strobe and shake body container if in rock mode
  if (themeMode === 'detroit') {
    bodyEl.classList.add('chaos-shaking');
  }
  
  // Trigger looping Synth alarm
  playAlarmLoop();
  
  // Transition actions UI to clear state
  startPauseText.textContent = 'APAGAR ALARMA';
  startPauseIconWrapper.innerHTML = '<i data-lucide="alert-triangle" class="btn-icon"></i>';
  lucide.createIcons();
}

/* ==========================================================================
   CONSOLE LOG DISPLAY UTILITIES
   ========================================================================== */

function writeLog(message, type = 'info') {
  const line = document.createElement('div');
  line.classList.add('terminal-line');
  
  if (type === 'system') {
    line.classList.add('system-line');
  } else if (type === 'alert') {
    line.style.color = 'var(--color-primary)';
    line.style.fontWeight = 'bold';
    line.style.textShadow = 'var(--text-glow)';
  } else if (type === 'lap') {
    // Message already formatted as HTML string
    line.innerHTML = message;
    logContainer.appendChild(line);
    logContainer.scrollTop = logContainer.scrollHeight;
    return;
  }
  
  line.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  logContainer.appendChild(line);
  
  // Automatic scrolling to keep latest entries visible
  logContainer.scrollTop = logContainer.scrollHeight;
}

function clearLogs() {
  logContainer.innerHTML = '';
  writeLog('Console log logs flushed.', 'system');
}

/* ==========================================================================
   INTERFACE INTERACTION CONTROLLERS
   ========================================================================== */

// Start / Pause main operation click
btnStartPause.addEventListener('click', () => {
  // If alarm is ringing, stop it and reset
  if (alarmTimer) {
    resetEngine();
    return;
  }
  
  if (isRunning) {
    pauseEngine();
  } else {
    // Audio Context unlock for mobile browsers on first click
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    startEngine();
  }
});

// Lap / Reset button click
btnLapReset.addEventListener('click', () => {
  if (currentMode === 'stopwatch') {
    if (isRunning) {
      recordLap();
    } else {
      resetEngine();
    }
  } else {
    // In Timer mode, lap button resets the counter
    resetEngine();
  }
});

// Stopwatch / Timer Tab Switches
btnModeStopwatch.addEventListener('click', () => {
  if (currentMode === 'stopwatch') return;
  playClick();
  
  btnModeStopwatch.classList.add('active');
  btnModeTimer.classList.remove('active');
  timerInputsContainer.classList.add('hidden');
  
  currentMode = 'stopwatch';
  activeModeLabel.textContent = 'STOPWATCH';
  
  resetEngine();
});

btnModeTimer.addEventListener('click', () => {
  if (currentMode === 'timer') return;
  playClick();
  
  btnModeTimer.classList.add('active');
  btnModeStopwatch.classList.remove('active');
  timerInputsContainer.classList.remove('hidden');
  
  currentMode = 'timer';
  activeModeLabel.textContent = 'COUNTDOWN TIMER';
  
  resetEngine();
});

// Volume Audio Mute Toggle
btnMute.addEventListener('click', () => {
  playClick();
  isMuted = !isMuted;
  
  if (isMuted) {
    if (masterGain) masterGain.gain.setValueAtTime(0.0, audioCtx.currentTime);
    muteText.textContent = 'AUDIO OFF';
    muteIconWrapper.innerHTML = '<i data-lucide="volume-x" class="btn-icon"></i>';
    writeLog('COGNITIVE AUDIO SYNTHESIS MUTED', 'system');
  } else {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (masterGain) masterGain.gain.setValueAtTime(0.6, audioCtx.currentTime);
    }
    muteText.textContent = 'AUDIO ON';
    muteIconWrapper.innerHTML = '<i data-lucide="volume-2" class="btn-icon"></i>';
    writeLog('COGNITIVE AUDIO SYNTHESIS UNMUTED', 'system');
  }
  lucide.createIcons();
});

// Theme Mode Toggle (Japolice vs Detroit Sin Ley)
systemToggle.addEventListener('click', () => {
  // Toggle themes
  if (themeMode === 'japolice') {
    themeMode = 'detroit';
    bodyEl.classList.remove('mode-japolice');
    bodyEl.classList.add('mode-detroit');
    systemToggle.setAttribute('aria-checked', 'true');
    
    modeBanner.querySelector('.banner-text').textContent = 'DETROIT LAWLESS MODE ACTIVE // SYSTEM CHAOS';
    writeLog('SYS_MODE TRIGGER: Detroit Chaos override initialized. Heavy Rock frequency loaded.', 'alert');
    
    // Change start button text
    if (!isRunning) {
      startPauseText.textContent = 'INICIAR CAOS';
    }
    
  } else {
    themeMode = 'japolice';
    bodyEl.classList.remove('mode-detroit', 'chaos-shaking');
    bodyEl.classList.add('mode-japolice');
    systemToggle.setAttribute('aria-checked', 'false');
    
    modeBanner.querySelector('.banner-text').textContent = 'JAPOLICE DETECTED // MONITOR ONLINE';
    writeLog('SYS_MODE TRIGGER: Japolice order restored. Tactical sequence active.', 'system');
    
    if (!isRunning) {
      startPauseText.textContent = 'INICIAR PATRULLA';
    }
  }
  
  // Re-adjust sound settings (BPM / backing track shift)
  if (audioCtx) {
    playSweep();
    // Restart backing loop sequence with the new mode active
    startSequencer();
  }
});

// Timer input adjustments (+ / - dials)
document.querySelectorAll('.dial-adjust-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    playClick();
    const isUp = btn.getAttribute('data-dir') === 'up';
    const target = btn.getAttribute('data-target');
    
    if (target === 'min') {
      if (isUp) {
        minDialVal = Math.min(99, minDialVal + 1);
      } else {
        minDialVal = Math.max(0, minDialVal - 1);
      }
      minDial.textContent = String(minDialVal).padStart(2, '0');
    } else {
      if (isUp) {
        secDialVal = (secDialVal + 5) % 60;
      } else {
        secDialVal = (secDialVal - 5 + 60) % 60;
      }
      secDial.textContent = String(secDialVal).padStart(2, '0');
    }
    
    // Immediately apply configuration if not currently running
    if (!isRunning) {
      timerTimeLeft = (minDialVal * 60 + secDialVal) * 1000;
      updateTimeDisplay();
    }
  });
});

// Initial Page Load Formatting Setup
updateTimeDisplay();
