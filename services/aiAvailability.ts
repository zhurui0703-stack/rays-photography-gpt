import { useEffect, useState } from 'react';
export const AI_DISABLED_MESSAGE = 'DeepSeek 尚未配置服务端密钥，普通摄影功能仍可使用。';
export function useAIStatus() {
  const [message, setMessage] = useState('正在检查 DeepSeek 服务…');
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/ai/status', { signal: controller.signal, credentials: 'same-origin' })
      .then(async response => {
        if (!response.ok) throw new Error();
        const status = await response.json();
        if (typeof status.configured !== 'boolean') throw new Error();
        setMessage(status.configured ? 'DeepSeek 已配置 · 点击才调用' : 'DeepSeek 待配置 · 普通功能可用');
      }).catch(() => { if (!controller.signal.aborted) setMessage('AI 服务未连接 · 普通功能可用'); });
    return () => controller.abort();
  }, []);
  return message;
}
