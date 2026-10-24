import { usePersistentState, hasSavedState } from '../services/usePersistentState';
import React, { useState, useEffect, useRef } from 'react';
import { Photo } from '../types';
import { PhotoGrid } from './PhotoGrid';
import { generateStory, confirmAITransfer } from '../services/deepseekService';
import { BookOpen, Sparkles, Loader as LoaderIcon, PenTool, Copy, Check, Edit2, Save, X, Download, Feather, Palette, Type, Layout } from 'lucide-react';

interface StoryGeneratorProps {
  photos: Photo[];
}

type Genre = 'prose' | 'fiction' | 'poetry-cn' | 'poetry-western' | 'insights' | 'photo-story';
type Length = 'short' | 'medium' | 'long';

const GENRE_OPTIONS: { id: Genre; label: string }[] = [
    { id: 'prose', label: '抒情散文' },
    { id: 'fiction', label: '微小说' },
    { id: 'poetry-cn', label: '中国诗歌' },
    { id: 'poetry-western', label: '西方诗句' },
    { id: 'insights', label: '摄影心得' },
    { id: 'photo-story', label: '摄影故事' },
];

const LENGTH_OPTIONS: { id: Length; label: string }[] = [
    { id: 'short', label: '短篇 (50字)' },
    { id: 'medium', label: '中篇 (100字)' },
    { id: 'long', label: '长篇 (300字)' },
];

// --- Style Presets ---

const BG_PRESETS = [
    { id: 'paper', name: '纸张白', type: 'solid', value: '#fdfdfd', colors: ['#fdfdfd'] },
    { id: 'dark', name: '极夜黑', type: 'solid', value: '#1c1917', colors: ['#1c1917'] },
    { id: 'warm', name: '暖阳', type: 'gradient', value: 'linear-gradient(135deg, #fdfbfb 0%, #ebedee 100%)', colors: ['#fdfbfb', '#ebedee'] },
    { id: 'dawn', name: '晨曦', type: 'gradient', value: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)', colors: ['#f5f7fa', '#c3cfe2'] },
    { id: 'sunset', name: '日落', type: 'gradient', value: 'linear-gradient(135deg, #fff1eb 0%, #ace0f9 100%)', colors: ['#fff1eb', '#ace0f9'] },
    { id: 'mint', name: '薄荷', type: 'gradient', value: 'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)', colors: ['#e0c3fc', '#8ec5fc'] },
    { id: 'sand', name: '流沙', type: 'gradient', value: 'linear-gradient(135deg, #e6dee9 0%, #d3d3d3 100%)', colors: ['#e6dee9', '#d3d3d3'] },
    { id: 'rose', name: '玫瑰', type: 'gradient', value: 'linear-gradient(135deg, #ff9a9e 0%, #fecfef 99%, #fecfef 100%)', colors: ['#ff9a9e', '#fecfef'] },
];

const FONT_OPTIONS = [
    { name: '衬线体 (Playfair)', value: '"Playfair Display", serif' },
    { name: '无衬线 (Inter)', value: '"Inter", sans-serif' },
    { name: '手写体 (Script)', value: '"Dancing Script", cursive' },
    { name: '等宽体 (Mono)', value: '"Roboto Mono", monospace' },
];

const TEXT_COLORS = ['#1c1917', '#44403c', '#78716c', '#000000', '#ffffff', '#e7e5e4', '#a8a29e'];

export const StoryGenerator: React.FC<StoryGeneratorProps> = ({ photos }) => {
  const [selectedIds, setSelectedIds] = usePersistentState<Set<string>>('story.selectedIds', new Set());
  const [story, setStory] = usePersistentState<{title: string, content: string} | null>('story.story', null);
  const [suggestion, setSuggestion] = useState<{title:string,content:string} | null>(null);
  const [aiError, setAiError] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [genre, setGenre] = usePersistentState<Genre>('story.genre', 'prose');
  const [length, setLength] = usePersistentState<Length>('story.length', 'medium');

  // Editing State
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = usePersistentState('story.draftTitle', '');
  const [draftContent, setDraftContent] = usePersistentState('story.draftContent', '');
  const [draftDate, setDraftDate] = usePersistentState('story.draftDate', new Date().toLocaleDateString());

  // Style State
  const [isStyling, setIsStyling] = useState(false);
  const [styleConfig, setStyleConfig] = usePersistentState('story.styleConfig', {
      bg: BG_PRESETS[0],
      titleColor: '#1c1917',
      bodyColor: '#44403c',
      font: FONT_OPTIONS[0]
  });

  const [copySuccess, setCopySuccess] = useState(false);

  const previousStory = useRef(hasSavedState('story.draftTitle') ? story : null);

  // Sync draft with story when story changes
  useEffect(() => {
    if (previousStory.current === story) return;
    previousStory.current = story;
    if (story) {
        setDraftTitle(story.title);
        setDraftContent(story.content);
        setDraftDate(new Date().toLocaleDateString());
    }
  }, [story]);

  // Handle dark background auto-text color switching suggestion could be added here, but let's keep it manual for flexibility.

  const handleSelect = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) newSet.delete(id);
    else if (newSet.size < 5) newSet.add(id);
    else alert("为了达到最佳叙事效果，一次最多选择 5 张照片。");
    setSelectedIds(newSet);
  };

  const handleGenerate = async () => {
    if (isGenerating || suggestion || !selectedIds.size || !(await confirmAITransfer())) return;
    const selectedPhotos = photos.filter(p => selectedIds.has(p.id));
    if (!selectedPhotos.length) { setAiError('请重新选择照片'); return; }
    setIsGenerating(true); setAiError('');
    try {
      setSuggestion(await generateStory(selectedPhotos.map(p => p.url), genre, length, selectedPhotos.map(p => p.userDescription || '')));
    } catch (e) { setAiError(e instanceof Error ? e.message : '生成失败'); }
    finally { setIsGenerating(false); }
  };

  const handleCopy = async () => {
    if (!story) return;
    const textToCopy = `${draftTitle}\n\n${draftContent}`;
    try {
        await navigator.clipboard.writeText(textToCopy);
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
        console.error('Failed to copy', err);
    }
  };

  const handleSaveEdit = () => {
      if (story) {
          setStory({
              title: draftTitle,
              content: draftContent
          });
          setIsEditing(false);
      }
  };

  const handleCancelEdit = () => {
      if (story) {
          setDraftTitle(story.title);
          setDraftContent(story.content);
          setDraftDate(new Date().toLocaleDateString());
          setIsEditing(false);
      }
  };

  // Helper function to wrap text for canvas
  const wrapText = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const words = text.split(''); // Split by char for Chinese wrapping
    let lines = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
        const word = words[i];
        if (word === '\n') {
            lines.push(currentLine);
            currentLine = '';
            continue;
        }

        const width = ctx.measureText(currentLine + word).width;
        if (width < maxWidth) {
            currentLine += word;
        } else {
            lines.push(currentLine);
            currentLine = word;
        }
    }
    lines.push(currentLine);
    return lines;
  };

  const handleExportImage = async () => {
      if (!story || selectedIds.size === 0) return;
      setIsExporting(true);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
          setIsExporting(false);
          return;
      }

      const WIDTH = 800;
      const PADDING = 60;
      const CONTENT_WIDTH = WIDTH - (PADDING * 2);
      
      // Load Images first
      const selectedPhotos = photos.filter(p => selectedIds.has(p.id));
      const loadedImages = await Promise.all(selectedPhotos.map(p => {
          return new Promise<HTMLImageElement>((resolve, reject) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.src = p.url;
              img.onload = () => resolve(img);
              img.onerror = reject;
          });
      }));

      // --- CALCULATE HEIGHT PASS ---
      ctx.font = `bold 48px ${styleConfig.font.value}`;
      const titleLines = wrapText(ctx, draftTitle, CONTENT_WIDTH);
      const titleHeight = titleLines.length * 60;

      ctx.font = `24px ${styleConfig.font.value}`;
      const paragraphs = draftContent.split('\n');
      let bodyHeight = 0;
      const LINE_HEIGHT = 40;
      const PARA_GAP = 20;

      paragraphs.forEach(para => {
          if (!para.trim()) return;
          const lines = wrapText(ctx, para, CONTENT_WIDTH);
          bodyHeight += (lines.length * LINE_HEIGHT) + PARA_GAP;
      });

      // Cover Image Height (Square or 4:3 aspect preserved, but fit width)
      const coverImg = loadedImages[0];
      const coverRatio = coverImg.height / coverImg.width;
      const coverHeight = CONTENT_WIDTH * coverRatio;

      // Grid for other images
      let gridHeight = 0;
      if (loadedImages.length > 1) {
          const rows = Math.ceil((loadedImages.length - 1) / 2);
          const gap = 20;
          const imgH = (CONTENT_WIDTH - gap) / 2; // Square grid items
          gridHeight = (rows * imgH) + ((rows - 1) * gap) + 60; // 60 for margin top
      }

      const TOTAL_HEIGHT = PADDING + coverHeight + 60 + titleHeight + 80 + bodyHeight + gridHeight + 100 + PADDING;

      // --- DRAW PASS ---
      canvas.width = WIDTH;
      canvas.height = TOTAL_HEIGHT;
      
      // Background
      if (styleConfig.bg.type === 'gradient') {
          const grd = ctx.createLinearGradient(0, 0, WIDTH, TOTAL_HEIGHT);
          // Assuming diagonal gradient
          grd.addColorStop(0, styleConfig.bg.colors[0]);
          grd.addColorStop(1, styleConfig.bg.colors[1] || styleConfig.bg.colors[0]);
          ctx.fillStyle = grd;
      } else {
          ctx.fillStyle = styleConfig.bg.value;
      }
      ctx.fillRect(0, 0, WIDTH, TOTAL_HEIGHT);
      
      let cursorY = PADDING;

      // 1. Draw Cover Image
      ctx.drawImage(coverImg, PADDING, cursorY, CONTENT_WIDTH, coverHeight);
      cursorY += coverHeight + 60;

      // 2. Draw Title
      ctx.fillStyle = styleConfig.titleColor;
      ctx.textAlign = 'left';
      ctx.font = `bold 48px ${styleConfig.font.value}`;
      titleLines.forEach(line => {
          ctx.fillText(line, PADDING, cursorY);
          cursorY += 60;
      });
      
      // 3. Draw Meta
      cursorY += 10;
      ctx.fillStyle = styleConfig.bodyColor; 
      ctx.globalAlpha = 0.6; // Muted look for meta
      ctx.font = `16px ${styleConfig.font.value}`;
      ctx.fillText(`摄影手记  •  ${draftDate}`, PADDING, cursorY);
      ctx.globalAlpha = 1.0;
      
      // Draw Separator Line
      cursorY += 30;
      ctx.beginPath();
      ctx.strokeStyle = styleConfig.bodyColor;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 1;
      ctx.moveTo(PADDING, cursorY);
      ctx.lineTo(WIDTH - PADDING, cursorY);
      ctx.stroke();
      ctx.globalAlpha = 1.0;

      cursorY += 40;

      // 4. Draw Body
      ctx.fillStyle = styleConfig.bodyColor;
      ctx.font = `24px ${styleConfig.font.value}`;
      paragraphs.forEach(para => {
          if (!para.trim()) return;
          const lines = wrapText(ctx, para, CONTENT_WIDTH);
          lines.forEach(line => {
              ctx.fillText(line, PADDING, cursorY);
              cursorY += LINE_HEIGHT;
          });
          cursorY += PARA_GAP;
      });

      // 5. Draw Remaining Images Grid
      if (loadedImages.length > 1) {
          cursorY += 40;
          const otherImages = loadedImages.slice(1);
          const gap = 20;
          const imgSize = (CONTENT_WIDTH - gap) / 2;

          otherImages.forEach((img, idx) => {
              const row = Math.floor(idx / 2);
              const col = idx % 2;
              const x = PADDING + (col * (imgSize + gap));
              const y = cursorY + (row * (imgSize + gap));

              // Draw image cover style
              const renderRatio = imgSize / imgSize;
              const imgRatio = img.width / img.height;
              let sx = 0, sy = 0, sWidth = img.width, sHeight = img.height;

              if (imgRatio > renderRatio) {
                  sWidth = img.height * renderRatio;
                  sx = (img.width - sWidth) / 2;
              } else {
                  sHeight = img.width / renderRatio;
                  sy = (img.height - sHeight) / 2;
              }

              ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, imgSize, imgSize);
          });
      }

      // 6. Draw Footer Branding
      ctx.fillStyle = styleConfig.bodyColor;
      ctx.globalAlpha = 0.2;
      ctx.fillRect(PADDING, canvas.height - PADDING - 40, CONTENT_WIDTH, 1);
      
      ctx.globalAlpha = 0.6;
      ctx.font = `italic 20px ${styleConfig.font.value}`;
      ctx.textAlign = 'center';
      ctx.fillText("RAY's photograph", WIDTH / 2, canvas.height - PADDING);

      // Export
      const link = document.createElement('a');
      link.download = `story-${draftTitle.slice(0, 10)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      setIsExporting(false);
  };

  if (photos.length === 0) {
     return (
        <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
            <BookOpen size={48} className="text-skin-muted mb-4" />
            <h2 className="text-2xl font-bold text-skin-text mb-2">作品库为空</h2>
            <p className="text-skin-muted">请先上传一些照片来开始创作故事。</p>
        </div>
     );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-140px)] animate-fade-in gap-6">
        {aiError && <p role="alert" className="text-red-500">{aiError}</p>}
        {suggestion && (
          <div className="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label="AI 故事建议">
            <div className="bg-skin-card border border-skin-border rounded-2xl p-6 text-skin-text max-w-2xl w-full max-h-[85vh] overflow-auto">
              <h2 className="font-bold text-xl">DeepSeek 故事建议</h2>
              <p className="text-sm text-skin-muted my-3">原故事和草稿尚未改变。采纳后替换当前故事；AI 创作内容请自行核实。</p>
              <h3 className="font-semibold">{suggestion.title}</h3>
              <p className="whitespace-pre-wrap my-4">{suggestion.content}</p>
              <div className="flex gap-3">
                <button className="px-4 py-2 rounded-lg bg-orange-600 text-white" onClick={() => { setStory(suggestion); setSuggestion(null); setIsEditing(false); }}>采纳故事</button>
                <button className="px-4 py-2 rounded-lg bg-skin-element" onClick={() => setSuggestion(null)}>保留原故事</button>
              </div>
            </div>
          </div>
        )}

      
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-skin-card/50 p-6 rounded-2xl border border-skin-border">
        <div>
            <h2 className="text-2xl font-bold text-skin-text flex items-center gap-2">
                <PenTool className="text-orange-500" /> Storyteller
            </h2>
            <p className="text-skin-muted text-sm mt-1">手动撰写，或选照片让 DeepSeek 创作。AI 结果采纳后才替换当前故事。</p>
        </div>
        
        <div className="flex flex-col md:flex-row items-start md:items-center gap-4 w-full xl:w-auto">
             
             <div className="flex flex-col sm:flex-row gap-3">
                {/* Genre Selector */}
                <div className="flex bg-skin-element rounded-lg p-1 border border-skin-border overflow-x-auto no-scrollbar max-w-full">
                    {GENRE_OPTIONS.map((opt) => (
                        <button
                            key={opt.id}
                            onClick={() => setGenre(opt.id)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap ${
                                genre === opt.id 
                                ? 'bg-orange-500 text-white shadow-sm' 
                                : 'text-skin-muted hover:text-skin-text hover:bg-white/5'
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>

                {/* Length Selector */}
                <div className="flex bg-skin-element rounded-lg p-1 border border-skin-border overflow-x-auto no-scrollbar max-w-full">
                    {LENGTH_OPTIONS.map((opt) => (
                        <button
                            key={opt.id}
                            onClick={() => setLength(opt.id)}
                            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap ${
                                length === opt.id 
                                ? 'bg-orange-500 text-white shadow-sm' 
                                : 'text-skin-muted hover:text-skin-text hover:bg-white/5'
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
             </div>

             <div className="w-px h-6 bg-skin-border hidden md:block"></div>

             <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-start">
                 <span className="text-sm font-medium text-skin-muted whitespace-nowrap">
                     已选 {selectedIds.size}/5
                 </span>
                 <button onClick={() => {
                    if (story) { setIsEditing(true); return; }
                    const next = { title: '我的摄影故事', content: '在这里记录照片背后的故事。' };
                    setStory(next); setIsEditing(true);
                 }} className="px-4 py-2 rounded-full border border-skin-border text-sm whitespace-nowrap">手动写故事</button>
                 <button
                    onClick={handleGenerate}
                    disabled={selectedIds.size === 0 || isGenerating || !!suggestion}
                    className={`flex items-center gap-2 px-6 py-2.5 rounded-full font-bold text-sm transition-all whitespace-nowrap ${
                        selectedIds.size > 0 && !isGenerating
                        ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-lg hover:shadow-orange-500/25 active:scale-95'
                        : 'bg-skin-element text-skin-muted cursor-not-allowed'
                    }`}
                 >
                    {isGenerating ? <LoaderIcon className="animate-spin" size={16} /> : <Sparkles size={16} />}
                    {isGenerating ? 'DeepSeek 创作中...' : '生成故事'}
                 </button>
             </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row gap-6 min-h-0">
        {/* Left: Photo Picker */}
        <div className="flex-1 overflow-y-auto custom-scrollbar bg-skin-card/30 rounded-2xl p-4 border border-skin-border">
            <PhotoGrid 
                photos={photos}
                onPhotoClick={() => {}}
                onDelete={() => {}}
                isSelectionMode={true}
                selectedIds={selectedIds}
                onSelect={handleSelect}
            />
        </div>

        {/* Right: Story Preview */}
        {story || isGenerating ? (
             <div className="w-full lg:w-[450px] xl:w-[500px] flex-shrink-0 bg-white text-stone-900 rounded-2xl overflow-hidden shadow-2xl flex flex-col animate-slide-up relative">
                
                {/* Action Bar (Top Right) */}
                {!isGenerating && story && (
                    <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
                        {isStyling ? (
                             <button 
                                onClick={() => setIsStyling(false)}
                                className="p-2 bg-stone-200 hover:bg-stone-300 text-stone-600 rounded-full shadow-lg transition-colors"
                                title="完成样式设置"
                             >
                                <Check size={16} />
                             </button>
                        ) : isEditing ? (
                             <>
                                <button 
                                    onClick={handleSaveEdit}
                                    className="p-2 bg-green-500 hover:bg-green-600 text-white rounded-full shadow-lg transition-colors"
                                    title="保存"
                                >
                                    <Save size={16} />
                                </button>
                                <button 
                                    onClick={handleCancelEdit}
                                    className="p-2 bg-stone-200 hover:bg-stone-300 text-stone-600 rounded-full shadow-lg transition-colors"
                                    title="取消"
                                >
                                    <X size={16} />
                                </button>
                             </>
                         ) : (
                             <>
                                <button 
                                    onClick={() => {
                                        setIsEditing(false);
                                        setIsStyling(!isStyling);
                                    }}
                                    className={`p-2 rounded-full shadow-sm border backdrop-blur-sm transition-colors ${isStyling ? 'bg-orange-500 text-white border-orange-500' : 'bg-white/80 hover:bg-white text-stone-600 border-stone-200 hover:text-orange-600'}`}
                                    title="样式设置"
                                >
                                    <Palette size={16} />
                                </button>
                                <button 
                                    onClick={() => {
                                        setIsStyling(false);
                                        setIsEditing(true);
                                    }}
                                    className="p-2 bg-white/80 hover:bg-white text-stone-600 hover:text-orange-600 rounded-full shadow-sm border border-stone-200 backdrop-blur-sm transition-colors"
                                    title="编辑文字"
                                >
                                    <Edit2 size={16} />
                                </button>
                                <button 
                                    onClick={handleExportImage}
                                    disabled={isExporting}
                                    className="p-2 bg-white/80 hover:bg-white text-stone-600 hover:text-orange-600 rounded-full shadow-sm border border-stone-200 backdrop-blur-sm transition-colors disabled:opacity-50 disabled:cursor-wait"
                                    title="导出长图"
                                >
                                    {isExporting ? <LoaderIcon size={16} className="animate-spin" /> : <Download size={16} />}
                                </button>
                                <button 
                                    onClick={handleCopy}
                                    className="p-2 bg-white/80 hover:bg-white text-stone-600 hover:text-blue-600 rounded-full shadow-sm border border-stone-200 backdrop-blur-sm transition-colors"
                                    title="复制全文"
                                >
                                    {copySuccess ? <Check size={16} className="text-green-500" /> : <Copy size={16} />}
                                </button>
                             </>
                         )}
                    </div>
                )}

                {/* Style Editor Panel */}
                {isStyling && (
                    <div className="absolute top-16 right-4 left-4 z-20 bg-white/95 backdrop-blur-xl rounded-xl shadow-xl border border-stone-200 p-4 animate-fade-in text-stone-800">
                        
                        {/* Background Picker */}
                        <div className="mb-4">
                            <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Layout size={12} /> 背景风格
                            </h4>
                            <div className="grid grid-cols-4 gap-2">
                                {BG_PRESETS.map(preset => (
                                    <button
                                        key={preset.id}
                                        onClick={() => setStyleConfig(prev => ({ ...prev, bg: preset }))}
                                        className={`h-8 rounded-md border transition-all ${styleConfig.bg.id === preset.id ? 'ring-2 ring-orange-500 border-transparent' : 'border-stone-200 hover:border-stone-400'}`}
                                        style={{ background: preset.value }}
                                        title={preset.name}
                                    />
                                ))}
                            </div>
                        </div>

                        {/* Font Family */}
                        <div className="mb-4">
                            <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2 flex items-center gap-2">
                                <Type size={12} /> 字体选择
                            </h4>
                            <div className="grid grid-cols-2 gap-2">
                                {FONT_OPTIONS.map(font => (
                                    <button
                                        key={font.name}
                                        onClick={() => setStyleConfig(prev => ({ ...prev, font: font }))}
                                        className={`px-2 py-1.5 text-xs border rounded-md transition-all truncate ${styleConfig.font.value === font.value ? 'bg-orange-50 bg-opacity-50 border-orange-500 text-orange-700' : 'bg-white border-stone-200 text-stone-600'}`}
                                        style={{ fontFamily: font.value }}
                                    >
                                        {font.name}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Colors */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">标题颜色</h4>
                                <div className="flex flex-wrap gap-2">
                                    {TEXT_COLORS.map(c => (
                                        <button
                                            key={c}
                                            onClick={() => setStyleConfig(prev => ({ ...prev, titleColor: c }))}
                                            className={`w-5 h-5 rounded-full border border-stone-200 ${styleConfig.titleColor === c ? 'ring-2 ring-orange-500 ring-offset-1' : ''}`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>
                            <div>
                                <h4 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">正文颜色</h4>
                                <div className="flex flex-wrap gap-2">
                                    {TEXT_COLORS.map(c => (
                                        <button
                                            key={c}
                                            onClick={() => setStyleConfig(prev => ({ ...prev, bodyColor: c }))}
                                            className={`w-5 h-5 rounded-full border border-stone-200 ${styleConfig.bodyColor === c ? 'ring-2 ring-orange-500 ring-offset-1' : ''}`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {isGenerating ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 bg-white">
                        <div className="w-16 h-16 border-4 border-stone-200 border-t-orange-500 rounded-full animate-spin"></div>
                        <p className="text-stone-500 font-medium animate-pulse">正在构思故事情节...</p>
                        <p className="text-xs text-stone-400">
                             {genre === 'poetry-cn' && '正在推敲韵脚...'}
                             {genre === 'poetry-western' && '正在寻找浪漫意象...'}
                             {genre === 'prose' && '正在铺陈情感...'}
                             {genre === 'fiction' && '正在构建剧情...'}
                             {genre === 'insights' && '正在分析拍摄技巧...'}
                             {genre === 'photo-story' && '正在回忆拍摄瞬间...'}
                        </p>
                    </div>
                ) : (
                    <div 
                        className="flex-1 overflow-y-auto custom-scrollbar transition-colors duration-300"
                        style={{ 
                            background: styleConfig.bg.type === 'gradient' ? styleConfig.bg.value : styleConfig.bg.value,
                            color: styleConfig.bodyColor,
                            fontFamily: styleConfig.font.value
                        }}
                    >
                        {/* Cover Image (First selected) */}
                        {selectedIds.size > 0 && (
                            <div className="h-48 w-full overflow-hidden relative">
                                <img 
                                    src={photos.find(p => p.id === Array.from(selectedIds)[0])?.url} 
                                    className="w-full h-full object-cover"
                                    alt="Cover"
                                />
                            </div>
                        )}
                        
                        <div className="p-8">
                            <div 
                                className="mb-6 pb-4 border-b"
                                style={{ borderColor: `${styleConfig.bodyColor}33` }} // 20% opacity hex
                            >
                                {isEditing ? (
                                    <input 
                                        type="text"
                                        aria-label="故事标题" value={draftTitle}
                                        onChange={(e) => setDraftTitle(e.target.value)}
                                        className="w-full text-2xl font-bold bg-transparent border-b-2 border-orange-500 focus:outline-none mb-2"
                                        style={{ color: styleConfig.titleColor }}
                                        placeholder="输入标题..."
                                        autoFocus
                                    />
                                ) : (
                                    <h3 
                                        className="text-2xl font-bold mb-2 leading-tight pr-12"
                                        style={{ color: styleConfig.titleColor }}
                                    >
                                        {draftTitle}
                                    </h3>
                                )}
                                
                                <div 
                                    className="flex items-center gap-2 text-xs uppercase tracking-wider mt-2 opacity-60"
                                    style={{ color: styleConfig.bodyColor }}
                                >
                                    <span>摄影手记</span>
                                    <span>•</span>
                                    <span className="bg-black/5 px-1.5 py-0.5 rounded font-bold">
                                        {GENRE_OPTIONS.find(g => g.id === genre)?.label}
                                    </span>
                                    <span>•</span>
                                    {isEditing ? (
                                        <input 
                                            type="text"
                                            value={draftDate}
                                            onChange={(e) => setDraftDate(e.target.value)}
                                            className="bg-transparent border-b border-orange-300 focus:outline-none text-xs w-24"
                                            style={{ color: styleConfig.bodyColor }}
                                        />
                                    ) : (
                                        <span>{draftDate}</span>
                                    )}
                                </div>
                            </div>
                            
                            {isEditing ? (
                                <textarea 
                                    aria-label="故事正文" value={draftContent}
                                    onChange={(e) => setDraftContent(e.target.value)}
                                    className="w-full h-96 p-4 bg-white/50 border border-stone-200 rounded-lg text-sm leading-loose focus:outline-none focus:border-orange-500 resize-none"
                                    style={{ color: styleConfig.bodyColor }}
                                    placeholder="输入故事内容..."
                                />
                            ) : (
                                <div className={`prose prose-stone prose-p:leading-loose text-sm ${genre.includes('poetry') ? 'text-center italic' : ''}`}>
                                    {draftContent.split('\n').map((para, i) => (
                                        <p key={i} className="mb-4" style={{ color: styleConfig.bodyColor }}>{para}</p>
                                    ))}
                                </div>
                            )}

                            {/* Image Grid in Story */}
                            <div className="mt-8 grid grid-cols-2 gap-2">
                                {Array.from(selectedIds).slice(1).map(id => (
                                    <img 
                                        key={id} 
                                        src={photos.find(p => p.id === id)?.url} 
                                        className="rounded-lg w-full h-24 object-cover shadow-sm"
                                        alt=""
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                )}
             </div>
        ) : (
            <div className="w-full lg:w-[450px] flex-shrink-0 bg-skin-card rounded-2xl border border-dashed border-skin-border flex flex-col items-center justify-center text-center p-8 text-skin-muted">
                <Feather size={48} className="mb-4 opacity-50" />
                <p>在左侧选择照片</p>
                <p className="text-sm mt-2">选择体裁和篇幅，生成您的专属故事</p>
            </div>
        )}
      </div>
    </div>
  );
};