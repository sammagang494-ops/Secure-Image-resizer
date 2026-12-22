const dropZone = document.getElementById('dropZone');
const controlsPanel = document.getElementById('controlsPanel');
const upload = document.getElementById('upload');
const widthInput = document.getElementById('width');
const heightInput = document.getElementById('height');
const keepRatio = document.getElementById('keepRatio');
const formatSelect = document.getElementById('format');
const targetKbInput = document.getElementById('targetKb');
const downloadBtn = document.getElementById('downloadBtn');
const resetBtn = document.getElementById('resetBtn');
const preview = document.getElementById('preview');
const statusText = document.getElementById('status');

let originalImage = new Image();
let aspectRatio = 1;
let originalSizeKb = 0;

function loadImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  originalSizeKb = file.size / 1024;

  const reader = new FileReader();
  reader.onload = (event) => {
    originalImage = new Image();
    originalImage.onload = () => {
      aspectRatio = originalImage.width / originalImage.height;
      widthInput.value = originalImage.width;
      heightInput.value = originalImage.height;
      preview.src = event.target.result;
      statusText.textContent = `Original: ${originalImage.width} × ${originalImage.height} px (${originalSizeKb.toFixed(1)} KB)`;

      dropZone.classList.add('hidden');
      controlsPanel.classList.remove('hidden');
    };
    originalImage.src = event.target.result;
  };
  reader.readAsDataURL(file);
}

// File picker selection
upload.addEventListener('change', (e) => loadImageFile(e.target.files[0]));

// Drag and drop events
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  loadImageFile(e.dataTransfer.files[0]);
});

// Reset to upload another image
resetBtn.addEventListener('click', () => {
  upload.value = '';
  controlsPanel.classList.add('hidden');
  dropZone.classList.remove('hidden');
});

// Keep aspect ratio synced
widthInput.addEventListener('input', () => {
  if (keepRatio.checked && widthInput.value) {
    heightInput.value = Math.round(widthInput.value / aspectRatio);
  }
});
heightInput.addEventListener('input', () => {
  if (keepRatio.checked && heightInput.value) {
    widthInput.value = Math.round(heightInput.value * aspectRatio);
  }
});

// Quick target KB preset buttons
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    targetKbInput.value = btn.dataset.kb;
    if (btn.dataset.kb && formatSelect.value === 'image/png') {
      formatSelect.value = 'image/jpeg';
    }
  });
});

function getDataUrlSizeKb(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const padding = (base64.match(/=+$/) || [''])[0].length;
  return ((base64.length * 3) / 4 - padding) / 1024;
}

function compressToTargetKb(canvas, mimeType, targetKb) {
  let minQ = 0.05;
  let maxQ = 0.95;
  let bestDataUrl = canvas.toDataURL(mimeType, minQ);

  const maxDataUrl = canvas.toDataURL(mimeType, maxQ);
  if (getDataUrlSizeKb(maxDataUrl) <= targetKb) return maxDataUrl;

  for (let i = 0; i < 7; i++) {
    const midQ = (minQ + maxQ) / 2;
    const testUrl = canvas.toDataURL(mimeType, midQ);
    if (getDataUrlSizeKb(testUrl) <= targetKb) {
      bestDataUrl = testUrl;
      minQ = midQ;
    } else {
      maxQ = midQ;
    }
  }
  return bestDataUrl;
}

downloadBtn.addEventListener('click', () => {
  let newWidth = parseInt(widthInput.value, 10);
  let newHeight = parseInt(heightInput.value, 10);
  if (!newWidth || !newHeight || newWidth < 1 || newHeight < 1) {
    statusText.textContent = 'Please enter valid width and height values.';
    return;
  }

  const mimeType = formatSelect.value;
  const targetKb = parseFloat(targetKbInput.value);

  if (targetKb && mimeType === 'image/png') {
    statusText.textContent = 'Note: PNG ignores max KB targets. Switch to JPEG or WebP.';
    return;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let dataUrl;

  if (targetKb && targetKb > 0) {
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = newWidth;
      canvas.height = newHeight;
      ctx.drawImage(originalImage, 0, 0, newWidth, newHeight);
      dataUrl = compressToTargetKb(canvas, mimeType, targetKb);
      if (getDataUrlSizeKb(dataUrl) <= targetKb) break;
      newWidth = Math.max(50, Math.round(newWidth * 0.85));
      newHeight = Math.max(50, Math.round(newHeight * 0.85));
    }
  } else {
    canvas.width = newWidth;
    canvas.height = newHeight;
    ctx.drawImage(originalImage, 0, 0, newWidth, newHeight);
    dataUrl = canvas.toDataURL(mimeType, 0.92);
  }

  const finalKb = getDataUrlSizeKb(dataUrl);
  const savedPercent = originalSizeKb
    ? Math.max(0, Math.round((1 - finalKb / originalSizeKb) * 100))
    : 0;
  const ext = mimeType.split('/')[1].replace('jpeg', 'jpg');

  const link = document.createElement('a');
  link.download = `resized-${newWidth}x${newHeight}-${Math.round(finalKb)}kb.${ext}`;
  link.href = dataUrl;
  link.click();

  statusText.textContent = `Downloaded: ${newWidth} × ${newHeight} px • ${finalKb.toFixed(1)} KB (saved ${savedPercent}%)`;
});
