# 🎛️ DETROIT JAPOLICE CHRONO // CRONO ROCK SIN LEY

**Live app:** [mgnumx.github.io/detroit-japolice-chrono](https://mgnumx.github.io/detroit-japolice-chrono/) · **Portfolio lab:** [mgnumx.github.io/lab](https://mgnumx.github.io/lab/)

A high-fidelity, interactive **stopwatch and timer web application** featuring a retro-futuristic cyberpunk theme. It blends the sleek, surveillance-styled controls of a Japanese cyberpunk police force (**Japolice Mode**) with the gritty, high-octane industrial rock aesthetic of Detroit (**Sin Ley Mode**).

This project showcases raw client-side engineering: **high-performance timing engines**, real-time audio synthesis using the **Web Audio API** (creating retro ticks and heavy synth guitar loops on the fly), and interactive animations with a simulated **CRT phosphor screen** shader.

---

## ⚡ Key Features

*   **Dual Mode Chronometer:**
    *   **Stopwatch (Cronómetro):** High-precision millisecond-accurate stopwatch with a lap logging console (referred to as *Patrol Logs* or *Riff Segments*).
    *   **Countdown Timer (Temporizador):** Customizable countdown timer dialed in using console controls, with a cybernetic emergency warning sequence (audio + visual strobe) on completion.
*   **Web Audio API Synthesizer (No External Assets):**
    *   **Japolice Mode:** Schedules rhythmic, clean 135 BPM radar sweep sweeps.
    *   **Sin Ley (Detroit Chaos) Mode:** Sequenced 16-step heavy industrial metal synth guitar riff utilizing stacked square and sawtooth oscillators, custom resonant lowpass envelope filters, and slight pitch detuning for a distorted chorus effect.
    *   Synthesized UI feedback: Physical click sounds for toggle actions, frequency sweep soundscapes for lap milestones.
*   **Real-time Canvas Waveform Visualizer:** 
    *   Wired directly to a Web Audio API `AnalyserNode`. The oscilloscope visualizes the exact output signal from the synth loops in real-time, complete with glow and noise filters.
*   **Immersive Retro CRT Theme Switcher:**
    *   **Japolice Theme:** Clean, cybernetic neon-blue / emerald-green grids, digital readouts, scanning lines.
    *   **Sin Ley Theme:** Industrial warning colors (crimson / hazard yellow), aggressive typography, screen-shaking effects, phosphor flickering, and glitched warning lines.
*   **Pure Frontend Stack:** Made with HTML5, Vanilla CSS, and modern Vanilla JavaScript. Absolutely no frameworks or heavy build-tool dependencies.

---

## 🎨 Visual Design Aesthetics

The interface is built with premium UI principles:
1.  **CRT Screen Filter:** Simulated glass curvature, slow-scrolling refresh scanlines, static phosphor noise overlay, and slight radial darkening vignette.
2.  **Harmonious Neon Palettes:** High-contrast HSL color variables that change dynamically inside the CSS design system when toggled.
3.  **Industrial Hardware Details:** Glassmorphism dashboard panels, physical toggle switches, tactile adjustment buttons with micro-animations, and industrial caution warning lines.

---

## 🛠️ Technical Implementation Highlights

### 1. Audio Synthesis Loop (Web Audio API)
To play the backing riffs programmatically without loading heavy MP3 files, the app schedules notes using the precise clock of the Web Audio API. 
```javascript
// Example of the stacked oscillator synth guitar simulator
const osc1 = audioCtx.createOscillator();
const osc2 = audioCtx.createOscillator();
const filter = audioCtx.createBiquadFilter();

osc1.type = 'sawtooth';
osc2.type = 'square';
osc2.frequency.setValueAtTime(freq * 1.015, time); // detune for chorus distortion

filter.type = 'lowpass';
filter.frequency.setValueAtTime(200, time);
filter.frequency.exponentialRampToValueAtTime(1400, time + 0.04);
```

### 2. High-Performance Timing Loop
The chronometer uses a `requestAnimationFrame` recursion structure instead of `setInterval` to sync time rendering with the browser screen refresh rate (60fps to 120fps+). This maintains absolute accuracy without lagging visual DOM updates.

---

## 🚀 How to Run Locally

Since the application uses standard web technologies, you can run it directly:

1.  Clone this repository or download the project files.
2.  Open `index.html` in your browser.
    *   *Note: Modern browsers block sound generation until you interact with the page. Click the **"ACTIVAR SÍNTESIS DE AUDIO"** button on the splash screen to initialize the Web Audio engine.*
3.  For the best experience, host it using a simple local server:
    ```bash
    # If you have Node installed
    npx http-server .
    
    # Or using Python
    python -m http.server 8000
    ```

---

## 📂 Project Structure

```text
detroit-japolice-chrono/
├── index.html       # Futuristic terminal interface & layout
├── styles.css       # CRT filters, glow animations, & theme color tokens
├── app.js           # Timing engines, Web Audio synth scheduler, & canvas drawing
└── README.md        # Documentation & setup guide
```

Developed as a premium coding showcase. Enjoy the lawless riffs! 🎸🚨
