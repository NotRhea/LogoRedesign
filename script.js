
const LOGO_PATH = "logo.png"; 
const STITCH_PATHS = [
  "stitch_summer.png",
  "stitch_fall.png",
  "stitch_winter.png",
  "stitch_spring.png"
];


let logoImg, logoPixels, W = 0, H = 0;
let stitchImgs = [null, null, null, null];
let stitches = [];
let built = false;

let seasonSlider, seasonVal, tempSlider, tempVal, warnEl;
let useWeatherBtn, liveStatus;
let breathe = 0;

const STITCH_SIZE = 14;
const ALPHA_THRESHOLD = 10;      
const BRIGHTNESS_THRESHOLD = 200; 
const BREATH_AMT = 0.02;

const MIN_TEMP = -10, MAX_TEMP = 40;
const MIN_SPACING = 10, MAX_SPACING = 28;
let currentSpacing = 15;
let targetSpacing  = 15;


function preload() {
  logoImg = loadImage(LOGO_PATH, () => {}, () => {
    console.warn("Failed to load logo.png");
  });

  STITCH_PATHS.forEach((p, i) => {
    stitchImgs[i] = loadImage(p,
      () => {},
      () => {
        console.warn("Failed to load", p);
        stitchImgs[i] = null; 
      }
    );
  });
}

function setup() {

  let exportBtn = document.getElementById("exportBtn");
exportBtn.addEventListener("click", exportPNG);

  
  seasonSlider = document.getElementById('seasonSlider');
  seasonVal    = document.getElementById('seasonVal');
  tempSlider   = document.getElementById('tempSlider');
  tempVal      = document.getElementById('tempVal');
  warnEl       = document.getElementById('warn');
  useWeatherBtn = document.getElementById('useWeatherBtn');
  liveStatus    = document.getElementById('liveStatus');

 
  targetSpacing  = tempToSpacing(parseFloat(tempSlider.value));
  currentSpacing = targetSpacing;

  
  tempSlider.addEventListener('input', () => {
    const tc = parseFloat(tempSlider.value);
    tempVal.textContent = `${tc} °C`;
    targetSpacing = tempToSpacing(tc);
  });


  if (useWeatherBtn) {
    useWeatherBtn.addEventListener('click', useLiveWeather);
  }


  const check = setInterval(() => {
    if (logoImg && logoImg.width) {
      clearInterval(check);
      initCanvas();
    } else if (logoImg && logoImg.width === 0 && logoImg.height === 0) {
      clearInterval(check);
      warnEl.textContent = "Could not load logo.png — check the path/filename.";
      const canvas = createCanvas(400, 200); // so draw() can run
      document.getElementById("canvas-holder").appendChild(canvas.elt);
    }
  }, 50);
}

function initCanvas() {
  
  W = logoImg.width;
  H = logoImg.height;

  const canvas = createCanvas(W, H);
  pixelDensity(1);
  noSmooth();


  document.getElementById("canvas-holder").appendChild(canvas.elt);


  logoImg.loadPixels();
  logoPixels = logoImg.pixels;

  buildStitches(Math.round(currentSpacing));
  built = true;

 
  const missing = stitchImgs.filter(img => !img).length;
  if (missing > 0) {
    warnEl.textContent = `Some stitch textures failed to load (${missing}). Using placeholders.`;
  }
}

function draw() {
  if (!built) return;


  clear();

  
  const t = parseFloat(seasonSlider.value);
  seasonVal.textContent = t.toFixed(3);
  const base = Math.floor(t);
  const next = (base + 1) % 4;
  const prog = t - base;

  const N   = stitches.length;
  const cut = Math.floor(prog * N);

 
  const prevSpacingInt = Math.round(currentSpacing);
  currentSpacing += (targetSpacing - currentSpacing) * 0.12;
  if (Math.round(currentSpacing) !== prevSpacingInt) {
    buildStitches(Math.round(currentSpacing));
  }

  breathe += 0.02;
  imageMode(CENTER);

  const imgBase = stitchImgs[base];
  const imgNext = stitchImgs[next];

  for (const s of stitches) {
    const img = (s.order < cut) ? imgNext : imgBase;
    const size = STITCH_SIZE * (1 + BREATH_AMT * Math.sin(breathe + s.phase * 0.25));

    if (img && img.width) {
      image(img, s.x, s.y, size, size);
    } else {
    
      push();
      translate(s.x, s.y);
      stroke(0, 90);
      line(-size * 0.4, -size * 0.4, size * 0.4,  size * 0.4);
      line(-size * 0.4,  size * 0.4, size * 0.4, -size * 0.4);
      pop();
    }
  }
}


function tempToSpacing(tempC) {
  const f = (tempC - MIN_TEMP) / (MAX_TEMP - MIN_TEMP);
  return MIN_SPACING + f * (MAX_SPACING - MIN_SPACING);
}

function buildStitches(step) {
  stitches.length = 0;
  const half = step / 2;

  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      const cx = Math.min(Math.floor(x + half), W - 1);
      const cy = Math.min(Math.floor(y + half), H - 1);
      const idx = (cy * W + cx) * 4;

      const r = logoPixels[idx];
      const g = logoPixels[idx + 1];
      const b = logoPixels[idx + 2];
      const a = logoPixels[idx + 3];

      
      if (a > ALPHA_THRESHOLD) {
        const br = (r + g + b) / 3;
        if (br < BRIGHTNESS_THRESHOLD) {
          stitches.push({
            x: cx,
            y: cy,
            order: 0,
            phase: Math.random() * Math.PI * 2
          });
        }
      }
    }
  }

  
  for (let i = stitches.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [stitches[i], stitches[j]] = [stitches[j], stitches[i]];
  }
  stitches.forEach((s, i) => s.order = i);
}


function seasonIndexFromMonth(month, latitude) {
  const isNorth = latitude >= 0;
  if (isNorth) {
    if (month >= 2 && month <= 4) return 3;  
    if (month >= 5 && month <= 7) return 0;  
    if (month >= 8 && month <= 10) return 1; 
    return 2;                                
  } else {
    if (month >= 2 && month <= 4) return 1;  
    if (month >= 5 && month <= 7) return 2;  
    if (month >= 8 && month <= 10) return 3;
    return 0;                                
  }
}


function tweenSlider(slider, target, amt = 0.25) {
  const cur = parseFloat(slider.value);
  const next = cur + (target - cur) * amt;
  slider.value = next;
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

async function useLiveWeather() {
  if (!navigator.geolocation) {
    warnEl.textContent = "Geolocation not supported in this browser.";
    return;
  }
  liveStatus.textContent = "Locating…";
  warnEl.textContent = "";

  navigator.geolocation.getCurrentPosition(async (pos) => {
    const { latitude, longitude } = pos.coords;
    liveStatus.textContent = `Lat ${latitude.toFixed(3)}, Lon ${longitude.toFixed(3)} — fetching weather…`;

    try {
      
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&current=temperature_2m&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      
      const tempC = data?.current?.temperature_2m;
      if (typeof tempC !== "number") throw new Error("No temperature in response");

      
      tempSlider.value = clamp(tempC, MIN_TEMP, MAX_TEMP);
      tempVal.textContent = `${tempSlider.value} °C`;
      targetSpacing = tempToSpacing(parseFloat(tempSlider.value));

     
      const localIso = data?.current?.time;   
      const month = (typeof localIso === "string")
        ? (parseInt(localIso.slice(5, 7), 10) - 1)
        : new Date().getMonth();

     
      const sIdx = seasonIndexFromMonth(month, latitude);

     
      tweenSlider(seasonSlider, sIdx, 1);
      seasonVal.textContent = parseFloat(seasonSlider.value).toFixed(3);

      liveStatus.textContent = `Live: ${tempC.toFixed(1)} °C`;
    } catch (err) {
      console.error(err);
      warnEl.textContent = "Weather fetch failed. You can still use the sliders.";
      liveStatus.textContent = "";
    }
  }, (err) => {
    console.warn(err);
    if (err.code === err.PERMISSION_DENIED) {
      warnEl.textContent = "Location permission denied — sliders remain manual.";
    } else {
      warnEl.textContent = "Could not get your location — try again.";
    }
    liveStatus.textContent = "";
  }, {
    enableHighAccuracy: false,
    timeout: 8000,
    maximumAge: 300000
  });
}

function exportPNG() {
  let cnv = document.querySelector("#canvas-holder canvas");
  cnv.style.transform = "none";

  
  setTimeout(() => {
    saveCanvas("selvedge_logo", "png");
    cnv.style.transform = "scale(0.67)"; 
  }, 50);
}
