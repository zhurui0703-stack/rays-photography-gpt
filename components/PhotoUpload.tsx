import React, { useCallback, useState } from 'react';
import { UploadCloud, Image as ImageIcon, PenLine } from 'lucide-react';

interface PhotoUploadProps {
  onFileSelect: (file: File, description: string) => void;
}

export const PhotoUpload: React.FC<PhotoUploadProps> = ({ onFileSelect }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [userDesc, setUserDesc] = useState('');

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('image/')) {
        onFileSelect(file, userDesc);
      }
    }
  }, [onFileSelect, userDesc]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect(e.target.files[0], userDesc);
    }
  }, [onFileSelect, userDesc]);

  return (
    <div className="space-y-4">
      {/* User Description Input */}
      <div className="bg-skin-element/50 rounded-xl p-4 border border-skin-border focus-within:ring-1 focus-within:ring-orange-500 transition-all">
          <label className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-2 flex items-center gap-2">
              <PenLine size={14} /> 摄影师手记 (可选)
          </label>
          <textarea
              value={userDesc}
              onChange={(e) => setUserDesc(e.target.value)}
              placeholder="写下这张照片背后的故事、拍摄参数或你的创作想法..."
              className="w-full bg-transparent border-none text-skin-text text-sm focus:outline-none resize-none h-20 placeholder-skin-muted/70"
          />
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          relative border-2 border-dashed rounded-xl p-10 text-center transition-all duration-200 group cursor-pointer
          ${isDragging 
            ? 'border-orange-500 bg-orange-500/10 scale-[1.02]' 
            : 'border-skin-border hover:border-skin-muted hover:bg-skin-element/50'
          }
        `}
      >
        <input
          type="file"
          accept="image/*"
          onChange={handleFileInput}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        
        <div className="flex flex-col items-center gap-4 pointer-events-none">
          <div className={`
            w-16 h-16 rounded-full flex items-center justify-center transition-colors
            ${isDragging ? 'bg-orange-500 text-white' : 'bg-skin-element text-skin-muted group-hover:bg-skin-border group-hover:text-skin-text'}
          `}>
            {isDragging ? <UploadCloud size={32} /> : <ImageIcon size={32} />}
          </div>
          
          <div>
            <p className="text-lg font-medium text-skin-text">
              {isDragging ? '松开以上传' : '拖拽照片到这里'}
            </p>
            <p className="text-sm text-skin-muted mt-1">
              {userDesc ? '将包含您的手记一同上传' : '或者点击浏览本地文件'}
            </p>
          </div>
          
          <div className="flex gap-2 mt-2">
            <span className="text-xs px-2 py-1 rounded bg-skin-element text-skin-muted border border-skin-border">JPEG</span>
            <span className="text-xs px-2 py-1 rounded bg-skin-element text-skin-muted border border-skin-border">PNG</span>
            <span className="text-xs px-2 py-1 rounded bg-skin-element text-skin-muted border border-skin-border">WEBP</span>
          </div>
        </div>
      </div>
    </div>
  );
};