// Quick preset buttons (50 KB, 100 KB, 200 KB, Clear)
document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    targetKbInput.value = btn.dataset.kb;
    // Automatically switch off PNG since PNG doesn't support lossy quality compression
    if (btn.dataset.kb && formatSelect.value === 'image/png') {
      formatSelect.value = 'image/jpeg';
    }
  });
});

// Helper: Get accurate file size in KB from a Data URL
function getDataUrlSizeKb(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const padding = (base64.match(/=+$/) || [''])[0].length;
  const byteLength = (base64.length * 3) / 4 - padding;
  return byteLength / 1024;
}

// Helper: Binary search to find the HIGHEST quality that fits under targetKb
function compressToTargetKb(canvas, mimeType, targetKb) {
  let minQ = 0.05;
  let maxQ = 0.95;
  let bestDataUrl = canvas.toDataURL(mimeType, minQ);

  // If even max quality is already under target, return it
  const maxDataUrl = canvas.toDataURL(mimeType, maxQ);
  if (getDataUrlSizeKb(maxDataUrl) <= targetKb) {
    return maxDataUrl;
  }

  // 7 binary search iterations get within ~0.7% precision
  for (let i = 0; i < 7; i++) {
    const midQ = (minQ + maxQ) / 2;
    const testUrl = canvas.toDataURL(mimeType, midQ);
    if (getDataUrlSizeKb(testUrl) <= targetKb) {
      bestDataUrl = testUrl; // Fits! Try a slightly higher quality
      minQ = midQ;
    } else {
      maxQ = midQ; // Too big, lower the quality
    }
  }
  return bestDataUrl;
}

// Resize, compress to target KB (with auto-scale fallback), and download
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
    statusText.textContent = 'Note: PNG ignores max KB targets. Switch to JPEG or WebP for compression.';
    return;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  let dataUrl;
  if (targetKb && targetKb > 0) {
    // Try compressing at the requested size; if still too large, gently scale down up to 5 times
    for (let attempt = 0; attempt < 5; attempt++) {
      canvas.width = newWidth;
      canvas.height = newHeight;
      ctx.drawImage(originalImage, 0, 0, newWidth, newHeight);
      dataUrl = compressToTargetKb(canvas, mimeType, targetKb);

      if (getDataUrlSizeKb(dataUrl) <= targetKb) break;

      // Shrink dimensions by 15% and try again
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