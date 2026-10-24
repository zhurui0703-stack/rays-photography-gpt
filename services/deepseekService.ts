import { confirmInPage } from './confirmation';
import type { AIAnalysisResult, ChatMessage } from '../types';
// Only this same-origin server endpoint receives AI requests. Never accept/store a key here.
async function requestAI<T>(body: object): Promise<T> {
  let response: Response;
  try {
    response = await fetch('/api/ai', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(70000) });
  } catch { throw new Error('AI 服务连接失败或超时，请检查网络后重试。'); }
  let data: any;
  try { data = await response.json(); } catch { throw new Error('AI 服务尚未就绪，请稍后重试。'); }
  if (!response.ok) throw new Error(data.error || 'AI 请求失败，请稍后重试。');
  if (!data.result) throw new Error('AI 返回内容为空，请重试。');
  return data.result;
}
export function confirmAITransfer(kind = '照片的压缩副本及相关文字'): Promise<boolean> {
  return confirmInPage(`本次会将${kind}发送给 DeepSeek，产生 API 用量费用。原片仍保存在本机。\n是否继续？`);
}
export async function imagePreview(url: string): Promise<string> {
  const image = new Image();
  await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('无法读取照片')); image.src = url; });
  const scale = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('浏览器无法生成预览图');
  context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL('image/jpeg', 0.78);
  if (data.length > 1500000) throw new Error('照片预览过大，请先缩小图片再分析');
  return data;
}
export async function analyzeImage(url: string, note = ''): Promise<AIAnalysisResult> {
  return requestAI({ action: 'analyze', images: [await imagePreview(url)], note: note.slice(0, 2000) });
}
export async function chatAboutPhoto(url: string, prompt: string, history: ChatMessage[]): Promise<string> {
  const result = await requestAI<{text:string}>({ action: 'chat', images: [await imagePreview(url)], prompt, history: history.slice(-10).map(m=>({...m,text:m.text.slice(0,4000)})) });
  return result.text;
}
export async function generateStory(urls: string[], genre: string, length: string, notes: string[] = []): Promise<{title:string,content:string}> {
  const images = [];
  for (const url of urls) images.push(await imagePreview(url));
  return requestAI({ action: 'story', images, genre, length, notes: notes.map(n=>n.slice(0,1000)) });
}
export async function analyzePortfolioStyle(tags: string[], titles: string[]): Promise<string> {
  const result = await requestAI<{text:string}>({ action: 'portfolio', tags: tags.slice(0,50).map(t=>t.slice(0,80)), titles: titles.slice(0,20).map(t=>t.slice(0,200)) });
  return result.text;
}
