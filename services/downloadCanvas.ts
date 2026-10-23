export async function downloadCanvas(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  // Blob downloads avoid very large data: URLs and preserve full PNG resolution.
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => {
    if (value) resolve(value); else reject(new Error('图片导出失败'));
  }, 'image/png'));
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
