import React, { useEffect, useState, useRef } from 'react';
import { Photo } from '../types';
import { X, Calendar, Hash, Info, Trash2, Download, Plus, Star, Edit2, Check, PenLine, Crop, Sun, Zap, Cloud, MessageSquare, Send, RefreshCw, Loader2 } from 'lucide-react';

interface PhotoModalProps {
  photo: Photo;
  onClose: () => void;
  onDelete: (id: string) => void;
  onUpdate: (photo: Photo) => void;
  onReanalyze: (photo: Photo) => void;
  isReanalyzing: boolean;
  onTagClick?: (tag: string) => void;
  currentUserId?: string;
  onAddComment?: (photoId: string, text: string) => void;
  onDeleteComment?: (photoId: string, commentId: string) => void;
}

export const PhotoModal: React.FC<PhotoModalProps> = ({ 
  photo, 
  onClose, 
  onDelete, 
  onUpdate,
  onReanalyze,
  isReanalyzing, 
  onTagClick,
  currentUserId,
  onAddComment,
  onDeleteComment
}) => {
  const [isClosing, setIsClosing] = useState(false);
  
  // Tag Adding State
  const [newTag, setNewTag] = useState('');
  const [isAddingTag, setIsAddingTag] = useState(false);

  // Tag Editing State
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  // Title Editing State
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleValue, setTitleValue] = useState(photo.title);

  // Comment State
  const [commentText, setCommentText] = useState('');
  const commentsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
          if (editingIndex !== null) {
              setEditingIndex(null);
          } else if (isEditingTitle) {
              setIsEditingTitle(false);
              setTitleValue(photo.title);
          } else {
              handleClose();
          }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [editingIndex, isEditingTitle, photo.title]);

  useEffect(() => {
    if (editingIndex !== null && editInputRef.current) {
      editInputRef.current.focus();
    }
  }, [editingIndex]);

  useEffect(() => {
    setTitleValue(photo.title);
  }, [photo.title]);

  // Scroll to bottom of comments when new one added
  useEffect(() => {
    if (commentsEndRef.current && (photo.comments || []).length > 0) {
      commentsEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [photo.comments?.length]);

  const handleClose = () => {
    setIsClosing(true);
    setTimeout(onClose, 300);
  };

  const handleAddTag = () => {
    if (newTag.trim()) {
      // Avoid duplicates
      if (!photo.tags.includes(newTag.trim())) {
          const updatedTags = [...photo.tags, newTag.trim()];
          onUpdate({ ...photo, tags: updatedTags });
      }
      setNewTag('');
      setIsAddingTag(false);
    } else {
        setIsAddingTag(false);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const updatedTags = photo.tags.filter(tag => tag !== tagToRemove);
    onUpdate({ ...photo, tags: updatedTags });
  };

  const startEditing = (index: number, tag: string) => {
      setEditingIndex(index);
      setEditValue(tag);
  };

  const saveEdit = (index: number) => {
      const trimmed = editValue.trim();
      if (trimmed && trimmed !== photo.tags[index]) {
           const updatedTags = [...photo.tags];
           updatedTags[index] = trimmed;
           const uniqueTags = Array.from(new Set(updatedTags));
           onUpdate({ ...photo, tags: uniqueTags });
      }
      setEditingIndex(null);
  };

  const handleSaveTitle = () => {
    if (titleValue.trim()) {
        if (titleValue.trim() !== photo.title) {
            onUpdate({ ...photo, title: titleValue.trim() });
        }
        setIsEditingTitle(false);
    }
  };

  const handleSubmitComment = () => {
      if (commentText.trim() && onAddComment) {
          onAddComment(photo.id, commentText);
          setCommentText('');
      }
  };

  const formattedDate = new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'long',
    timeStyle: 'short'
  }).format(new Date(photo.timestamp));

  // Default scores if not present (backward compatibility)
  const detailedScore = photo.detailedScore || { composition: 0, lighting: 0, details: 0, atmosphere: 0 };
  const comments = photo.comments || [];

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}>
      <div 
        className="absolute inset-0 bg-black/80 backdrop-blur-sm transition-opacity"
        onClick={handleClose}
      />
      
      <div className={`relative w-full max-w-6xl h-full max-h-[90vh] flex flex-col lg:flex-row bg-skin-card rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10 ${isClosing ? 'scale-95 opacity-0' : 'scale-100 opacity-100'} transition-all duration-300`}>
        
        {/* Close Button */}
        <button 
          onClick={handleClose}
          aria-label="关闭照片详情"
          className="absolute top-4 right-4 z-20 p-2 bg-black/50 hover:bg-black/70 rounded-full text-white backdrop-blur-md transition-colors"
        >
          <X size={20} />
        </button>

        {/* Image Section */}
        <div className="flex-1 bg-black flex items-center justify-center relative group overflow-hidden">
           <img
            src={photo.url}
            alt={photo.title}
            className="max-w-full max-h-full object-contain"
          />
        </div>

        {/* Info Section */}
        <div className="w-full lg:w-96 bg-skin-card border-l border-skin-border flex flex-col text-skin-text">
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
            
            {/* Title & Date */}
            <div className="flex justify-between items-start mb-2 group/title">
                {isEditingTitle ? (
                    <div className="flex-1 flex items-center gap-2 mr-4">
                        <input
                            autoFocus
                            type="text"
                            aria-label="作品标题"
                            value={titleValue}
                            onChange={(e) => setTitleValue(e.target.value)}
                            onBlur={handleSaveTitle}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveTitle();
                                if (e.key === 'Escape') {
                                    setTitleValue(photo.title);
                                    setIsEditingTitle(false);
                                }
                            }}
                            className="flex-1 bg-skin-base border-b border-orange-500 text-2xl font-bold text-skin-text focus:outline-none py-1"
                        />
                         <button aria-label="保存标题" onClick={handleSaveTitle} className="text-green-500 hover:text-green-400">
                            <Check size={20} />
                         </button>
                    </div>
                ) : (
                    <div className="flex-1 flex items-center gap-2 mr-4">
                        <h2 
                            className="text-2xl font-bold text-skin-text leading-tight cursor-pointer hover:text-orange-500 transition-colors"
                            onClick={() => setIsEditingTitle(true)}
                            title="点击编辑标题"
                        >
                        {photo.title}
                        </h2>
                        <button 
                            aria-label="编辑标题"
                            onClick={() => setIsEditingTitle(true)} 
                            className="opacity-0 group-hover/title:opacity-100 text-skin-muted hover:text-skin-text transition-opacity p-1"
                        >
                            <Edit2 size={16} />
                        </button>
                    </div>
                )}

                {photo.score !== undefined && photo.score > 0 && (
                    <div className="flex flex-col items-center justify-center bg-skin-element px-3 py-1 rounded-lg border border-skin-border flex-shrink-0">
                        <span className="text-xs text-skin-muted">评分</span>
                        <div className="flex items-center gap-1 text-orange-500 font-bold">
                            <Star size={14} fill="currentColor" />
                            <span>{photo.score}</span>
                        </div>
                    </div>
                )}
            </div>
            
            <div className="flex items-center gap-2 text-skin-muted text-sm mb-6">
              <Calendar size={14} />
              <span>{formattedDate}</span>
            </div>

             {/* User Description (Photographer's Note) */}
             {photo.userDescription && (
                <div className="mb-6 bg-orange-500/5 border border-orange-500/20 rounded-xl p-4">
                    <h3 className="text-xs font-bold text-orange-600 uppercase tracking-wider mb-2 flex items-center gap-2">
                        <PenLine size={12} /> 摄影师手记
                    </h3>
                    <p className="text-skin-text text-sm italic leading-relaxed">
                        "{photo.userDescription}"
                    </p>
                </div>
            )}

            {/* AI Description */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                 <h3 className="text-sm font-medium text-skin-muted uppercase tracking-wider flex items-center gap-2">
                    <Info size={14} /> 关于作品
                 </h3>
                 <button
                    onClick={() => onReanalyze(photo)}
                    disabled={isReanalyzing}
                    className="text-xs flex items-center gap-1 px-2 py-1 rounded bg-skin-element hover:bg-skin-border text-skin-muted hover:text-skin-text transition-colors"
                 >
                    {isReanalyzing ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
                    重新评估
                 </button>
              </div>
              <p className="text-skin-text leading-relaxed text-sm">
                {photo.description}
              </p>
            </div>

            {/* Detailed Scores */}
            {photo.detailedScore && (
                 <div className="mb-8">
                    <h3 className="text-sm font-medium text-skin-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                        <Star size={14} /> 评分细节
                    </h3>
                    <div className="space-y-3">
                        <div className="flex items-center gap-3">
                            <Crop size={14} className="text-skin-muted" />
                            <span className="text-xs text-skin-muted w-16">构图设计</span>
                            <div className="flex-1 h-2 bg-skin-element rounded-full overflow-hidden">
                                <div className="h-full bg-orange-500 rounded-full" style={{ width: `${detailedScore.composition}%` }}></div>
                            </div>
                            <span className="text-xs font-mono text-skin-text w-6 text-right">{detailedScore.composition}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Sun size={14} className="text-skin-muted" />
                            <span className="text-xs text-skin-muted w-16">光影运用</span>
                            <div className="flex-1 h-2 bg-skin-element rounded-full overflow-hidden">
                                <div className="h-full bg-orange-500 rounded-full" style={{ width: `${detailedScore.lighting}%` }}></div>
                            </div>
                            <span className="text-xs font-mono text-skin-text w-6 text-right">{detailedScore.lighting}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Zap size={14} className="text-skin-muted" />
                            <span className="text-xs text-skin-muted w-16">细节质感</span>
                            <div className="flex-1 h-2 bg-skin-element rounded-full overflow-hidden">
                                <div className="h-full bg-orange-500 rounded-full" style={{ width: `${detailedScore.details}%` }}></div>
                            </div>
                            <span className="text-xs font-mono text-skin-text w-6 text-right">{detailedScore.details}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <Cloud size={14} className="text-skin-muted" />
                            <span className="text-xs text-skin-muted w-16">氛围营造</span>
                            <div className="flex-1 h-2 bg-skin-element rounded-full overflow-hidden">
                                <div className="h-full bg-orange-500 rounded-full" style={{ width: `${detailedScore.atmosphere}%` }}></div>
                            </div>
                            <span className="text-xs font-mono text-skin-text w-6 text-right">{detailedScore.atmosphere}</span>
                        </div>
                    </div>
                 </div>
            )}

            {/* Tags */}
            <div className="mb-8">
              <h3 className="text-sm font-medium text-skin-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                <Hash size={14} /> 标签
              </h3>
              <div className="flex flex-wrap gap-2">
                {photo.tags.map((tag, i) => {
                  if (editingIndex === i) {
                      return (
                          <input
                            key={i}
                            ref={editInputRef}
                            type="text"
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={() => saveEdit(i)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') saveEdit(i);
                                if (e.key === 'Escape') setEditingIndex(null);
                            }}
                            className="w-24 px-2 py-1 text-xs rounded-md bg-skin-base border border-orange-500 text-skin-text focus:outline-none"
                          />
                      );
                  }
                  return (
                    <span 
                        key={i} 
                        onClick={() => onTagClick?.(tag)}
                        className="group px-3 py-1 rounded-full bg-skin-element text-skin-text text-xs font-medium border border-skin-border hover:border-skin-muted hover:cursor-pointer transition-colors flex items-center gap-1"
                    >
                        #{tag}
                        <div className="flex items-center gap-1 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    startEditing(i, tag);
                                }}
                                className="hover:text-orange-500 p-0.5 rounded hover:bg-black/10"
                                title="编辑"
                            >
                                <Edit2 size={10} />
                            </button>
                            <button 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleRemoveTag(tag);
                                }}
                                className="hover:text-rose-500 p-0.5 rounded hover:bg-black/10"
                                title="删除"
                            >
                                <X size={10} />
                            </button>
                        </div>
                    </span>
                  );
                })}
                
                {isAddingTag ? (
                    <div className="flex items-center gap-2">
                        <input
                            autoFocus
                            type="text"
                            value={newTag}
                            onChange={(e) => setNewTag(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
                            onBlur={handleAddTag}
                            placeholder="新标签..."
                            className="w-24 px-2 py-1 text-xs rounded-md bg-skin-base border border-orange-500 text-skin-text focus:outline-none"
                        />
                    </div>
                ) : (
                    <button
                        onClick={() => setIsAddingTag(true)}
                        className="px-3 py-1 rounded-full border border-dashed border-skin-border text-skin-muted hover:text-skin-text hover:border-skin-muted text-xs flex items-center gap-1 transition-colors"
                    >
                        <Plus size={12} /> 添加
                    </button>
                )}
              </div>
            </div>

            {/* Comments Section */}
            <div className="mb-6 pt-6 border-t border-skin-border">
               <h3 className="text-sm font-medium text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                   <MessageSquare size={14} /> 访客评论 ({comments.length})
               </h3>
               
               {/* Comment List */}
               <div className="space-y-4 mb-4">
                   {comments.length === 0 ? (
                       <p className="text-xs text-skin-muted italic text-center py-2">暂无评论，快来抢沙发吧~</p>
                   ) : (
                       comments.map((comment) => (
                           <div key={comment.id} className="group bg-skin-element/40 rounded-lg p-3 text-sm">
                               <div className="flex justify-between items-start mb-1">
                                   <div className="flex items-center gap-2">
                                       <span className="font-bold text-skin-text">{comment.userName}</span>
                                       <span className="text-[10px] text-skin-muted">
                                           {new Date(comment.timestamp).toLocaleString()}
                                       </span>
                                   </div>
                                   {currentUserId && comment.userId === currentUserId && (
                                       <button 
                                           onClick={() => onDeleteComment?.(photo.id, comment.id)}
                                           className="text-skin-muted hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                           title="删除评论"
                                       >
                                           <X size={12} />
                                       </button>
                                   )}
                               </div>
                               <p className="text-skin-text leading-relaxed">{comment.text}</p>
                           </div>
                       ))
                   )}
                   <div ref={commentsEndRef} />
               </div>

               {/* Add Comment Input */}
               <div className="flex gap-2 items-center mt-2">
                   <input
                       type="text"
                       value={commentText}
                       onChange={(e) => setCommentText(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && handleSubmitComment()}
                       placeholder="写下你的评论..."
                       className="flex-1 bg-skin-base border border-skin-border rounded-full px-4 py-2 text-sm focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 placeholder-skin-muted"
                   />
                   <button
                       onClick={handleSubmitComment}
                       disabled={!commentText.trim()}
                       className="p-2 bg-orange-600 hover:bg-orange-500 text-white rounded-full disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                   >
                       <Send size={14} />
                   </button>
               </div>
            </div>

          </div>

          {/* Footer Actions */}
          <div className="p-6 border-t border-skin-border bg-skin-element/30 flex gap-3">
             <a 
              href={photo.url} 
              download={`${photo.title}.${({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' } as Record<string, string>)[photo.mimeType || ''] || 'jpg'}`}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-skin-element hover:brightness-105 text-skin-text text-sm font-medium transition-all"
            >
              <Download size={16} />
              下载
            </a>
            <button 
              onClick={() => {
                if(window.confirm('确定要删除这张照片吗？')) {
                  onDelete(photo.id);
                }
              }}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 hover:text-rose-600 text-sm font-medium transition-colors border border-rose-500/20"
            >
              <Trash2 size={16} />
              删除
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};