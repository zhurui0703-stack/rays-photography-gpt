import { AI_DISABLED_MESSAGE } from '../services/aiAvailability';
import React, { useState, useRef, useEffect } from 'react';
import { Photo, ChatMessage } from '../types';
import { chatAboutPhoto } from '../services/geminiService';
import { Send, Sparkles, MessageSquare } from 'lucide-react';

interface AILabProps {
  photos: Photo[];
}

export const AILab: React.FC<AILabProps> = ({ photos }) => {
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(photos.length > 0 ? photos[0] : null);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedPhoto) {
      setMessages([
        { role: 'ai', text: AI_DISABLED_MESSAGE }
      ]);
    }
  }, [selectedPhoto]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || !selectedPhoto) return;
    
    const userMsg: ChatMessage = { role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    // Get Base64 from URL (in a real app, you might store the base64 or have a better way to retrieve it)
    // Here we re-fetch the blob to get base64 since we are using objectURLs
    try {
      const response = await fetch(selectedPhoto.url);
      const blob = await response.blob();
      const reader = new FileReader();
      
      reader.onloadend = async () => {
        const base64data = (reader.result as string).split(',')[1];
        const aiResponseText = await chatAboutPhoto(base64data, userMsg.text);
        
        setMessages(prev => [...prev, { role: 'ai', text: aiResponseText }]);
        setLoading(false);
      };
      
      reader.readAsDataURL(blob);
    } catch (e) {
        console.error("Error fetching image for chat", e);
        setMessages(prev => [...prev, { role: 'ai', text: "抱歉，处理图片时出现错误。" }]);
        setLoading(false);
    }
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
             <div className="flex gap-2">
               <input 
                  type="text" 
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="询问关于这张照片的建议..."
                  className="flex-1 bg-skin-base border border-skin-border rounded-full px-4 py-2 text-sm text-skin-text focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 placeholder-skin-muted"
               />
               <button 
                onClick={handleSend}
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