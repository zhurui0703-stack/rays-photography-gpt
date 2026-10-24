import React, { useState, useRef, useEffect } from 'react';
import { Photo, ChatMessage } from '../types';
import { chatAboutPhoto, confirmAITransfer } from '../services/deepseekService';
import { Send, Sparkles, MessageSquare } from 'lucide-react';

interface AILabProps {
  photos: Photo[];
}

export const AILab: React.FC<AILabProps> = ({ photos }) => {
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(photos.length > 0 ? photos[0] : null);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const busy = useRef(false);
  const [chatError, setChatError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    requestId.current++; busy.current = false; setLoading(false); setChatError('');
    if (selectedPhoto) {
      setMessages([
        { role: 'ai', text: '选择问题后发送，即可向 DeepSeek 咨询构图、光影与后期思路。发送时会上传这张照片的压缩副本。' }
      ]);
    }
  }, [selectedPhoto]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => () => { requestId.current++; }, []);
  const handleSend = async () => {
    if (busy.current || !input.trim() || !selectedPhoto || !(await confirmAITransfer())) return;
    const userMsg: ChatMessage = { role: 'user', text: input.trim() };
    const history = messages.slice(1);
    const id = ++requestId.current;
    busy.current = true; setLoading(true); setChatError('');
    setMessages(prev => [...prev, userMsg]); setInput('');
    try {
      const reply = await chatAboutPhoto(selectedPhoto.url, userMsg.text, history);
      if (id === requestId.current) setMessages(prev => [...prev, { role: 'ai', text: reply }]);
    } catch (error) {
      if (id === requestId.current) {
        setChatError(error instanceof Error ? error.message : 'AI 请求失败');
        setMessages(prev => prev.slice(0, -1)); setInput(userMsg.text);
      }
    } finally { if (id === requestId.current) { busy.current = false; setLoading(false); } }
  };

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
        <Sparkles size={48} className="text-skin-muted mb-4" />
        <h2 className="text-2xl font-bold text-skin-text mb-2">AI 实验室为空</h2>
        <p className="text-skin-muted">请先在作品集页面上传照片，然后在这里与 AI 互动。</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-140px)] animate-fade-in">
      {/* Sidebar - Photo List */}
      <div className="w-full lg:w-64 flex-shrink-0 bg-skin-card rounded-xl border border-skin-border overflow-hidden flex flex-col">
        <div className="p-4 border-b border-skin-border bg-skin-card">
           <h3 className="font-semibold text-skin-text flex items-center gap-2">
             <ImageIcon size={16} /> 选择照片
           </h3>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
          {photos.map(p => (
            <button
              key={p.id}
              disabled={loading}
              onClick={() => setSelectedPhoto(p)}
              className={`w-full flex items-center gap-3 p-2 rounded-lg transition-colors text-left ${selectedPhoto?.id === p.id ? 'bg-orange-500/20 ring-1 ring-orange-500/50' : 'hover:bg-skin-element'}`}
            >
              <img src={p.url} className="w-12 h-12 rounded object-cover bg-skin-element" alt="" />
              <div className="overflow-hidden">
                <p className={`text-sm font-medium truncate ${selectedPhoto?.id === p.id ? 'text-orange-500' : 'text-skin-text'}`}>{p.title}</p>
                <p className="text-xs text-skin-muted truncate">{p.tags[0]}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Area */}
      <div className="flex-1 bg-skin-card rounded-xl border border-skin-border overflow-hidden flex flex-col lg:flex-row">
        {/* Selected Image View */}
        <div className="w-full lg:w-1/2 bg-black flex items-center justify-center border-b lg:border-b-0 lg:border-r border-skin-border relative p-4">
          {selectedPhoto && (
             <img src={selectedPhoto.url} className="max-w-full max-h-full object-contain shadow-2xl" alt={selectedPhoto.title} />
          )}
        </div>

        {/* Chat Interface */}
        <div className="w-full lg:w-1/2 flex flex-col h-full bg-skin-card">
           <div className="p-4 border-b border-skin-border flex justify-between items-center">
              <h3 className="font-semibold text-skin-text flex items-center gap-2">
                <Sparkles size={16} className="text-orange-500" /> AI 分析助手
              </h3>
              {selectedPhoto && <span className="text-xs text-skin-muted px-2 py-1 bg-skin-element rounded">{selectedPhoto.title}</span>}
           </div>
           
           <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
             {messages.map((msg, idx) => (
               <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                 <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                   msg.role === 'user' 
                   ? 'bg-orange-600 text-white rounded-tr-none' 
                   : 'bg-skin-element text-skin-text rounded-tl-none border border-skin-border'
                 }`}>
                   {msg.text}
                 </div>
               </div>
             ))}
             {loading && (
               <div className="flex justify-start">
                  <div className="bg-skin-element rounded-2xl rounded-tl-none px-4 py-3 border border-skin-border flex gap-2 items-center">
                    <span className="w-2 h-2 bg-skin-muted rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-skin-muted rounded-full animate-bounce delay-100"></span>
                    <span className="w-2 h-2 bg-skin-muted rounded-full animate-bounce delay-200"></span>
                  </div>
               </div>
             )}
             <div ref={messagesEndRef} />
           </div>

           <div className="p-4 border-t border-skin-border bg-skin-card">
             <p className="text-xs text-skin-muted mb-2">DeepSeek · 点击发送才调用 · 当前对话切换照片后清空</p>
             {chatError && <p role="alert" className="text-sm text-red-500 mb-2">{chatError} 可重新发送。</p>}
             <div className="flex gap-2">
               <input 
                  type="text"
                  maxLength={2000}
                  disabled={loading}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="询问关于这张照片的建议..."
                  className="flex-1 bg-skin-base border border-skin-border rounded-full px-4 py-2 text-sm text-skin-text focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 placeholder-skin-muted"
               />
               <button 
                onClick={handleSend}
                aria-label="发送给 DeepSeek"
                disabled={loading || !input.trim()}
                className="p-2 bg-orange-600 hover:bg-orange-500 disabled:opacity-50 disabled:hover:bg-orange-600 rounded-full text-white transition-colors"
               >
                 <Send size={18} />
               </button>
             </div>
           </div>
        </div>
      </div>
    </div>
  );
};

// Simple import helper for icon inside component
import { Image as ImageIcon } from 'lucide-react';