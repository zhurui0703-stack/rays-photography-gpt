import { downloadCanvas } from '../services/downloadCanvas';
import { usePersistentState, hasSavedState } from '../services/usePersistentState';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Photo } from '../types';
import { 
  Image as ImageIcon, 
  Download, 
  Layout, 
  AlignVerticalJustifyCenter, 
  AlignHorizontalJustifyCenter, 
  Grid2X2, 
  Check, 
  Plus, 
  X,
  Palette,
  ArrowUp,
  ArrowDown,
  Scaling,
  Square,
  RectangleHorizontal,
  RectangleVertical,
  Maximize,
  Type,
  ZoomIn,
  MousePointer2,
  RotateCcw,
  Droplet
} from 'lucide-react';

interface CollageStudioProps {
  photos: Photo[];
}

type LayoutMode = 'vertical' | 'horizontal' | 'grid';

// Font Options
const FONT_OPTIONS = [
    { name: '现代无衬线 (Inter)', value: '"Inter", sans-serif' },
    { name: '优雅衬线 (Playfair)', value: '"Playfair Display", serif' },
    { name: '工业风格 (Oswald)', value: '"Oswald", sans-serif' },
    { name: '代码等宽 (Mono)', value: '"Roboto Mono", monospace' },
    { name: '手写艺术 (Script)', value: '"Dancing Script", cursive' },
];

export const CollageStudio: React.FC<CollageStudioProps> = ({ photos }) => {
  const [selectedIds, setSelectedIds] = usePersistentState<string[]>('collage.selectedIds', []);
  const [layoutMode, setLayoutMode] = usePersistentState<LayoutMode>('collage.layoutMode', 'vertical');
  
  // Appearance
  const [spacing, setSpacing] = usePersistentState('collage.spacing', 20);
  const [padding, setPadding] = usePersistentState('collage.padding', 40);
  const [bgColor, setBgColor] = usePersistentState('collage.bgColor', '#ffffff');
  const [roundness, setRoundness] = usePersistentState('collage.roundness', 0);

  // Size & Ratio
  const [aspectRatio, setAspectRatio] = usePersistentState<number | 'original'>('collage.aspectRatio', 'original');
  const [imageScale, setImageScale] = usePersistentState('collage.imageScale', 1);

  // Text State
  const [showText, setShowText] = usePersistentState('collage.showText', false);
  const [textContent, setTextContent] = usePersistentState('collage.textContent', "My Collection");
  const [textFont, setTextFont] = usePersistentState('collage.textFont', FONT_OPTIONS[0].value);
  const [textColor, setTextColor] = usePersistentState('collage.textColor', '#1a1a1a');
  const [textScale, setTextScale] = usePersistentState('collage.textScale', 1);
  const [textOffset, setTextOffset] = usePersistentState('collage.textOffset', { x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Toggle selection (maintain order)
  const handleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(prev => prev.filter(i => i !== id));
    } else {
      setSelectedIds(prev => [...prev, id]);
    }
  };

  // Move image order
  const moveImage = (index: number, direction: 'up' | 'down') => {
      const newOrder = [...selectedIds];
      if (direction === 'up' && index > 0) {
          [newOrder[index], newOrder[index - 1]] = [newOrder[index - 1], newOrder[index]];
      } else if (direction === 'down' && index < newOrder.length - 1) {
          [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
      }
      setSelectedIds(newOrder);
  };

  const handleResetTextLayout = () => {
    setTextScale(1);
    setTextOffset({ x: 0, y: 0 });
  };

  // Helper to draw image with object-fit: cover logic and zoom
  const drawImageCover = (
    ctx: CanvasRenderingContext2D, 
    img: HTMLImageElement, 
    x: number, 
    y: number, 
    w: number, 
    h: number, 
    scale: number
  ) => {
    const renderRatio = w / h;
    const imgRatio = img.width / img.height;
    
    let sx, sy, sw, sh;

    // Calculate crop rect (cover strategy)
    if (imgRatio > renderRatio) {
        // Image is wider than target: crop width
        sh = img.height;
        sw = sh * renderRatio;
        sx = (img.width - sw) / 2;
        sy = 0;
    } else {
        // Image is taller than target: crop height
        sw = img.width;
        sh = sw / renderRatio;
        sx = 0;
        sy = (img.height - sh) / 2;
    }

    // Apply Zoom (Center based)
    // Scale 1.0 = fit cover. Scale > 1.0 = zoom in.
    const zSw = sw / scale;
    const zSh = sh / scale;
    const zSx = sx + (sw - zSw) / 2;
    const zSy = sy + (sh - zSh) / 2;

    ctx.drawImage(img, zSx, zSy, zSw, zSh, x, y, w, h);
  };

  const draw = useCallback(async () => {
    if (!canvasRef.current || selectedIds.length === 0) return;
    setIsDrawing(true);
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Load all images
    const loadedImages = await Promise.all(selectedIds.filter(id => photos.some(p => p.id === id)).map(id => {
        const p = photos.find(photo => photo.id === id);
        return new Promise<{img: HTMLImageElement, aspect: number}>((resolve, reject) => {
            if (!p) { reject(null); return; }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.src = p.url;
            img.onload = () => resolve({ img, aspect: img.width / img.height });
            img.onerror = () => reject(null);
        });
    }));

    if (loadedImages.length === 0) {
        setIsDrawing(false);
        return;
    }

    // 2. Calculate Dimensions based on Layout
    let finalWidth = 0;
    let finalHeight = 0;
    const items: { x: number, y: number, w: number, h: number, img: HTMLImageElement }[] = [];

    // Base Calculation Reference (use the first image or a standard size)
    const BASE_SIZE = 2000;

    if (layoutMode === 'vertical') {
        // Normalize all to BASE_SIZE width
        const itemWidth = BASE_SIZE;
        let currentY = padding;
        
        loadedImages.forEach(({ img, aspect }) => {
            let h;
            if (aspectRatio === 'original') {
                h = itemWidth / aspect;
            } else {
                h = itemWidth / aspectRatio;
            }

            items.push({
                x: padding,
                y: currentY,
                w: itemWidth,
                h: h,
                img: img
            });
            currentY += h + spacing;
        });

        finalWidth = itemWidth + (padding * 2);
        finalHeight = currentY - spacing + padding;

    } else if (layoutMode === 'horizontal') {
        // Fixed height
        const itemHeight = 1500;
        let currentX = padding;

        loadedImages.forEach(({ img, aspect }) => {
            let w;
            if (aspectRatio === 'original') {
                w = itemHeight * aspect;
            } else {
                w = itemHeight * aspectRatio;
            }

            items.push({
                x: currentX,
                y: padding,
                w: w,
                h: itemHeight,
                img: img
            });
            currentX += w + spacing;
        });

        finalHeight = itemHeight + (padding * 2);
        finalWidth = currentX - spacing + padding;

    } else if (layoutMode === 'grid') {
        // Simple 2 Column Grid
        const cols = 2;
        const itemWidth = (BASE_SIZE - spacing) / 2; // Split base width
        
        let currentX = padding;
        let currentY = padding;
        let rowMaxHeight = 0;

        loadedImages.forEach((data, index) => {
            const colIndex = index % cols;
            const { img, aspect } = data;
            
            let h;
            if (aspectRatio === 'original') {
                h = itemWidth / aspect;
            } else {
                h = itemWidth / aspectRatio;
            }

            if (colIndex === 0 && index !== 0) {
                // New Row
                currentX = padding;
                currentY += rowMaxHeight + spacing;
                rowMaxHeight = 0;
            }

            items.push({
                x: currentX,
                y: currentY,
                w: itemWidth,
                h: h,
                img: img
            });

            if (h > rowMaxHeight) rowMaxHeight = h;
            currentX += itemWidth + spacing;
        });

        finalWidth = BASE_SIZE + (padding * 2);
        
        // Calculate final height
        let maxY = 0;
        items.forEach(item => {
            if (item.y + item.h > maxY) maxY = item.y + item.h;
        });
        finalHeight = maxY + padding;
    }

    // 3. Draw
    canvas.width = finalWidth;
    canvas.height = finalHeight;

    // Fill Background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, finalWidth, finalHeight);

    // Draw Images
    items.forEach(item => {
        ctx.save();
        
        // Rounded Corners Logic
        if (roundness > 0) {
            ctx.beginPath();
            ctx.roundRect(item.x, item.y, item.w, item.h, roundness);
            ctx.clip();
        }

        drawImageCover(ctx, item.img, item.x, item.y, item.w, item.h, imageScale);
        ctx.restore();
    });

    // 4. Draw Text
    if (showText && textContent) {
        ctx.save();
        const baseFontSize = finalWidth * 0.05; // Base font size relative to canvas width
        const fontSize = baseFontSize * textScale;
        ctx.font = `bold ${fontSize}px ${textFont}`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const x = (finalWidth / 2) + textOffset.x;
        // Default to bottom padding area
        const y = (finalHeight - (padding / 2)) + textOffset.y; 
        
        ctx.fillText(textContent, x, y);
        ctx.restore();
    }

    setIsDrawing(false);

  }, [selectedIds, layoutMode, spacing, padding, bgColor, roundness, photos, aspectRatio, imageScale, showText, textContent, textFont, textColor, textScale, textOffset]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    try { await downloadCanvas(canvasRef.current, `collage-${layoutMode}-${Date.now()}.png`); }
    catch { alert('图片导出失败，请重试。'); }
  };

  if (photos.length === 0) {
    return (
       <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
           <Layout size={48} className="text-skin-muted mb-4" />
           <h2 className="text-2xl font-bold text-skin-text mb-2">作品库为空</h2>
           <p className="text-skin-muted">请先上传照片以制作拼图。</p>
       </div>
    );
 }

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-140px)] animate-fade-in gap-6">
       
       {/* Sidebar: Photo Picker */}
       <div className="w-full lg:w-64 flex-shrink-0 bg-skin-card rounded-xl border border-skin-border overflow-hidden flex flex-col">
         <div className="p-4 border-b border-skin-border">
            <h3 className="font-semibold text-skin-text flex items-center gap-2">
              <ImageIcon size={16} /> 选择素材
            </h3>
            <p className="text-xs text-skin-muted mt-1">按顺序点击选择 ({selectedIds.length})</p>
         </div>
         <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
           {photos.map(p => {
             const isSelected = selectedIds.includes(p.id);
             const index = selectedIds.indexOf(p.id) + 1;
             
             return (
                <button
                key={p.id}
                onClick={() => handleSelect(p.id)}
                className={`w-full relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${isSelected ? 'border-orange-500 opacity-100 ring-2 ring-orange-500/20' : 'border-transparent opacity-60 hover:opacity-100'}`}
                >
                <img src={p.url} className="w-full h-full object-cover" alt="" />
                {isSelected && (
                    <div className="absolute inset-0 bg-orange-500/20 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center font-bold shadow-lg">
                            {index}
                        </div>
                    </div>
                )}
                </button>
             );
           })}
         </div>
       </div>

       {/* Main: Canvas Preview */}
       <div className="flex-1 bg-skin-base rounded-xl border border-skin-border flex items-center justify-center p-8 relative overflow-hidden">
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#888_1px,transparent_1px)] [background-size:20px_20px]"></div>
            
            {selectedIds.length === 0 ? (
                <div className="text-center text-skin-muted opacity-50">
                    <Layout size={64} className="mx-auto mb-4" />
                    <p>请从左侧选择至少两张照片</p>
                </div>
            ) : (
                <div className="relative shadow-2xl max-w-full max-h-full overflow-auto custom-scrollbar flex justify-center">
                    <canvas 
                        ref={canvasRef} 
                        className="max-w-full max-h-[70vh] w-auto h-auto object-contain rounded-sm bg-white"
                    />
                </div>
            )}
       </div>

       {/* Right Sidebar: Controls */}
       <div className="w-full lg:w-80 flex-shrink-0 bg-skin-card rounded-xl border border-skin-border flex flex-col overflow-y-auto custom-scrollbar">
          
          <div className="p-4 border-b border-skin-border">
              <h3 className="font-bold text-skin-text flex items-center gap-2">
                  <Layout size={18} className="text-orange-500" /> 拼图设置
              </h3>
          </div>

          <div className="p-6 space-y-8">
              
              {/* Layout Mode */}
              <div>
                  <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4">拼接模式</h3>
                  <div className="grid grid-cols-3 gap-2">
                      <button
                        onClick={() => setLayoutMode('vertical')}
                        className={`py-3 rounded-lg border flex flex-col items-center justify-center gap-2 transition-all ${layoutMode === 'vertical' ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                      >
                          <AlignVerticalJustifyCenter size={20} className="rotate-90" />
                          <span className="text-xs font-medium">竖向长图</span>
                      </button>
                      <button
                        onClick={() => setLayoutMode('horizontal')}
                        className={`py-3 rounded-lg border flex flex-col items-center justify-center gap-2 transition-all ${layoutMode === 'horizontal' ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                      >
                          <AlignHorizontalJustifyCenter size={20} />
                          <span className="text-xs font-medium">横向平铺</span>
                      </button>
                      <button
                        onClick={() => setLayoutMode('grid')}
                        className={`py-3 rounded-lg border flex flex-col items-center justify-center gap-2 transition-all ${layoutMode === 'grid' ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                      >
                          <Grid2X2 size={20} />
                          <span className="text-xs font-medium">网格 (2列)</span>
                      </button>
                  </div>
              </div>

               {/* Size & Ratio Controls */}
               <div>
                  <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Scaling size={14} /> 尺寸与比例
                  </h3>

                  <div className="space-y-4">
                      {/* Aspect Ratio */}
                      <div>
                          <label className="text-xs text-skin-muted mb-2 block">单图比例</label>
                          <div className="grid grid-cols-5 gap-2">
                              <button 
                                onClick={() => setAspectRatio('original')}
                                className={`p-2 rounded border flex items-center justify-center ${aspectRatio === 'original' ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                                title="原图比例"
                              >
                                  <Maximize size={16} />
                              </button>
                              <button 
                                onClick={() => setAspectRatio(1)}
                                className={`p-2 rounded border flex items-center justify-center ${aspectRatio === 1 ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                                title="1:1 正方形"
                              >
                                  <Square size={16} />
                              </button>
                              <button 
                                onClick={() => setAspectRatio(3/4)}
                                className={`p-2 rounded border flex items-center justify-center ${aspectRatio === 3/4 ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                                title="3:4 竖构图"
                              >
                                  <RectangleVertical size={16} />
                              </button>
                              <button 
                                onClick={() => setAspectRatio(4/3)}
                                className={`p-2 rounded border flex items-center justify-center ${aspectRatio === 4/3 ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                                title="4:3 横构图"
                              >
                                  <RectangleHorizontal size={16} />
                              </button>
                              <button 
                                onClick={() => setAspectRatio(16/9)}
                                className={`p-2 rounded border flex items-center justify-center ${aspectRatio === 16/9 ? 'bg-orange-500 text-white border-orange-500' : 'bg-skin-element text-skin-muted border-skin-border'}`}
                                title="16:9 电影感"
                              >
                                  <span className="text-[10px] font-bold">16:9</span>
                              </button>
                          </div>
                      </div>

                      {/* Image Zoom Scale */}
                      <div>
                          <div className="flex justify-between mb-1">
                              <label className="text-xs text-skin-muted">图片缩放 (Zoom)</label>
                              <span className="text-xs text-skin-muted">{Math.round(imageScale * 100)}%</span>
                          </div>
                          <input 
                            type="range" min="1" max="3" step="0.1"
                            value={imageScale}
                            onChange={(e) => setImageScale(parseFloat(e.target.value))}
                            className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                          />
                      </div>
                  </div>
               </div>

              {/* Order Management */}
              {selectedIds.length > 0 && (
                  <div>
                      <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4">排序调整</h3>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                          {selectedIds.map((id, idx) => {
                              const photo = photos.find(p => p.id === id);
                              if (!photo) return null;
                              return (
                                  <div key={id} className="flex items-center gap-2 bg-skin-element p-2 rounded-lg border border-skin-border">
                                      <span className="text-xs font-bold text-skin-muted w-4">{idx + 1}</span>
                                      <img src={photo.url} className="w-8 h-8 object-cover rounded" alt="" />
                                      <span className="text-xs text-skin-text truncate flex-1">{photo.title}</span>
                                      <div className="flex gap-1">
                                          <button 
                                            onClick={() => moveImage(idx, 'up')}
                                            disabled={idx === 0}
                                            className="p-1 hover:bg-skin-card rounded disabled:opacity-30"
                                          >
                                              <ArrowUp size={12} />
                                          </button>
                                          <button 
                                            onClick={() => moveImage(idx, 'down')}
                                            disabled={idx === selectedIds.length - 1}
                                            className="p-1 hover:bg-skin-card rounded disabled:opacity-30"
                                          >
                                              <ArrowDown size={12} />
                                          </button>
                                          <button 
                                            onClick={() => handleSelect(id)}
                                            className="p-1 hover:text-rose-500 rounded"
                                          >
                                              <X size={12} />
                                          </button>
                                      </div>
                                  </div>
                              )
                          })}
                      </div>
                  </div>
              )}

              {/* Text Editor */}
              <div>
                  <div className="flex items-center justify-between mb-4">
                        <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider flex items-center gap-2">
                            <Type size={14} /> 文字编辑
                        </h3>
                        <div className="flex items-center gap-2">
                            {showText && (
                                <button 
                                    onClick={handleResetTextLayout}
                                    className="text-[10px] text-skin-muted hover:text-orange-500 transition-colors flex items-center gap-1"
                                >
                                    <RotateCcw size={10} /> 重置
                                </button>
                            )}
                            <button
                                onClick={() => setShowText(!showText)}
                                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${showText ? 'bg-orange-500' : 'bg-skin-element border border-skin-border'}`}
                            >
                                <span className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${showText ? 'translate-x-5' : 'translate-x-1'}`} />
                            </button>
                        </div>
                  </div>
                  
                  {showText && (
                      <div className="space-y-4 animate-fade-in">
                          {/* Text Content */}
                          <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border">
                                <label className="text-xs text-skin-muted block mb-2">内容</label>
                                <input 
                                    type="text" 
                                    value={textContent}
                                    onChange={(e) => setTextContent(e.target.value)}
                                    className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm"
                                    placeholder="输入文字..."
                                />
                          </div>

                          {/* Font & Color */}
                          <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs text-skin-muted block mb-2">字体</label>
                                    <select 
                                        value={textFont}
                                        onChange={(e) => setTextFont(e.target.value)}
                                        className="w-full bg-skin-element/30 border border-skin-border rounded-lg px-2 py-2 text-xs text-skin-muted focus:outline-none focus:border-orange-500 cursor-pointer"
                                    >
                                        {FONT_OPTIONS.map(font => (
                                            <option key={font.name} value={font.value}>{font.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs text-skin-muted block mb-2">颜色</label>
                                    <div className="flex gap-2 items-center h-[34px]">
                                        <input 
                                            type="color" 
                                            value={textColor}
                                            onChange={(e) => setTextColor(e.target.value)}
                                            className="w-8 h-8 p-0 border-0 rounded-full overflow-hidden cursor-pointer"
                                        />
                                        <span className="text-xs font-mono text-skin-muted">{textColor}</span>
                                    </div>
                                </div>
                          </div>

                          {/* Size & Position */}
                          <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-4">
                                {/* Size */}
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-xs text-skin-muted flex items-center gap-1"><ZoomIn size={10} /> 大小</label>
                                        <span className="text-[10px] text-skin-muted">{Math.round(textScale * 100)}%</span>
                                    </div>
                                    <input 
                                        type="range" min="0.5" max="3.0" step="0.1" 
                                        value={textScale}
                                        onChange={(e) => setTextScale(parseFloat(e.target.value))}
                                        className="w-full accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                                
                                {/* Position */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-xs text-skin-muted flex items-center gap-1"><MousePointer2 size={10} className="rotate-[-45deg]" /> 水平</label>
                                        </div>
                                        <input 
                                            type="range" min="-1000" max="1000" step="10" 
                                            value={textOffset.x}
                                            onChange={(e) => setTextOffset(prev => ({ ...prev, x: parseInt(e.target.value) }))}
                                            className="w-full accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                        />
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-xs text-skin-muted flex items-center gap-1"><MousePointer2 size={10} className="rotate-[45deg]" /> 垂直</label>
                                        </div>
                                        <input 
                                            type="range" min="-1000" max="1000" step="10" 
                                            value={textOffset.y}
                                            onChange={(e) => setTextOffset(prev => ({ ...prev, y: parseInt(e.target.value) }))}
                                            className="w-full accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                        />
                                    </div>
                                </div>
                          </div>
                      </div>
                  )}
              </div>

              {/* Appearance */}
              <div>
                  <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Palette size={14} /> 外观样式
                  </h3>
                  
                  <div className="space-y-4">
                      {/* Spacing */}
                      <div>
                          <div className="flex justify-between mb-1">
                              <label className="text-xs text-skin-muted">间距 (Spacing)</label>
                              <span className="text-xs text-skin-muted">{spacing}px</span>
                          </div>
                          <input 
                            type="range" min="0" max="100" step="5"
                            value={spacing}
                            onChange={(e) => setSpacing(parseInt(e.target.value))}
                            className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                          />
                      </div>

                      {/* Padding */}
                      <div>
                          <div className="flex justify-between mb-1">
                              <label className="text-xs text-skin-muted">边距 (Padding)</label>
                              <span className="text-xs text-skin-muted">{padding}px</span>
                          </div>
                          <input 
                            type="range" min="0" max="200" step="10"
                            value={padding}
                            onChange={(e) => setPadding(parseInt(e.target.value))}
                            className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                          />
                      </div>

                      {/* Roundness */}
                      <div>
                          <div className="flex justify-between mb-1">
                              <label className="text-xs text-skin-muted">圆角 (Corner)</label>
                              <span className="text-xs text-skin-muted">{roundness}px</span>
                          </div>
                          <input 
                            type="range" min="0" max="100" step="5"
                            value={roundness}
                            onChange={(e) => setRoundness(parseInt(e.target.value))}
                            className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                          />
                      </div>

                      {/* Background Color */}
                      <div>
                          <label className="text-xs text-skin-muted block mb-2">背景颜色</label>
                          <div className="flex gap-2">
                              {['#ffffff', '#000000', '#f5f5f4', '#1c1917', '#e5e5e5'].map(color => (
                                  <button
                                    key={color}
                                    onClick={() => setBgColor(color)}
                                    className={`w-8 h-8 rounded-full border border-skin-border transition-transform hover:scale-110 ${bgColor === color ? 'ring-2 ring-orange-500' : ''}`}
                                    style={{ backgroundColor: color }}
                                  />
                              ))}
                              <input 
                                type="color" 
                                value={bgColor}
                                onChange={(e) => setBgColor(e.target.value)}
                                className="w-8 h-8 p-0 border-0 rounded-full overflow-hidden cursor-pointer"
                              />
                          </div>
                      </div>
                  </div>
              </div>

              {/* Action */}
              <div className="pt-4 border-t border-skin-border">
                  <button
                    onClick={handleDownload}
                    disabled={selectedIds.length === 0}
                    className="w-full flex items-center justify-center gap-2 bg-skin-text text-skin-base font-bold py-3 rounded-xl hover:opacity-90 transition-opacity active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                      <Download size={18} />
                      导出拼图
                  </button>
              </div>

          </div>
       </div>
    </div>
  );
};