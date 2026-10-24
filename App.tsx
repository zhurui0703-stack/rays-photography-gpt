import { confirmInPage } from './services/confirmation';
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { Photo, UploadStatus, AIAnalysisResult } from './types';
import { usePersistentState } from './services/usePersistentState';
import { useAIStatus } from './services/aiAvailability';
import { analyzeImage, confirmAITransfer } from './services/deepseekService';
import { loadLocalPhotos, saveLocalPhotos } from './services/localPhotoStore';
import { PhotoUpload } from './components/PhotoUpload';
import { PhotoGrid } from './components/PhotoGrid';
import { PhotoModal } from './components/PhotoModal';
import { Loader } from './components/Loader';
import { AILab } from './components/AILab';
import { StoryGenerator } from './components/StoryGenerator';
import { StatsDashboard } from './components/StatsDashboard';
import { PosterStudio } from './components/PosterStudio';
import { PPTStudio } from './components/PPTStudio';
import { CollageStudio } from './components/CollageStudio';
import { Camera, Plus, Image as ImageIcon, LayoutGrid, Sparkles, Tag as TagIcon, Edit2, Trash2, X, Check, ArrowUpDown, ChevronDown, CheckSquare, Layers, BookOpen, BarChart2, Palette, Sun, Moon, Coffee, Presentation, Search, Columns } from 'lucide-react';

type View = 'gallery' | 'ailab' | 'story' | 'stats' | 'studio' | 'ppt' | 'collage';
type SortOption = 'date-desc' | 'date-asc' | 'score-desc' | 'score-asc';
type Theme = 'dark' | 'light' | 'warm';

// HTTP development previews may not expose randomUUID; getRandomValues still works.
const createLocalId = () => crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');

const App: React.FC = () => {
  const aiStatus = useAIStatus();
  const [aiSuggestion, setAiSuggestion] = useState<{photo: Photo, result: AIAnalysisResult} | null>(null);
  const [aiError, setAiError] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'loading' | 'saving' | 'saved' | 'error'>('loading');
  const [storageError, setStorageError] = useState('');
  const [draftError, setDraftError] = useState(false);
  const pendingSaves = useRef(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('idle');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [currentView, setCurrentView] = useState<View>('gallery');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortOption, setSortOption] = useState<SortOption>('date-desc');
  const [theme, setTheme] = usePersistentState<Theme>('theme', 'dark');
  const [searchQuery, setSearchQuery] = useState('');

  // Re-analyze State
  const [reanalyzingId, setReanalyzingId] = useState<string | null>(null);

  // Generate a random user ID for the session to track own comments
  const currentUserId = 'local-owner';

  // Tag Editing State
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [editTagValue, setEditTagValue] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  // Batch Selection State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isAddingBatchTag, setIsAddingBatchTag] = useState(false);
  const [batchTagValue, setBatchTagValue] = useState('');

  // A failed read must never enable writes that could erase the saved library.
  useEffect(() => {
    let cancelled = false;
    loadLocalPhotos().then(items => {
      if (cancelled) { items.forEach(p => URL.revokeObjectURL(p.url)); return; }
      setPhotos(items);
      setStorageReady(true);
      setSaveStatus('saved');
    }).catch(error => {
      console.error('Unable to load local photos:', error);
      if (!cancelled) {
        setSaveStatus('error');
        setStorageError('照片读取失败，已暂停写入以保护现有数据。请检查浏览器存储权限后刷新重试。');
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    pendingSaves.current += 1;
    setSaveStatus('saving');
    saveQueue.current = saveQueue.current.catch(() => {}).then(() => saveLocalPhotos(photos)).then(() => {
      pendingSaves.current -= 1;
      if (pendingSaves.current === 0) { setSaveStatus('saved'); setStorageError(''); }
    }).catch(error => {
      pendingSaves.current -= 1;
      console.error('Unable to save local photos:', error);
      setSaveStatus('error');
      setStorageError('照片尚未保存成功。请保留本页并检查存储空间；可继续下载原图备份。');
    });
  }, [photos, storageReady]);

  useEffect(() => {
    const onUnload = (event: BeforeUnloadEvent) => {
      if (pendingSaves.current > 0 || saveStatus === 'error') { event.preventDefault(); event.returnValue = ''; }
    };
    const onDraftError = () => setDraftError(true);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('rays-draft-save-error', onDraftError);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('rays-draft-save-error', onDraftError);
    };
  }, [saveStatus]);

  useEffect(() => {
    if (editingTag && editInputRef.current) {
        editInputRef.current.focus();
    }
  }, [editingTag]);

  // Compute all unique tags and their counts
  const allTags = useMemo(() => {
    const tags = new Map<string, number>();
    photos.forEach(photo => {
      photo.tags.forEach(tag => {
        tags.set(tag, (tags.get(tag) || 0) + 1);
      });
    });
    // Sort by count desc, then name
    return Array.from(tags.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [photos]);

  const sortedPhotos = useMemo(() => {
    let result = [...photos];
    
    // Filter by Tag
    if (selectedTag) {
      result = result.filter(p => p.tags.includes(selectedTag));
    }

    // Filter by Search Query (Title)
    if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        result = result.filter(p => p.title.toLowerCase().includes(query));
    }

    // Sort
    return result.sort((a, b) => {
      switch (sortOption) {
        case 'date-desc':
          return b.timestamp - a.timestamp;
        case 'date-asc':
          return a.timestamp - b.timestamp;
        case 'score-desc':
          return (b.score || 0) - (a.score || 0);
        case 'score-asc':
          return (a.score || 0) - (b.score || 0);
        default:
          return 0;
      }
    });
  }, [photos, selectedTag, sortOption, searchQuery]);

  const handleFileUpload = useCallback(async (file: File, userDescription: string) => {
    if (!storageReady || isUploading) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type)) { alert('请上传 JPEG、PNG、WEBP、GIF 或 AVIF 图片。'); return; }
    setIsUploading(true);
    setUploadStatus('analyzing');

    try {
      // 1. Create a local URL for immediate display
      const objectUrl = URL.createObjectURL(file);

      const newPhoto: Photo = {
        id: createLocalId(),
        url: objectUrl,
        title: file.name.replace(/\.[^.]+$/, ''),
        description: '',
        userDescription: userDescription, // Store user description
        tags: [],
        score: 0,
        timestamp: Date.now(),
        fileSize: (file.size / 1024 / 1024).toFixed(2) + ' MB',
        dimensions: await new Promise<string>((resolve, reject) => {
          const image = new Image();
          image.onload = () => resolve(`${image.naturalWidth} × ${image.naturalHeight}`);
          image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('无法读取此图片，请使用 JPEG、PNG 或 WEBP')); };
          image.src = objectUrl;
        }),
        mimeType: file.type,
        comments: [] // Initialize comments
      };

      setPhotos(prev => [newPhoto, ...prev]);
      setUploadStatus('complete');
      setShowUploadModal(false);
    } catch (error) {
      console.error("Upload failed", error);
      setUploadStatus('error');
      alert('上传失败，请确认图片可以正常打开，再重试。');
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadStatus('idle'), 2000);
    }
  }, [storageReady, isUploading]);

  const handleDelete = useCallback((id: string) => {
    setPhotos(prev => prev.filter(p => p.id !== id));
    if (selectedPhoto?.id === id) setSelectedPhoto(null);
  }, [selectedPhoto]);

  const handleUpdatePhoto = useCallback((updatedPhoto: Photo) => {
    setPhotos(prev => prev.map(p => p.id === updatedPhoto.id ? updatedPhoto : p));
    if (selectedPhoto?.id === updatedPhoto.id) {
        setSelectedPhoto(updatedPhoto);
    }
  }, [selectedPhoto]);

  const handleReanalyze = useCallback(async (photo: Photo) => {
    if (reanalyzingId || aiSuggestion || !(await confirmAITransfer())) return;
    setReanalyzingId(photo.id); setAiError('');
    try {
      const result = await analyzeImage(photo.url, photo.userDescription);
      setAiSuggestion({ photo, result });
    } catch (error) {
      setAiError(error instanceof Error ? error.message : '分析失败，请稍后重试。');
    } finally { setReanalyzingId(null); }
  }, [reanalyzingId, aiSuggestion]);

  const applyAISuggestion = async () => {
    if (!aiSuggestion) return;
    const { photo: original, result } = aiSuggestion;
    const current = photos.find(p => p.id === original.id);
    if (!current) { setAiError('这张照片已删除，建议未保存。'); setAiSuggestion(null); return; }
    if (current.title !== original.title || current.description !== original.description || JSON.stringify(current.tags) !== JSON.stringify(original.tags)) {
      if (!(await confirmInPage('分析期间照片信息已被修改。仍要用 AI 建议替换标题、描述、标签和评分吗？'))) return;
    }
    handleUpdatePhoto({ ...current, ...result });
    setAiSuggestion(null);
  };

  // Comment Handlers
  const handleAddComment = useCallback((photoId: string, text: string) => {
    setPhotos(prev => prev.map(p => {
        if (p.id === photoId) {
            const newComment = {
                id: createLocalId(),
                text: text,
                timestamp: Date.now(),
                userId: currentUserId,
                userName: '访客'
            };
            const updated = { ...p, comments: [...(p.comments || []), newComment] };
            if (selectedPhoto?.id === photoId) setSelectedPhoto(updated);
            return updated;
        }
        return p;
    }));
  }, [selectedPhoto, currentUserId]);

  const handleDeleteComment = useCallback((photoId: string, commentId: string) => {
      setPhotos(prev => prev.map(p => {
          if (p.id === photoId) {
              const updated = { ...p, comments: p.comments.filter(c => c.id !== commentId) };
              if (selectedPhoto?.id === photoId) setSelectedPhoto(updated);
              return updated;
          }
          return p;
      }));
  }, [selectedPhoto]);

  // Global Tag Management
  const handleRenameTag = (oldTag: string) => {
      const newTag = editTagValue.trim();
      if (!newTag || newTag === oldTag) {
          setEditingTag(null);
          return;
      }

      setPhotos(prev => prev.map(p => {
        if (p.tags.includes(oldTag)) {
             // Replace oldTag with newTag, ensure uniqueness
             const newTags = p.tags.map(t => t === oldTag ? newTag : t);
             return { ...p, tags: Array.from(new Set(newTags)) };
        }
        return p;
      }));
      
      setSelectedTag(newTag);
      setEditingTag(null);
  };

  const handleDeleteTag = useCallback((tagToDelete: string) => {
      if (window.confirm(`确定要删除标签 #${tagToDelete} 吗？\n删除后，所有照片中的该标签都会被移除。`)) {
          setPhotos(prev => prev.map(p => ({
              ...p,
              tags: p.tags.filter(t => t !== tagToDelete)
          })));
          
          setSelectedTag(current => current === tagToDelete ? null : current);
          setEditingTag(current => current === tagToDelete ? null : current);
      }
  }, []);

  // Batch Operations
  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedIds(new Set());
    setIsAddingBatchTag(false);
  };

  const handleSelectPhoto = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBatchDelete = () => {
    // Capture the current selection state immediately to ensure correct closure in setState
    const idsToDelete = new Set(selectedIds);
    
    if (window.confirm(`确定要删除选中的 ${idsToDelete.size} 张照片吗？`)) {
      setPhotos(prev => prev.filter(p => !idsToDelete.has(p.id)));
      setIsSelectionMode(false);
      setSelectedIds(new Set());
    }
  };

  const handleBatchAddTag = () => {
    const tag = batchTagValue.trim();
    if (tag) {
      setPhotos(prev => prev.map(p => {
        if (selectedIds.has(p.id) && !p.tags.includes(tag)) {
          return { ...p, tags: [...p.tags, tag] };
        }
        return p;
      }));
      setBatchTagValue('');
      setIsAddingBatchTag(false);
      setIsSelectionMode(false);
      setSelectedIds(new Set());
    }
  };

  // View Navigation Helper
  const NavButton = ({ view, icon: Icon, label }: { view: View, icon: any, label: string }) => (
    <button
        aria-label={label}
        title={label}
        onClick={() => {
            setCurrentView(view);
            setIsSelectionMode(false);
        }}
        className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition-all ${
            currentView === view 
            ? 'bg-skin-element text-skin-text shadow-sm ring-1 ring-skin-border' 
            : 'text-skin-muted hover:text-skin-text'
        }`}
    >
        <Icon size={14} />
        <span className="hidden lg:inline">{label}</span>
    </button>
  );

  return (
    <div className={`min-h-screen bg-skin-base text-skin-text selection:bg-orange-500 selection:text-white transition-colors duration-300 theme-${theme}`}>
      {/* Header */}
      <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-skin-base/80 border-b border-skin-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap lg:flex-nowrap justify-between items-center gap-2 py-3 min-h-16">
            <div className="flex items-center gap-2 lg:gap-6 min-w-0 max-w-full">
              <div 
                className="flex items-center gap-2 cursor-pointer flex-shrink-0" 
                onClick={() => {
                  setCurrentView('gallery');
                  setSelectedTag(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <div className="w-8 h-8 bg-gradient-to-tr from-orange-500 to-rose-500 rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/20">
                  <Camera size={18} className="text-white" />
                </div>
                <span className="text-xl font-bold tracking-tight text-skin-text hidden sm:inline">RAY's photograph</span>
              </div>

              {/* Navigation Links */}
              <nav className="flex min-w-0 items-center space-x-1 ml-2 lg:ml-4 bg-skin-card/50 p-1 rounded-full border border-skin-border overflow-x-auto no-scrollbar">
                <NavButton view="gallery" icon={LayoutGrid} label="作品集" />
                <NavButton view="story" icon={BookOpen} label="故事" />
                <NavButton view="studio" icon={Palette} label="图片设计" />
                <NavButton view="collage" icon={Columns} label="拼图" />
                <NavButton view="ppt" icon={Presentation} label="演示" />
                <NavButton view="stats" icon={BarChart2} label="洞察" />
                <NavButton view="ailab" icon={Sparkles} label="实验室" />
              </nav>
            </div>

            <div className="flex items-center gap-3">
                {/* Theme Switcher */}
                <div className="flex items-center bg-skin-card border border-skin-border rounded-full p-1">
                    <button
                        onClick={() => setTheme('dark')}
                        className={`p-1.5 rounded-full transition-all ${theme === 'dark' ? 'bg-skin-element text-orange-500 shadow-sm' : 'text-skin-muted hover:text-skin-text'}`}
                        title="深色模式"
                    >
                        <Moon size={14} />
                    </button>
                    <button
                        onClick={() => setTheme('light')}
                        className={`p-1.5 rounded-full transition-all ${theme === 'light' ? 'bg-skin-element text-orange-500 shadow-sm' : 'text-skin-muted hover:text-skin-text'}`}
                        title="浅色模式"
                    >
                        <Sun size={14} />
                    </button>
                    <button
                        onClick={() => setTheme('warm')}
                        className={`p-1.5 rounded-full transition-all ${theme === 'warm' ? 'bg-skin-element text-orange-500 shadow-sm' : 'text-skin-muted hover:text-skin-text'}`}
                        title="暖色模式"
                    >
                        <Coffee size={14} />
                    </button>
                </div>

                <button
                disabled={!storageReady || isUploading}
                onClick={() => setShowUploadModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-skin-text text-skin-base font-medium text-sm hover:opacity-90 transition-colors shadow-lg active:scale-95 flex-shrink-0"
                >
                <Plus size={16} />
                <span className="hidden sm:inline">上传照片</span>
                <span className="sm:hidden">上传</span>
                </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 text-xs text-skin-muted flex flex-wrap gap-x-4 gap-y-2" role="status">
        <span>{saveStatus === 'loading' ? '正在读取照片…' : saveStatus === 'saving' ? '正在保存，请稍候…' : saveStatus === 'saved' ? '照片已保存到此浏览器' : '保存异常'}</span>
        <span>本机保存 · 不跨设备同步</span>
        <span>{aiStatus}</span>
        {aiError && <p className="w-full text-red-500" role="alert">{aiError}</p>}
        {storageError && <p className="w-full text-red-500" role="alert">{storageError}</p>}
        {draftError && <p className="w-full text-red-500" role="alert">设计草稿未能保存，请检查浏览器存储权限和空间，并及时导出作品。</p>}
      </div>
      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative">
        {currentView === 'gallery' && (
          <>
            {photos.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 text-center animate-fade-in">
                <div className="w-24 h-24 rounded-full bg-skin-card flex items-center justify-center mb-6 border border-skin-border">
                  <ImageIcon size={48} className="text-skin-muted" />
                </div>
                <h2 className="text-2xl font-bold text-skin-text mb-2">暂无作品</h2>
                <p className="text-skin-muted max-w-md mb-8">
                  上传您的摄影作品，整理属于自己的光影记录。
                  可手动编辑标题、标签和手记，随后进入设计工作室。
                </p>
                <button
                  disabled={!storageReady || isUploading}
                onClick={() => setShowUploadModal(true)}
                  className="px-6 py-3 rounded-lg bg-skin-element hover:brightness-110 text-skin-text transition-all border border-skin-border"
                >
                  开始上传
                </button>
              </div>
            ) : (
              <>
                {/* Filter and Sort Bar */}
                <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-8">
                  
                  {/* Tag List (Scrollable) */}
                  <div className="w-full lg:flex-1 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 custom-scrollbar">
                    <div className="flex gap-3 items-center min-w-min">
                      <button
                        onClick={() => {
                            setSelectedTag(null);
                            setEditingTag(null);
                        }}
                        className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors border flex items-center gap-2 h-9 ${
                          selectedTag === null 
                            ? 'bg-orange-500 text-white border-orange-500' 
                            : 'bg-skin-card text-skin-muted border-skin-border hover:border-skin-muted hover:text-skin-text'
                        }`}
                      >
                        <LayoutGrid size={14} /> 全部
                      </button>
                      <div className="w-px h-8 bg-skin-border mx-2 self-center hidden sm:block"></div>
                      
                      {allTags.map(([tag, count]) => {
                          const isSelected = tag === selectedTag;
                          const isEditing = tag === editingTag;

                          if (isEditing) {
                              return (
                                  <div key={tag} className="flex items-center bg-skin-element rounded-full border border-orange-500 px-2 py-1 h-9">
                                      <input 
                                          ref={editInputRef}
                                          value={editTagValue}
                                          onChange={(e) => setEditTagValue(e.target.value)}
                                          onKeyDown={(e) => {
                                              if (e.key === 'Enter') handleRenameTag(tag);
                                              if (e.key === 'Escape') setEditingTag(null);
                                          }}
                                          onBlur={() => handleRenameTag(tag)}
                                          className="bg-transparent border-none text-skin-text text-sm focus:outline-none w-24 px-1"
                                      />
                                      <button onClick={() => handleRenameTag(tag)} className="p-1 hover:text-green-500 text-skin-muted">
                                          <Check size={14} />
                                      </button>
                                  </div>
                              );
                          }

                          return (
                            <div 
                              key={tag}
                              className={`group flex items-center rounded-full border transition-all h-9 ${
                                  isSelected 
                                  ? 'bg-skin-text border-skin-text text-skin-base pr-1 pl-4' 
                                  : 'bg-skin-card border-skin-border text-skin-muted hover:border-skin-muted px-4'
                              }`}
                            >
                              <button
                                  onClick={() => {
                                      if (isSelected) {
                                          setSelectedTag(null);
                                      } else {
                                          setSelectedTag(tag);
                                      }
                                      setEditingTag(null);
                                  }}
                                  className="text-sm font-medium whitespace-nowrap flex items-center gap-2 h-full mr-1 focus:outline-none"
                              >
                                  <span className={isSelected ? 'text-skin-base' : 'text-skin-muted'}>#</span>
                                  {tag}
                                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                                    isSelected ? 'bg-skin-base text-skin-text' : 'bg-skin-element text-skin-muted'
                                  }`}>
                                    {count}
                                  </span>
                              </button>

                              {isSelected && (
                                  <div className="flex items-center gap-1 ml-2 pl-2 border-l border-skin-border/20">
                                      <button 
                                          type="button"
                                          onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              setEditingTag(tag);
                                              setEditTagValue(tag);
                                          }}
                                          className="p-1.5 rounded-full hover:bg-white/20 text-skin-base transition-colors"
                                          title="重命名标签"
                                      >
                                          <Edit2 size={12} />
                                      </button>
                                      <button 
                                          type="button"
                                          onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              handleDeleteTag(tag);
                                          }}
                                          className="p-1.5 rounded-full hover:bg-rose-500 text-skin-base transition-colors relative z-10"
                                          title="删除标签"
                                      >
                                          <Trash2 size={14} />
                                      </button>
                                  </div>
                              )}
                            </div>
                          );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-3 flex-shrink-0 ml-auto lg:ml-0 w-full sm:w-auto">
                    {/* Search Bar */}
                    <div className="relative group w-full sm:w-48">
                         <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                             <Search size={14} className="text-skin-muted group-hover:text-orange-500 transition-colors" />
                         </div>
                         <input 
                             type="text" 
                             value={searchQuery}
                             onChange={(e) => setSearchQuery(e.target.value)}
                             placeholder="搜索图片名称..."
                             className="w-full bg-skin-card border border-skin-border text-skin-text text-sm rounded-full pl-9 pr-4 py-1.5 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 placeholder-skin-muted transition-all"
                         />
                         {searchQuery && (
                             <button 
                                 onClick={() => setSearchQuery('')}
                                 className="absolute inset-y-0 right-0 pr-2 flex items-center text-skin-muted hover:text-skin-text"
                             >
                                 <X size={14} />
                             </button>
                         )}
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
                        {/* Batch Selection Toggle */}
                        <button
                            onClick={toggleSelectionMode}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-colors border flex-shrink-0 ${
                                isSelectionMode 
                                ? 'bg-orange-500/10 text-orange-500 border-orange-500' 
                                : 'bg-skin-card text-skin-muted border-skin-border hover:bg-skin-element'
                            }`}
                        >
                            {isSelectionMode ? <CheckSquare size={14} className="fill-current" /> : <Layers size={14} />}
                            <span className="hidden sm:inline">{isSelectionMode ? '取消' : '批量'}</span>
                        </button>

                        <div className="w-px h-6 bg-skin-border hidden sm:block"></div>

                        {/* Sort Dropdown */}
                        <div className="flex items-center gap-2 flex-shrink-0">
                            <div className="relative group">
                                <select 
                                    value={sortOption}
                                    onChange={(e) => setSortOption(e.target.value as SortOption)}
                                    className="appearance-none bg-skin-card border border-skin-border text-skin-text text-sm rounded-full pl-4 pr-9 py-1.5 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 cursor-pointer hover:bg-skin-element transition-colors"
                                >
                                    <option value="date-desc">最新</option>
                                    <option value="date-asc">最早</option>
                                    <option value="score-desc">高分</option>
                                    <option value="score-asc">低分</option>
                                </select>
                                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-skin-muted group-hover:text-skin-text transition-colors">
                                    <ChevronDown size={14} />
                                </div>
                            </div>
                        </div>
                    </div>
                  </div>
                </div>

                <PhotoGrid 
                  photos={sortedPhotos} 
                  onPhotoClick={setSelectedPhoto} 
                  onDelete={handleDelete}
                  onReanalyze={handleReanalyze}
                  reanalyzingId={reanalyzingId}
                  isSelectionMode={isSelectionMode}
                  selectedIds={selectedIds}
                  onSelect={handleSelectPhoto}
                />
              </>
            )}
          </>
        )}

        {currentView === 'ailab' && <AILab photos={photos} />}
        {currentView === 'story' && <StoryGenerator photos={photos} />}
        {currentView === 'stats' && <StatsDashboard photos={photos} />}
        {currentView === 'studio' && <PosterStudio photos={photos} />}
        {currentView === 'ppt' && <PPTStudio photos={photos} />}
        {currentView === 'collage' && <CollageStudio photos={photos} />}

        {/* Batch Action Bar (Only in Gallery) */}
        {currentView === 'gallery' && isSelectionMode && selectedIds.size > 0 && (
            <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-lg animate-slide-up">
                <div className="bg-skin-card/90 backdrop-blur-xl border border-skin-border shadow-2xl rounded-2xl p-2 flex items-center justify-between gap-3">
                    {isAddingBatchTag ? (
                        <div className="flex-1 flex items-center gap-2 pl-2">
                            <TagIcon size={16} className="text-orange-500" />
                            <input 
                                autoFocus
                                value={batchTagValue}
                                onChange={(e) => setBatchTagValue(e.target.value)}
                                placeholder="输入标签名称..."
                                className="flex-1 bg-transparent border-none text-skin-text text-sm focus:outline-none placeholder-skin-muted"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleBatchAddTag();
                                    if (e.key === 'Escape') setIsAddingBatchTag(false);
                                }}
                            />
                            <div className="flex items-center gap-1">
                                <button 
                                    onClick={handleBatchAddTag}
                                    className="px-3 py-1.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-lg transition-colors"
                                >
                                    确认
                                </button>
                                <button 
                                    onClick={() => setIsAddingBatchTag(false)}
                                    className="p-1.5 hover:bg-skin-element text-skin-muted hover:text-skin-text rounded-lg transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center gap-3 px-3">
                                <div className="bg-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded">
                                    {selectedIds.size}
                                </div>
                                <span className="text-sm text-skin-text">已选择</span>
                            </div>
                            <div className="h-6 w-px bg-skin-border"></div>
                            <div className="flex items-center gap-1 flex-1 justify-end">
                                <button 
                                    onClick={() => setIsAddingBatchTag(true)}
                                    className="flex items-center gap-2 px-3 py-2 hover:bg-skin-element text-skin-text hover:text-skin-text rounded-lg transition-colors text-sm font-medium"
                                >
                                    <TagIcon size={16} />
                                    添加标签
                                </button>
                                <button 
                                    onClick={handleBatchDelete}
                                    className="flex items-center gap-2 px-3 py-2 hover:bg-rose-500/10 text-rose-500 hover:text-rose-600 rounded-lg transition-colors text-sm font-medium"
                                >
                                    <Trash2 size={16} />
                                    删除
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>
        )}
      </main>

      {aiSuggestion && (
        <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label="AI 分析建议">
          <div className="bg-skin-card border border-skin-border text-skin-text rounded-2xl p-6 w-full max-w-2xl max-h-[85vh] overflow-auto">
            <h2 className="text-xl font-bold mb-2">DeepSeek 分析建议</h2>
            <p className="text-sm text-skin-muted mb-4">尚未修改原内容。采纳后替换标题、描述、标签和评分；摄影师手记保留。评分仅供参考。</p>
            <p className="text-sm text-skin-muted">原标题：{aiSuggestion.photo.title}</p>
            <h3 className="text-lg font-semibold mt-4">{aiSuggestion.result.title}</h3>
            <p className="my-4 whitespace-pre-wrap">{aiSuggestion.result.description}</p>
            <p>{aiSuggestion.result.tags.map(t => '#' + t).join(' · ')}</p>
            <p className="mt-4">参考评分：{aiSuggestion.result.score} / 100</p>
            <div className="flex gap-3 mt-6">
              <button onClick={applyAISuggestion} className="bg-orange-600 text-white rounded-lg px-4 py-2">采纳并保存</button>
              <button onClick={() => setAiSuggestion(null)} className="bg-skin-element rounded-lg px-4 py-2">保留原内容</button>
            </div>
          </div>
        </div>
      )}
      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-xl bg-skin-card rounded-2xl border border-skin-border shadow-2xl overflow-hidden animate-slide-up">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold text-skin-text">添加新作品</h3>
                <button 
                  onClick={() => !isUploading && setShowUploadModal(false)}
                  className="p-1 hover:bg-skin-element rounded-full transition-colors text-skin-muted hover:text-skin-text"
                  disabled={isUploading}
                >
                  ✕
                </button>
              </div>
              
              {isUploading ? (
                <div className="py-12 flex flex-col items-center justify-center text-center">
                  <Loader />
                  <p className="mt-4 text-skin-text font-medium">正在保存照片…</p>
                  <p className="text-sm text-skin-muted mt-2">上传不会调用 AI，照片只保存在此浏览器。</p>
                </div>
              ) : (
                <PhotoUpload onFileSelect={handleFileUpload} />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selectedPhoto && (
        <PhotoModal 
          photo={selectedPhoto} 
          onClose={() => setSelectedPhoto(null)} 
          onDelete={handleDelete}
          onUpdate={handleUpdatePhoto}
          onReanalyze={handleReanalyze}
          isReanalyzing={reanalyzingId === selectedPhoto.id}
          onTagClick={(tag) => {
            setSelectedTag(tag);
            setSelectedPhoto(null);
            setCurrentView('gallery'); // Ensure we are on gallery view when filtering
          }}
          currentUserId={currentUserId}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
        />
      )}
    </div>
  );
};

export default App;
