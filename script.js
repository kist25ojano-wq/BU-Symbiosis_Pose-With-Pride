const video = document.getElementById('video');
const canvas = document.getElementById('canvas');

const startBtn = document.getElementById('startButton');
const captureBtn = document.getElementById('captureButton');
const downloadBtn = document.getElementById('downloadButton');

let stream = null;
let photoCaptures = [];
let currentPhotoIndex = 0;
let isPreviewMode = false;
let selectedFrame = 'none';

const stripSlots = document.querySelectorAll('.strip-photo');
const totalPhotos = stripSlots.length;

// ─── STRIP LAYOUT CONSTANTS (single source of truth) ───────────────────────
const STRIP_PHOTO_W = 1800;
const STRIP_PHOTO_H = Math.round(STRIP_PHOTO_W * (3 / 4));
const STRIP_CANVAS_W = 2100;
const PHOTO_SIDE_PAD = (STRIP_CANVAS_W - STRIP_PHOTO_W) / 2;
const STRIP_TOP_PAD = 320;
const STRIP_GAP = 100;
const STRIP_BOTTOM_PAD = 500;
const STRIP_CANVAS_H =
  STRIP_TOP_PAD +
  STRIP_PHOTO_H * 3 +
  STRIP_GAP * 2 +
  STRIP_BOTTOM_PAD;
// ────────────────────────────────────────────────────────────────────────────

// frame chooser
const frameButtons = document.querySelectorAll('.frame-option');
frameButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    frameButtons.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    selectedFrame = btn.getAttribute('data-frame');

    // Update strip preview background
    const stripBg = document.getElementById('stripFrameBg');
    if (selectedFrame && selectedFrame !== 'none') {
      stripBg.style.backgroundImage = `url('${selectedFrame}')`;
    } else {
      stripBg.style.backgroundImage = 'none';
    }
  });
});

// START CAMERA
startBtn.addEventListener('click', async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    video.srcObject = stream;

    captureBtn.disabled = false;
    startBtn.disabled = true;

    const resetBtn = document.getElementById('resetButton');
    if (resetBtn) resetBtn.style.display = '';
  } catch (err) {
    alert('Camera access denied or unavailable.');
    console.error(err);
  }
});

// ─── CAPTURE ────────────────────────────────────────────────────────────────
async function doCapture() {
  if (currentPhotoIndex >= totalPhotos) return;
  if (isPreviewMode) return;

  await countdown(3);

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  const targetAspect = STRIP_PHOTO_W / STRIP_PHOTO_H;
  const videoAspect  = vw / vh;

  let cropW = vw, cropH = vh, cropX = 0, cropY = 0;

  if (videoAspect > targetAspect) {
    cropW = vh * targetAspect;
    cropX = (vw - cropW) / 2;
  } else {
    cropH = vw / targetAspect;
    cropY = (vh - cropH) / 2;
  }

  const capCanvas = document.createElement('canvas');
  capCanvas.width  = STRIP_PHOTO_W;
  capCanvas.height = STRIP_PHOTO_H;
  const capCtx = capCanvas.getContext('2d');

  // Mirror to match what user saw in viewfinder
  capCtx.translate(STRIP_PHOTO_W, 0);
  capCtx.scale(-1, 1);
  capCtx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, STRIP_PHOTO_W, STRIP_PHOTO_H);

  const imageData = capCanvas.toDataURL('image/png');
  enterPreviewMode(imageData);
}

captureBtn.addEventListener('click', doCapture);

// ─── PREVIEW ────────────────────────────────────────────────────────────────
function enterPreviewMode(imageData) {
  isPreviewMode = true;
  document.querySelector('.camera-hint').textContent = 'Happy with this shot?';

  captureBtn.textContent = 'Retake';
  downloadBtn.textContent = 'Confirm Photo';
  downloadBtn.disabled = false;

  video.style.display = 'none';
  canvas.style.display = 'block';

  const img = new Image();
  img.src = imageData;
img.onload = () => {
    canvas.width  = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Mirror the preview to match the live video feed
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
  };

  photoCaptures[currentPhotoIndex] = imageData;

  captureBtn.removeEventListener('click', doCapture);
  captureBtn.addEventListener('click', retakePhoto);
  downloadBtn.addEventListener('click', confirmPhoto);
}

function retakePhoto() {
  isPreviewMode = false;
  video.style.display = 'block';
  canvas.style.display = 'none';

  document.querySelector('.camera-hint').textContent = 'Get ready to strike your best pose!';

  captureBtn.removeEventListener('click', retakePhoto);
  captureBtn.addEventListener('click', doCapture);

  downloadBtn.disabled = true;
  downloadBtn.removeEventListener('click', confirmPhoto);
}

function confirmPhoto() {
  if (!photoCaptures[currentPhotoIndex]) return;
  isPreviewMode = false;

  appendPhotoToSlot(photoCaptures[currentPhotoIndex], currentPhotoIndex);
  currentPhotoIndex++;

  canvas.style.display = 'none';
  video.style.display = 'block';

  downloadBtn.removeEventListener('click', confirmPhoto);

  if (currentPhotoIndex < totalPhotos) {
    document.querySelector('.camera-hint').textContent = `Get ready for photo ${currentPhotoIndex + 1}!`;
    captureBtn.textContent = ` ${currentPhotoIndex + 1}/3`;
    downloadBtn.textContent = 'Confirm Photo';
    downloadBtn.disabled = true;

    captureBtn.removeEventListener('click', retakePhoto);
    captureBtn.addEventListener('click', doCapture);
  } else {
    document.querySelector('.camera-hint').textContent = 'All photos captured! Ready to download?';
    captureBtn.disabled = true;
    captureBtn.textContent = '';
    downloadBtn.textContent = 'Download Strip';
    downloadBtn.disabled = false;

    downloadBtn.removeEventListener('click', confirmPhoto);
    downloadBtn.addEventListener('click', downloadStrip);
  }
}

// ─── SLOT PREVIEW ───────────────────────────────────────────────────────────
function appendPhotoToSlot(photoData, slotIndex) {
  const slot = stripSlots[slotIndex];
  slot.innerHTML = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'photo-with-frame';

  const photo = document.createElement('img');
  photo.className = 'inner-photo';
  photo.src = photoData;
  wrapper.appendChild(photo);

  if (selectedFrame && selectedFrame !== 'none') {
    const frameImg = document.createElement('img');
    frameImg.className = 'frame-overlay';
    frameImg.src = selectedFrame;
    wrapper.appendChild(frameImg);
  }

  slot.appendChild(wrapper);
}

// ─── DRAW HELPER (object-fit: cover in canvas) ──────────────────────────────
function drawCover(ctx, img, x, y, w, h) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;

  let sx, sy, sw, sh;

  if (imgRatio > boxRatio) {
    sh = img.height;
    sw = sh * boxRatio;
    sx = (img.width - sw) / 2;
    sy = 0;
  } else {
    sw = img.width;
    sh = sw / boxRatio;
    sx = 0;
    sy = (img.height - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// ─── DOWNLOAD ───────────────────────────────────────────────────────────────
async function downloadStrip() {
  if (photoCaptures.length === 0) return;

  const FW = 1797;
  const FH = 4672;

  const slots = [
    { top: 0.1139, left: 0.1000, width: 0.8081, height: 0.2153 },
    { top: 0.3577, left: 0.1000, width: 0.8081, height: 0.2151 },
    { top: 0.6010, left: 0.1000, width: 0.8081, height: 0.2151 },
  ];

  const finalCanvas = document.createElement('canvas');
  finalCanvas.width  = FW;
  finalCanvas.height = FH;
  const ctx = finalCanvas.getContext('2d');

  // Step 1: draw photos into their slots first
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, FW, FH);

  for (let i = 0; i < photoCaptures.length; i++) {
    const slot = slots[i];
    const x = Math.round(slot.left   * FW);
    const y = Math.round(slot.top    * FH);
    const w = Math.round(slot.width  * FW);
    const h = Math.round(slot.height * FH);

    const img = new Image();
    img.src = photoCaptures[i];
    await new Promise(resolve => { img.onload = resolve; });

  // Force photo to fill full slot width by cropping height to match slot ratio
  const slotRatio = w / h;
  const imgRatio = img.width / img.height;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (imgRatio > slotRatio) {
    sw = sh * slotRatio;
    sx = (img.width - sw) / 2;
  } else {
  sh = sw / slotRatio;
  sy = (img.height - sh) / 2;
  }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  }

  // Step 2: draw frame on top using 'multiply' blend
  // multiply: white in frame (255,255,255) × photo = photo (unchanged)
  // colored parts of frame darken/tint the photo edges naturally
  if (selectedFrame && selectedFrame !== 'none') {
    const frameImg = new Image();
    frameImg.crossOrigin = 'anonymous';
    frameImg.src = selectedFrame;
    await new Promise(resolve => { frameImg.onload = resolve; });
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(frameImg, 0, 0, FW, FH);
    ctx.globalCompositeOperation = 'source-over';
  }

  const link = document.createElement('a');
  link.download = 'pose-with-pride-strip.png';
  link.href = finalCanvas.toDataURL('image/png');
  link.click();
}

// ─── ROUNDED RECT HELPER ────────────────────────────────────────────────────
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ─── RESET ──────────────────────────────────────────────────────────────────
function resetPhotobooth() {
  photoCaptures = [];
  currentPhotoIndex = 0;
  isPreviewMode = false;

  stripSlots.forEach(slot => slot.innerHTML = '');

  canvas.style.display = 'none';
  video.style.opacity = '1';

  startBtn.disabled = false;
  captureBtn.disabled = true;
  captureBtn.textContent = 'Capture Photo 1/3';
  captureBtn.removeEventListener('click', doCapture);
  captureBtn.addEventListener('click', doCapture);

  downloadBtn.disabled = true;
  downloadBtn.textContent = 'Confirm Photo';

  if (stream) {
    stream.getTracks().forEach(t => t.stop());
    stream = null;
  }
  video.srcObject = null;
}

const resetBtn = document.getElementById('resetButton');
if (resetBtn) resetBtn.addEventListener('click', resetPhotobooth);

// ─── COUNTDOWN ──────────────────────────────────────────────────────────────
function countdown(seconds) {
  return new Promise(resolve => {
    const countdownEl = document.querySelector('.countdown');
    let count = seconds;

    function playBeep() {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.frequency.value = 800;
      oscillator.type = 'sine';

      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.1);
    }

    countdownEl.textContent = count;
    countdownEl.style.display = 'flex';
    playBeep();

    const timer = setInterval(() => {
      count--;
      if (count === 0) {
        clearInterval(timer);
        countdownEl.style.fontSize = '2rem';
        countdownEl.textContent = 'Smile ✨';
        playBeep();
        playBeep();
        setTimeout(() => {
          countdownEl.style.display = 'none';
          countdownEl.style.fontSize = '10rem';
          resolve();
        }, 500);
      } else {
        countdownEl.textContent = count;
        playBeep();
      }
    }, 1000);
  });
}