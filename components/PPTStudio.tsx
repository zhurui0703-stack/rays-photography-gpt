import { downloadCanvas } from '../services/downloadCanvas';
import { usePersistentState, hasSavedState } from '../services/usePersistentState';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Photo } from '../types';
import { Presentation, Download, Type, LayoutTemplate, Image as ImageIcon, Check, Move, ZoomIn, RotateCcw, ArrowLeftRight, ArrowUpDown, MousePointer2, Scaling, Palette, Droplet, BoxSelect, Sparkles } from 'lucide-react';

interface PPTStudioProps {
  photos: Photo[];
}

type SlideLayout = 'cover' | 'split-left' | 'split-right' | 'header' | 'caption-bottom';

// Font Options
const FONT_OPTIONS = [
    { name: '现代无衬线 (Inter)', value: '"Inter", sans-serif' },
    { name: '优雅衬线 (Playfair)', value: '"Playfair Display", serif' },
    { name: '工业风格 (Oswald)', value: '"Oswald", sans-serif' },
    { name: '代码等宽 (Mono)', value: '"Roboto Mono", monospace' },
];

// Gradient Presets
const GRADIENTS = [
    { id: 'warm', name: '暖阳', colors: ['#f6d365', '#fda085'] },
    { id: 'cool', name: '清凉', colors: ['#a18cd1', '#fbc2eb'] },
    { id: 'ocean', name: '深海', colors: ['#30cfd0', '#330867'] },
    { id: 'forest', name: '森林', colors: ['#134e5e', '#71b280'] },
    { id: 'night', name: '极夜', colors: ['#0f2027', '#2c5364'] },
    { id: 'candy', name: '糖果', colors: ['#ff9a9e', '#fecfef'] },
    { id: 'sunset', name: '日落', colors: ['#43cea2', '#185a9d'] },
    { id: 'luxury', name: '奢华', colors: ['#Ece9E6', '#FFFFFF'] },
];

// Solid Color Presets
const SOLID_COLORS = ['#ffffff', '#000000', '#f5f5f5', '#1a1a1a', '#1c1917', '#fdf2f8', '#ecfeff', '#fffbeb'];

export const PPTStudio: React.FC<PPTStudioProps> = ({ photos }) => {
  const [selectedId, setSelectedId] = usePersistentState<string | null>('slides.selectedId', photos.length > 0 ? photos[0].id : null);
  
  // Slide State
  const [layout, setLayout] = usePersistentState<SlideLayout>('slides.layout', 'split-right');
  const [layoutRatio, setLayoutRatio] = usePersistentState('slides.layoutRatio', 0.5); // Image proportion
  
  // Background State
  const [bgMode, setBgMode] = usePersistentState<'solid' | 'gradient'>('slides.bgMode', 'solid');
  const [bgColor, setBgColor] = usePersistentState('slides.bgColor', '#ffffff');
  const [bgGradientId, setBgGradientId] = usePersistentState('slides.bgGradientId', GRADIENTS[0].id);
  
  // Text State
  const [textColor, setTextColor] = usePersistentState('slides.textColor', '#1a1a1a');
  const [textScale, setTextScale] = usePersistentState('slides.textScale', 1);
  const [textOffset, setTextOffset] = usePersistentState('slides.textOffset', { x: 0, y: 0 });
  const [heading, setHeading] = usePersistentState('slides.heading', '');
  const [bodyText, setBodyText] = usePersistentState('slides.bodyText', '');
  const [footer, setFooter] = usePersistentState('slides.footer', "RAY's Photography Portfolio");

  // Font State
  const [headingFont, setHeadingFont] = usePersistentState('slides.headingFont', FONT_OPTIONS[0].value);
  const [bodyFont, setBodyFont] = usePersistentState('slides.bodyFont', FONT_OPTIONS[0].value);
  const [footerFont, setFooterFont] = usePersistentState('slides.footerFont', FONT_OPTIONS[0].value);
  
  // Text Effects State
  const [enableShadow, setEnableShadow] = usePersistentState('slides.enableShadow', false);
  const [shadowBlur, setShadowBlur] = usePersistentState('slides.shadowBlur', 10);
  const [enableStroke, setEnableStroke] = usePersistentState('slides.enableStroke', false);
  const [strokeWidth, setStrokeWidth] = usePersistentState('slides.strokeWidth', 2);
  const [strokeColor, setStrokeColor] = usePersistentState('slides.strokeColor', '#ffffff');

  // Crop/Transform/Style State
  const [zoom, setZoom] = usePersistentState('slides.zoom', 1);
  const [pan, setPan] = usePersistentState('slides.pan', { x: 0, y: 0 });
  const [roundness, setRoundness] = usePersistentState('slides.roundness', 0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const selectedPhoto = photos.find(p => p.id === selectedId);

  const previousPhotoId = useRef(hasSavedState('slides.heading') ? selectedId : null);
  const previousLayout = useRef<string | null>(hasSavedState('slides.heading') ? layout : null);

  // Reset layout settings when layout changes
  useEffect(() => {
    if (previousLayout.current === (layout)) return;
    previousLayout.current = layout;
      switch (layout) {
          case 'split-left':
          case 'split-right':
              setLayoutRatio(0.5);
              break;
          case 'header':
              setLayoutRatio(0.35);
              break;
          case 'caption-bottom':
              setLayoutRatio(0.8);
              break;
          default:
              setLayoutRatio(1);
      }
      setTextScale(1);
      setTextOffset({ x: 0, y: 0 });
  }, [layout]);

  // Auto-fill text and load image
  useEffect(() => {
    if (selectedPhoto) {
        if (previousPhotoId.current !== selectedId) {
        setHeading(selectedPhoto.title);
        setBodyText(selectedPhoto.description || "• 摄影作品展示\n• 捕捉光影瞬间\n• 艺术与技术的结合");
        
        // Reset crop
        setZoom(1);
        setPan({ x: 0, y: 0 });

        setSelectedId(selectedId);
        previousPhotoId.current = selectedId;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = selectedPhoto.url;
        img.onload = () => {
            imageRef.current = img;
            draw();
        };
    }
  }, [selectedId, selectedPhoto?.url]);

  // Helper to wrap text with stroke support
  const wrapText = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, stroke: boolean) => {
      const lines = text.split('\n');
      let currentY = y;

      lines.forEach(line => {
          const words = line.split(' ');
          let currentLine = '';

          for (let n = 0; n < words.length; n++) {
              const testLine = currentLine + words[n] + ' ';
              const metrics = ctx.measureText(testLine);
              const testWidth = metrics.width;
              if (testWidth > maxWidth && n > 0) {
                  if (stroke) {
                      ctx.strokeText(currentLine, x, currentY);
                  }
                  ctx.fillText(currentLine, x, currentY);
                  currentLine = words[n] + ' ';
                  currentY += lineHeight;
              } else {
                  currentLine = testLine;
              }
          }
          if (stroke) {
              ctx.strokeText(currentLine, x, currentY);
          }
          ctx.fillText(currentLine, x, currentY);
          currentY += lineHeight; 
      });
  };

  const drawImageWithTransform = (ctx: CanvasRenderingContext2D, targetX: number, targetY: number, targetW: number, targetH: number) => {
    const img = imageRef.current;
    if (!img) return;

    ctx.save();
    
    // Clip to target area with Roundness
    ctx.beginPath();
    if (roundness > 0) {
        ctx.roundRect(targetX, targetY, targetW, targetH, roundness);
    } else {
        ctx.rect(targetX, targetY, targetW, targetH);
    }
    ctx.clip();

    // Calculate scaling to fill the target area (Cover mode)
    const imgRatio = img.width / img.height;
    const targetRatio = targetW / targetH;
    
    let renderW, renderH;

    if (imgRatio > targetRatio) {
        renderH = targetH;
        renderW = targetH * imgRatio;
    } else {
        renderW = targetW;
        renderH = targetW / imgRatio;
    }

    // Apply Zoom
    renderW *= zoom;
    renderH *= zoom;

    // Center Image
    const centerX = targetX + targetW / 2;
    const centerY = targetY + targetH / 2;
    
    // Apply Pan
    const drawX = centerX - renderW / 2 + pan.x;
    const drawY = centerY - renderH / 2 + pan.y;

    ctx.drawImage(img, drawX, drawY, renderW, renderH);

    ctx.restore();
  };

  const draw = useCallback(async () => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Set 16:9 Resolution (Full HD)
    canvas.width = 1920;
    canvas.height = 1080;

    const accent = '#f97316'; // Orange-500

    // Fill Background
    if (bgMode === 'solid') {
        ctx.fillStyle = bgColor;
    } else {
        const gradientData = GRADIENTS.find(g => g.id === bgGradientId) || GRADIENTS[0];
        const grd = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grd.addColorStop(0, gradientData.colors[0]);
        grd.addColorStop(1, gradientData.colors[1]);
        ctx.fillStyle = grd;
    }
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Layout Logic
    if (layout === 'cover') {
        // Draw Image Cover (Full Canvas)
        drawImageWithTransform(ctx, 0, 0, canvas.width, canvas.height);

        // Overlay
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Text Center
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        
        // Apply Scale & Offset
        const headingSize = 120 * textScale;
        const bodySize = 40 * textScale;
        const lineHeight = 60 * textScale;

        const centerX = (canvas.width / 2) + textOffset.x;
        const centerY = (canvas.height / 2) + textOffset.y;

        // Effects setup
        if (enableShadow) {
            ctx.shadowColor = "rgba(0,0,0,0.6)";
            ctx.shadowBlur = shadowBlur;
            ctx.shadowOffsetX = shadowBlur / 3;
            ctx.shadowOffsetY = shadowBlur / 3;
        }

        ctx.font = `bold ${headingSize}px ${headingFont}`;
        if (enableStroke) {
            ctx.lineWidth = strokeWidth * textScale;
            ctx.strokeStyle = strokeColor;
            ctx.lineJoin = 'round';
            // Disable shadow for stroke to avoid mess
            const s = ctx.shadowColor;
            ctx.shadowColor = 'transparent';
            ctx.strokeText(heading, centerX, centerY - 20);
            ctx.shadowColor = s;
        }
        ctx.fillText(heading, centerX, centerY - 20);
        
        ctx.fillStyle = '#cccccc';
        ctx.font = `${bodySize}px ${bodyFont}`;
        
        // Reset stroke logic for body or keep it same? Assume same
        wrapText(ctx, bodyText, centerX, centerY + 80, 1400, lineHeight, enableStroke);

    } else if (layout === 'split-left') {
        const splitX = canvas.width * layoutRatio;
        
        drawImageWithTransform(ctx, 0, 0, splitX, canvas.height);

        // Text Area
        const padding = 100;
        const textX = splitX + padding + textOffset.x;
        const textY = 200 + textOffset.y;
        const textAreaWidth = canvas.width - splitX - (padding * 2);

        // Apply Scale
        const headingSize = 80 * textScale;
        const bodySize = 36 * textScale;
        const lineHeight = 55 * textScale;

        if (textAreaWidth > 100) {
            ctx.textAlign = 'left';
            ctx.fillStyle = textColor;
            ctx.font = `bold ${headingSize}px ${headingFont}`;

            if (enableShadow) {
                ctx.shadowColor = "rgba(0,0,0,0.3)";
                ctx.shadowBlur = shadowBlur;
                ctx.shadowOffsetX = shadowBlur / 3;
                ctx.shadowOffsetY = shadowBlur / 3;
            }

            if (enableStroke) {
                ctx.lineWidth = strokeWidth * textScale;
                ctx.strokeStyle = strokeColor;
                ctx.lineJoin = 'round';
                const s = ctx.shadowColor;
                ctx.shadowColor = 'transparent';
                ctx.strokeText(heading, textX, textY);
                ctx.shadowColor = s;
            }
            ctx.fillText(heading, textX, textY);

            ctx.shadowColor = 'transparent'; // Reset shadow for accent bar
            ctx.fillStyle = accent;
            ctx.fillRect(textX, textY + (40 * textScale), 150 * textScale, 6 * textScale);

            // Restore shadow for body if enabled
            if (enableShadow) {
                 ctx.shadowColor = "rgba(0,0,0,0.3)";
            }

            ctx.fillStyle = textColor;
            ctx.globalAlpha = 0.8;
            ctx.font = `${bodySize}px ${bodyFont}`;
            wrapText(ctx, bodyText, textX, textY + (140 * textScale), textAreaWidth, lineHeight, enableStroke);
            ctx.globalAlpha = 1.0;
        }

    } else if (layout === 'split-right') {
         const imageWidth = canvas.width * layoutRatio;
         const splitX = canvas.width - imageWidth;
        
         drawImageWithTransform(ctx, splitX, 0, imageWidth, canvas.height);
 
         // Text Area
         const padding = 120;
         const textX = padding + textOffset.x;
         const textY = 200 + textOffset.y;
         const textAreaWidth = splitX - (padding * 2);
 
         const headingSize = 80 * textScale;
         const bodySize = 36 * textScale;
         const lineHeight = 55 * textScale;

         if (textAreaWidth > 100) {
            ctx.textAlign = 'left';
            ctx.fillStyle = textColor;
            ctx.font = `bold ${headingSize}px ${headingFont}`;

            if (enableShadow) {
                ctx.shadowColor = "rgba(0,0,0,0.3)";
                ctx.shadowBlur = shadowBlur;
                ctx.shadowOffsetX = shadowBlur / 3;
                ctx.shadowOffsetY = shadowBlur / 3;
            }
            if (enableStroke) {
                ctx.lineWidth = strokeWidth * textScale;
                ctx.strokeStyle = strokeColor;
                ctx.lineJoin = 'round';
                const s = ctx.shadowColor;
                ctx.shadowColor = 'transparent';
                ctx.strokeText(heading, textX, textY);
                ctx.shadowColor = s;
            }
            ctx.fillText(heading, textX, textY);
    
            ctx.shadowColor = 'transparent';
            ctx.fillStyle = accent;
            ctx.fillRect(textX, textY + (40 * textScale), 150 * textScale, 6 * textScale);
    
            if (enableShadow) ctx.shadowColor = "rgba(0,0,0,0.3)";

            ctx.fillStyle = textColor;
            ctx.globalAlpha = 0.8;
            ctx.font = `${bodySize}px ${bodyFont}`;
            wrapText(ctx, bodyText, textX, textY + (140 * textScale), textAreaWidth, lineHeight, enableStroke);
            ctx.globalAlpha = 1.0;
         }

    } else if (layout === 'header') {
        const headerHeight = canvas.height * layoutRatio;

        drawImageWithTransform(ctx, 0, 0, canvas.width, headerHeight);

        // Text
        const textX = 150 + textOffset.x;
        const textY = headerHeight + 120 + textOffset.y;
        
        const headingSize = 72 * textScale;
        const bodySize = 36 * textScale;
        const lineHeight = 55 * textScale;

        ctx.textAlign = 'left';
        ctx.fillStyle = textColor;
        ctx.font = `bold ${headingSize}px ${headingFont}`;

        if (enableShadow) {
            ctx.shadowColor = "rgba(0,0,0,0.3)";
            ctx.shadowBlur = shadowBlur;
            ctx.shadowOffsetX = shadowBlur / 3;
            ctx.shadowOffsetY = shadowBlur / 3;
        }
        if (enableStroke) {
            ctx.lineWidth = strokeWidth * textScale;
            ctx.strokeStyle = strokeColor;
            ctx.lineJoin = 'round';
            const s = ctx.shadowColor;
            ctx.shadowColor = 'transparent';
            ctx.strokeText(heading, textX, textY);
            ctx.shadowColor = s;
        }
        ctx.fillText(heading, textX, textY);

        ctx.globalAlpha = 0.8;
        ctx.font = `${bodySize}px ${bodyFont}`;
        wrapText(ctx, bodyText, textX, textY + (100 * textScale), canvas.width - 300, lineHeight, enableStroke);
        ctx.globalAlpha = 1.0;

    } else if (layout === 'caption-bottom') {
        const imageH = canvas.height * layoutRatio;

        drawImageWithTransform(ctx, 0, 0, canvas.width, imageH);
        
        const textMarginTop = (canvas.height - imageH) * 0.3;
        
        const headingSize = 48 * textScale;
        const bodySize = 32 * textScale;

        const headingX = 100 + textOffset.x;
        const bodyX = 600 + textOffset.x;
        const textY = imageH + textMarginTop + textOffset.y;

        ctx.textAlign = 'left';
        ctx.fillStyle = textColor;
        
        if (enableShadow) {
            ctx.shadowColor = "rgba(0,0,0,0.3)";
            ctx.shadowBlur = shadowBlur;
            ctx.shadowOffsetX = shadowBlur / 3;
            ctx.shadowOffsetY = shadowBlur / 3;
        }

        ctx.font = `bold ${headingSize}px ${headingFont}`;
        if (enableStroke) {
            ctx.lineWidth = strokeWidth * textScale;
            ctx.strokeStyle = strokeColor;
            ctx.lineJoin = 'round';
            const s = ctx.shadowColor;
            ctx.shadowColor = 'transparent';
            ctx.strokeText(heading, headingX, textY);
            ctx.shadowColor = s;
        }
        ctx.fillText(heading, headingX, textY);

        ctx.globalAlpha = 0.8;
        ctx.font = `${bodySize}px ${bodyFont}`;
        
        const bText = bodyText.replace(/\n/g, '  •  ').substring(0, 80);
        if (enableStroke) {
             const s = ctx.shadowColor;
             ctx.shadowColor = 'transparent';
             ctx.strokeText(bText, bodyX, textY);
             ctx.shadowColor = s;
        }
        ctx.fillText(bText, bodyX, textY);
        ctx.globalAlpha = 1.0;
    }

    // Common Footer
    if (layout !== 'cover') {
        ctx.shadowColor = 'transparent'; // Reset shadow for footer
        ctx.fillStyle = textColor;
        ctx.globalAlpha = 0.5;
        ctx.font = `24px ${footerFont}`;
        ctx.textAlign = 'right';
        ctx.fillText(footer + '  |  01', canvas.width - 80, canvas.height - 50);
        ctx.globalAlpha = 1.0;
    }

  }, [selectedPhoto, layout, bgMode, bgColor, bgGradientId, textColor, heading, bodyText, footer, headingFont, bodyFont, footerFont, zoom, pan, layoutRatio, textScale, textOffset, roundness, enableShadow, shadowBlur, enableStroke, strokeWidth, strokeColor]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    try { await downloadCanvas(canvasRef.current, `slide-${heading.replace(/\s+/g, '-').toLowerCase()}.png`); }
    catch { alert('图片导出失败，请重试。'); }
  };

  const handleResetTransform = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRoundness(0);
  };
  
  const handleResetTextLayout = () => {
      setTextScale(1);
      setTextOffset({ x: 0, y: 0 });
  };

  // Drag Logic
  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    
    // Multiplier for responsive feel
    const multiplier = 2; 

    setPan(prev => ({ x: prev.x + dx * multiplier, y: prev.y + dy * multiplier }));
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  if (photos.length === 0) {
    return (
       <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
           <Presentation size={48} className="text-skin-muted mb-4" />
           <h2 className="text-2xl font-bold text-skin-text mb-2">作品库为空</h2>
           <p className="text-skin-muted">请先上传照片以制作 PPT。</p>
       </div>
    );
 }

  const isVerticalLayout = layout === 'header' || layout === 'caption-bottom';
  const isHorizontalLayout = layout === 'split-left' || layout === 'split-right';
  const showRatioControl = isVerticalLayout || isHorizontalLayout;

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-140px)] animate-fade-in gap-6">
       {/* Sidebar: Photo Picker */}
       <div className="w-full lg:w-64 flex-shrink-0 bg-skin-card rounded-xl border border-skin-border overflow-hidden flex flex-col">
         <div className="p-4 border-b border-skin-border">
            <h3 className="font-semibold text-skin-text flex items-center gap-2">
              <ImageIcon size={16} /> 选择素材
            </h3>
         </div>
         <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
           {photos.map(p => (
             <button
               key={p.id}
               onClick={() => setSelectedId(p.id)}
               className={`w-full relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${selectedId === p.id ? 'border-orange-500 opacity-100' : 'border-transparent opacity-60 hover:opacity-100'}`}
             >
               <img src={p.url} className="w-full h-full object-cover" alt="" />
               {selectedId === p.id && (
                   <div className="absolute inset-0 bg-orange-500/20 flex items-center justify-center">
                       <Check className="text-white drop-shadow-md" />
                   </div>
               )}
             </button>
           ))}
         </div>
       </div>

       {/* Main: Canvas Preview */}
       <div className="flex-1 bg-skin-base rounded-xl border border-skin-border flex items-center justify-center p-8 relative overflow-hidden select-none">
            {/* Checkerboard background */}
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#888_1px,transparent_1px)] [background-size:20px_20px]"></div>
            
            <div 
                className="relative shadow-2xl max-w-full cursor-move active:cursor-grabbing"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
            >
                <canvas 
                    ref={canvasRef} 
                    className="max-w-full max-h-[70vh] w-auto h-auto object-contain rounded-md shadow-black/50"
                    style={{ aspectRatio: '16/9' }}
                />
                 {/* Hint Overlay */}
                 <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/50 backdrop-blur-sm text-white text-xs px-3 py-1 rounded-full pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
                    拖拽画布调整构图
                 </div>
            </div>
       </div>

       {/* Right Sidebar: Controls */}
       <div className="w-full lg:w-80 flex-shrink-0 bg-skin-card rounded-xl border border-skin-border flex flex-col overflow-y-auto custom-scrollbar">
          
          <div className="p-4 border-b border-skin-border">
              <h3 className="font-bold text-skin-text flex items-center gap-2">
                  <Presentation size={18} className="text-orange-500" /> 幻灯片设计
              </h3>
          </div>

          <div className="p-6 space-y-8">

             {/* Crop / Zoom / Pan */}
             <div>
                <div className="flex items-center justify-between mb-4">
                     <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider flex items-center gap-2">
                        <Move size={14} /> 图片尺寸与位置
                     </h3>
                     <button 
                        onClick={handleResetTransform}
                        className="text-skin-muted hover:text-orange-500 transition-colors p-1"
                        title="重置构图"
                     >
                         <RotateCcw size={14} />
                     </button>
                </div>
                
                {/* Zoom */}
                <div className="flex items-center gap-3">
                    <Scaling size={16} className="text-skin-muted" />
                    <input 
                    type="range" 
                    min="0.1" 
                    max="3" 
                    step="0.01" 
                    value={zoom}
                    onChange={(e) => setZoom(parseFloat(e.target.value))}
                    className="flex-1 accent-orange-500 h-1.5 bg-skin-element rounded-lg appearance-none cursor-pointer"
                    />
                    <span className="text-xs text-skin-muted w-8 text-right">{Math.round(zoom * 100)}%</span>
                </div>

                {/* Pan Controls */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-xs text-skin-muted flex items-center gap-1">水平位移</label>
                             <span className="text-[10px] text-skin-muted">{Math.round(pan.x)}</span>
                        </div>
                        <input 
                            type="range" 
                            min="-600" 
                            max="600" 
                            step="10" 
                            value={pan.x}
                            onChange={(e) => setPan(prev => ({ ...prev, x: parseInt(e.target.value) }))}
                            className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-xs text-skin-muted flex items-center gap-1">垂直位移</label>
                             <span className="text-[10px] text-skin-muted">{Math.round(pan.y)}</span>
                        </div>
                        <input 
                            type="range" 
                            min="-600" 
                            max="600" 
                            step="10" 
                            value={pan.y}
                            onChange={(e) => setPan(prev => ({ ...prev, y: parseInt(e.target.value) }))}
                            className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                        />
                    </div>
                </div>
                
                {/* Roundness Control */}
                <div className="mt-4">
                    <div className="flex items-center justify-between mb-1">
                        <label className="text-xs text-skin-muted flex items-center gap-1">
                            <BoxSelect size={12} className="text-skin-muted" /> 图片圆角
                        </label>
                        <span className="text-[10px] text-skin-muted">{roundness}px</span>
                    </div>
                    <input 
                        type="range" 
                        min="0" 
                        max="100" 
                        step="1" 
                        value={roundness}
                        onChange={(e) => setRoundness(parseInt(e.target.value))}
                        className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                    />
                </div>
                
                <p className="text-[10px] text-skin-muted mt-2 text-center">提示：可缩小图片留白，或拖拽图片调整位置</p>
            </div>
              
              {/* Layouts */}
              <div>
                  <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                      <LayoutTemplate size={14} /> 布局模板
                  </h3>
                  <div className="grid grid-cols-2 gap-3 mb-4">
                      {(['cover', 'split-left', 'split-right', 'header', 'caption-bottom'] as SlideLayout[]).map(t => (
                          <button
                            key={t}
                            onClick={() => setLayout(t)}
                            className={`px-3 py-3 rounded-lg text-xs font-medium border transition-all text-center ${
                                layout === t 
                                ? 'bg-orange-500 text-white border-orange-500' 
                                : 'bg-skin-element text-skin-muted border-skin-border hover:border-skin-muted'
                            }`}
                          >
                            {t === 'cover' && '封面大图'}
                            {t === 'split-left' && '左图右文'}
                            {t === 'split-right' && '左文右图'}
                            {t === 'header' && '顶部通栏'}
                            {t === 'caption-bottom' && '底部标题'}
                          </button>
                      ))}
                  </div>

                  {/* Layout Ratio Slider */}
                  {showRatioControl && (
                      <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border">
                          <div className="flex items-center justify-between mb-2">
                              <span className="text-xs font-medium text-skin-text flex items-center gap-2">
                                  {isVerticalLayout ? <ArrowUpDown size={12} /> : <ArrowLeftRight size={12} />}
                                  图片占比
                              </span>
                              <span className="text-xs text-skin-muted">{Math.round(layoutRatio * 100)}%</span>
                          </div>
                          <input 
                              type="range" 
                              min="0.2" 
                              max="0.8" 
                              step="0.05" 
                              value={layoutRatio}
                              onChange={(e) => setLayoutRatio(parseFloat(e.target.value))}
                              className="w-full accent-orange-500 h-1.5 bg-skin-card rounded-lg appearance-none cursor-pointer border border-skin-border"
                          />
                      </div>
                  )}
              </div>

               {/* Background Settings */}
               <div>
                  <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Palette size={14} /> 背景风格
                  </h3>
                  
                  {/* Toggle BG Mode */}
                  <div className="flex bg-skin-element rounded-lg p-1 border border-skin-border mb-4">
                      <button
                        onClick={() => setBgMode('solid')}
                        className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-all ${bgMode === 'solid' ? 'bg-white text-black shadow-sm' : 'text-skin-muted hover:text-skin-text'}`}
                      >
                          纯色填充
                      </button>
                      <button
                        onClick={() => setBgMode('gradient')}
                        className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-all ${bgMode === 'gradient' ? 'bg-white text-black shadow-sm' : 'text-skin-muted hover:text-skin-text'}`}
                      >
                          渐变氛围
                      </button>
                  </div>

                  {/* Solid Color Picker */}
                  {bgMode === 'solid' && (
                      <div className="space-y-3">
                          <div className="flex flex-wrap gap-2">
                             {SOLID_COLORS.map(c => (
                                 <button
                                    key={c}
                                    onClick={() => setBgColor(c)}
                                    className={`w-8 h-8 rounded-full border border-skin-border ${bgColor === c ? 'ring-2 ring-orange-500' : ''}`}
                                    style={{ backgroundColor: c }}
                                 />
                             ))}
                          </div>
                          <div className="flex items-center gap-2 bg-skin-element/30 p-2 rounded-lg border border-skin-border">
                                <label className="text-xs text-skin-muted whitespace-nowrap">自定义颜色</label>
                                <div className="flex-1 flex items-center gap-2">
                                    <input 
                                        type="color" 
                                        value={bgColor}
                                        onChange={(e) => setBgColor(e.target.value)}
                                        className="w-8 h-8 rounded overflow-hidden border-0 cursor-pointer p-0"
                                    />
                                    <span className="text-xs text-skin-muted font-mono">{bgColor}</span>
                                </div>
                          </div>
                      </div>
                  )}

                  {/* Gradient Picker */}
                  {bgMode === 'gradient' && (
                      <div className="grid grid-cols-2 gap-2">
                          {GRADIENTS.map(g => (
                              <button
                                key={g.id}
                                onClick={() => setBgGradientId(g.id)}
                                className={`h-12 rounded-lg flex items-center justify-center text-xs font-medium text-white shadow-sm transition-all ${bgGradientId === g.id ? 'ring-2 ring-orange-500 scale-105' : 'hover:opacity-90'}`}
                                style={{ background: `linear-gradient(to right, ${g.colors[0]}, ${g.colors[1]})` }}
                              >
                                  {g.name}
                              </button>
                          ))}
                      </div>
                  )}
              </div>

               {/* Text Color Control */}
               <div>
                   <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-2 flex items-center gap-2">
                      <Droplet size={14} /> 文字颜色
                  </h3>
                  <div className="flex gap-2">
                       {['#1a1a1a', '#ffffff', '#444444', '#f5f5f5'].map(c => (
                           <button
                             key={c}
                             onClick={() => setTextColor(c)}
                             className={`w-8 h-8 rounded-full border border-skin-border flex items-center justify-center ${textColor === c ? 'ring-2 ring-orange-500' : ''}`}
                             style={{ backgroundColor: c }}
                           >
                               {textColor === c && <Check size={14} className={c === '#ffffff' || c === '#f5f5f5' ? 'text-black' : 'text-white'} />}
                           </button>
                       ))}
                        <input 
                            type="color" 
                            value={textColor}
                            onChange={(e) => setTextColor(e.target.value)}
                            className="w-8 h-8 rounded-full border-0 cursor-pointer p-0 overflow-hidden"
                        />
                  </div>
               </div>

              {/* Text Controls with Fonts */}
              <div className="space-y-4 pt-4 border-t border-skin-border">
                 <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider flex items-center gap-2">
                            <Type size={14} /> 文字编辑
                    </h3>
                    <button 
                        onClick={handleResetTextLayout}
                        className="text-[10px] text-skin-muted hover:text-orange-500 transition-colors flex items-center gap-1"
                    >
                        <RotateCcw size={10} /> 重置排版
                    </button>
                 </div>

                 {/* Text Effects Control */}
                 <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-3">
                        <h4 className="text-[10px] font-bold text-skin-muted uppercase flex items-center gap-1">
                        <Sparkles size={10} /> 特效样式
                        </h4>
                        <div className="flex items-center justify-between">
                            <label className="text-xs text-skin-text flex items-center gap-2">
                                <input 
                                type="checkbox" 
                                checked={enableShadow} 
                                onChange={(e) => setEnableShadow(e.target.checked)}
                                className="accent-orange-500"
                                />
                                阴影效果
                            </label>
                            {enableShadow && (
                                <input 
                                type="range" min="0" max="50" step="1" 
                                value={shadowBlur}
                                onChange={(e) => setShadowBlur(parseInt(e.target.value))}
                                className="w-24 accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                />
                            )}
                        </div>
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                            <label className="text-xs text-skin-text flex items-center gap-2">
                                <input 
                                    type="checkbox" 
                                    checked={enableStroke} 
                                    onChange={(e) => setEnableStroke(e.target.checked)}
                                    className="accent-orange-500"
                                />
                                描边效果
                            </label>
                            </div>
                            {enableStroke && (
                                <div className="flex items-center gap-2 pl-6">
                                    <input 
                                    type="color" 
                                    value={strokeColor}
                                    onChange={(e) => setStrokeColor(e.target.value)}
                                    className="w-6 h-6 rounded border-0 cursor-pointer p-0"
                                    />
                                    <input 
                                    type="range" min="1" max="10" step="0.5" 
                                    value={strokeWidth}
                                    onChange={(e) => setStrokeWidth(parseFloat(e.target.value))}
                                    className="flex-1 accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                            )}
                        </div>
                </div>

                 {/* Typography Layout Controls */}
                 <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-4">
                     {/* Text Scale */}
                     <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-xs text-skin-muted flex items-center gap-1"><ZoomIn size={10} /> 字号缩放</label>
                            <span className="text-[10px] text-skin-muted">{Math.round(textScale * 100)}%</span>
                        </div>
                        <input 
                            type="range" 
                            min="0.5" 
                            max="2.0" 
                            step="0.1" 
                            value={textScale}
                            onChange={(e) => setTextScale(parseFloat(e.target.value))}
                            className="w-full accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                        />
                     </div>
                     
                     {/* Position Controls */}
                     <div className="grid grid-cols-2 gap-3">
                         <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs text-skin-muted flex items-center gap-1"><MousePointer2 size={10} className="rotate-[-45deg]" /> 水平位移</label>
                            </div>
                            <input 
                                type="range" 
                                min="-600" 
                                max="600" 
                                step="10" 
                                value={textOffset.x}
                                onChange={(e) => setTextOffset(prev => ({ ...prev, x: parseInt(e.target.value) }))}
                                className="w-full accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                            />
                         </div>
                         <div>
                            <div className="flex items-center justify-between mb-1">
                                <label className="text-xs text-skin-muted flex items-center gap-1"><MousePointer2 size={10} className="rotate-[45deg]" /> 垂直位移</label>
                            </div>
                            <input 
                                type="range" 
                                min="-400" 
                                max="400" 
                                step="10" 
                                value={textOffset.y}
                                onChange={(e) => setTextOffset(prev => ({ ...prev, y: parseInt(e.target.value) }))}
                                className="w-full accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                            />
                         </div>
                     </div>
                 </div>
                  
                  {/* Heading */}
                  <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-2">
                      <label className="text-xs text-skin-muted block">标题</label>
                      <input 
                        type="text" 
                        aria-label="演示标题" value={heading}
                        onChange={(e) => setHeading(e.target.value)}
                        className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm"
                      />
                      <select 
                            value={headingFont}
                            onChange={(e) => setHeadingFont(e.target.value)}
                            className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-1.5 text-xs text-skin-muted focus:outline-none focus:border-orange-500 cursor-pointer"
                        >
                            {FONT_OPTIONS.map(font => (
                                <option key={font.name} value={font.value}>{font.name}</option>
                            ))}
                      </select>
                  </div>

                  {/* Body */}
                  <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-2">
                      <label className="text-xs text-skin-muted block">正文</label>
                      <textarea 
                        rows={5}
                        aria-label="演示正文" value={bodyText}
                        onChange={(e) => setBodyText(e.target.value)}
                        className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm resize-none"
                        placeholder="输入正文内容..."
                      />
                      <select 
                            value={bodyFont}
                            onChange={(e) => setBodyFont(e.target.value)}
                            className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-1.5 text-xs text-skin-muted focus:outline-none focus:border-orange-500 cursor-pointer"
                        >
                            {FONT_OPTIONS.map(font => (
                                <option key={font.name} value={font.value}>{font.name}</option>
                            ))}
                      </select>
                  </div>

                   {/* Footer */}
                   <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-2">
                      <label className="text-xs text-skin-muted block">页脚</label>
                      <input 
                        type="text" 
                        value={footer}
                        onChange={(e) => setFooter(e.target.value)}
                        className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm"
                      />
                       <select 
                            value={footerFont}
                            onChange={(e) => setFooterFont(e.target.value)}
                            className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-1.5 text-xs text-skin-muted focus:outline-none focus:border-orange-500 cursor-pointer"
                        >
                            {FONT_OPTIONS.map(font => (
                                <option key={font.name} value={font.value}>{font.name}</option>
                            ))}
                      </select>
                  </div>
              </div>

              {/* Action */}
              <div className="pt-4 border-t border-skin-border">
                  <button
                    onClick={handleDownload}
                    className="w-full flex items-center justify-center gap-2 bg-skin-text text-skin-base font-bold py-3 rounded-xl hover:opacity-90 transition-opacity active:scale-95"
                  >
                      <Download size={18} />
                      导出幻灯片 (PNG)
                  </button>
                  <p className="text-xs text-skin-muted text-center mt-3">
                      适用于 PPT / Keynote 插入
                  </p>
              </div>

          </div>
       </div>
    </div>
  );
};