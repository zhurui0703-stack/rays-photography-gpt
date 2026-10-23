import { downloadCanvas } from '../services/downloadCanvas';
import { usePersistentState, hasSavedState } from '../services/usePersistentState';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Photo } from '../types';
import { Palette, Download, Type, Layout, Image as ImageIcon, Check, Frame, Box, Sliders, Move, ZoomIn, RotateCcw, MousePointer2, Sparkles, Droplet } from 'lucide-react';

interface PosterStudioProps {
  photos: Photo[];
}

type Mode = 'poster' | 'frame';
type TemplateType = 'minimal' | 'polaroid' | 'cinema' | 'magazine' | 'album' | 'classic';
type FrameType = 'wood' | 'black' | 'white' | 'gold';
type FilterType = 'none' | 'bw' | 'sepia' | 'vivid' | 'cool' | 'warm' | 'vintage' | 'dramatic' | 'matte' | 'blur' | 'nature' | 'humanist';

// Font Options
const FONT_OPTIONS = [
    { name: '现代无衬线 (Inter)', value: '"Inter", sans-serif' },
    { name: '优雅衬线 (Playfair)', value: '"Playfair Display", serif' },
    { name: '工业风格 (Oswald)', value: '"Oswald", sans-serif' },
    { name: '代码等宽 (Mono)', value: '"Roboto Mono", monospace' },
    { name: '手写艺术 (Script)', value: '"Dancing Script", cursive' },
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

// Text Color Presets
const TEXT_COLORS = ['#000000', '#ffffff', '#333333', '#888888', '#1c1917', '#e7e5e4', '#fbbf24', '#ef4444', '#3b82f6', '#10b981', '#8b5cf6'];

export const PosterStudio: React.FC<PosterStudioProps> = ({ photos }) => {
  const [selectedId, setSelectedId] = usePersistentState<string | null>('poster.selectedId', photos.length > 0 ? photos[0].id : null);
  const [mode, setMode] = usePersistentState<Mode>('poster.mode', 'poster');
  
  // Poster State
  const [template, setTemplate] = usePersistentState<TemplateType>('poster.template', 'minimal');
  const [title, setTitle] = usePersistentState('poster.title', '');
  const [subtitle, setSubtitle] = usePersistentState('poster.subtitle', "RAY'S PHOTOGRAPH");
  
  // Background State
  const [bgMode, setBgMode] = usePersistentState<'solid' | 'gradient'>('poster.bgMode', 'solid');
  const [bgColor, setBgColor] = usePersistentState('poster.bgColor', '#ffffff');
  const [bgGradientId, setBgGradientId] = usePersistentState('poster.bgGradientId', GRADIENTS[0].id);

  // Typography State
  const [titleFont, setTitleFont] = usePersistentState('poster.titleFont', FONT_OPTIONS[0].value);
  const [bodyFont, setBodyFont] = usePersistentState('poster.bodyFont', FONT_OPTIONS[0].value);
  const [titleColor, setTitleColor] = usePersistentState('poster.titleColor', '#000000');
  const [subtitleColor, setSubtitleColor] = usePersistentState('poster.subtitleColor', '#666666');
  
  // Text Opacity State
  const [titleOpacity, setTitleOpacity] = usePersistentState('poster.titleOpacity', 1);
  const [subtitleOpacity, setSubtitleOpacity] = usePersistentState('poster.subtitleOpacity', 1);
  
  // Text Effects State
  const [enableShadow, setEnableShadow] = usePersistentState('poster.enableShadow', false);
  const [shadowBlur, setShadowBlur] = usePersistentState('poster.shadowBlur', 10);
  const [enableStroke, setEnableStroke] = usePersistentState('poster.enableStroke', false);
  const [strokeWidth, setStrokeWidth] = usePersistentState('poster.strokeWidth', 2);
  const [strokeColor, setStrokeColor] = usePersistentState('poster.strokeColor', '#ffffff');
  
  // Text Transform State
  const [textScale, setTextScale] = usePersistentState('poster.textScale', 1);
  const [textOffset, setTextOffset] = usePersistentState('poster.textOffset', { x: 0, y: 0 });

  // Frame State
  const [frameType, setFrameType] = usePersistentState<FrameType>('poster.frameType', 'black');
  const [frameText, setFrameText] = usePersistentState('poster.frameText', "RAY's photograph");
  const [frameTextColor, setFrameTextColor] = usePersistentState('poster.frameTextColor', '#888888');
  
  // Common State
  const [filter, setFilter] = usePersistentState<FilterType>('poster.filter', 'none');
  
  // Crop/Transform State
  const [zoom, setZoom] = usePersistentState('poster.zoom', 1);
  const [pan, setPan] = usePersistentState('poster.pan', { x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const selectedPhoto = photos.find(p => p.id === selectedId);

  const previousPhotoId = useRef(hasSavedState('poster.title') ? selectedId : null);
  const previousLayout = useRef<string | null>(hasSavedState('poster.title') ? template + ":" + mode : null);

  // Update default colors when template changes
  useEffect(() => {
    if (previousLayout.current === (template + ":" + mode)) return;
    previousLayout.current = template + ":" + mode;
    if (mode === 'poster') {
        switch(template) {
            case 'minimal': setTitleColor('#000000'); setSubtitleColor('#666666'); break;
            case 'polaroid': setTitleColor('#222222'); setSubtitleColor('#888888'); break;
            case 'cinema': setTitleColor('#fbbf24'); setSubtitleColor('#cccccc'); break;
            case 'magazine': setTitleColor('#ffffff'); setSubtitleColor('#ffffff'); break;
            case 'album': setTitleColor('#ffffff'); setSubtitleColor('#cccccc'); break;
            case 'classic': setTitleColor('#1c1917'); setSubtitleColor('#a8a29e'); break;
        }
    }
  }, [template, mode]);

  // Load Image when selection changes
  useEffect(() => {
    if (selectedPhoto) {
        if (previousPhotoId.current !== selectedId) {
        setTitle(selectedPhoto.title);
        // Reset crop on new photo
        setZoom(1);
        setPan({ x: 0, y: 0 });
        // Reset text layout
        setTextScale(1);
        setTextOffset({ x: 0, y: 0 });
        // Reset opacity
        setTitleOpacity(1);
        setSubtitleOpacity(1);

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

  const applyFilter = (ctx: CanvasRenderingContext2D) => {
      switch(filter) {
          case 'bw': ctx.filter = 'grayscale(100%)'; break;
          case 'sepia': ctx.filter = 'sepia(80%) contrast(90%)'; break;
          case 'vivid': ctx.filter = 'saturate(150%) contrast(110%)'; break;
          case 'cool': ctx.filter = 'hue-rotate(180deg) saturate(20%)'; break;
          case 'warm': ctx.filter = 'sepia(30%) saturate(120%)'; break;
          case 'vintage': ctx.filter = 'sepia(40%) contrast(110%) brightness(90%)'; break;
          case 'dramatic': ctx.filter = 'contrast(140%) saturate(110%)'; break;
          case 'matte': ctx.filter = 'contrast(85%) brightness(110%)'; break;
          case 'blur': ctx.filter = 'blur(6px) brightness(110%)'; break;
          case 'nature': ctx.filter = 'saturate(150%) contrast(105%)'; break;
          case 'humanist': ctx.filter = 'contrast(120%) saturate(85%) sepia(15%)'; break;
          default: ctx.filter = 'none';
      }
  };

  const getBackgroundFill = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    if (bgMode === 'solid') {
        return bgColor;
    } else {
        const gradientData = GRADIENTS.find(g => g.id === bgGradientId) || GRADIENTS[0];
        const grd = ctx.createLinearGradient(0, 0, width, height);
        grd.addColorStop(0, gradientData.colors[0]);
        grd.addColorStop(1, gradientData.colors[1]);
        return grd;
    }
  };

  const drawImageWithTransform = (ctx: CanvasRenderingContext2D, targetX: number, targetY: number, targetW: number, targetH: number) => {
    const img = imageRef.current;
    if (!img) return;

    ctx.save();
    
    // Create the clipping path
    ctx.beginPath();
    ctx.rect(targetX, targetY, targetW, targetH);
    ctx.clip();

    applyFilter(ctx);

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

  // Helper to apply text effects (Shadow & Stroke)
  const applyTextEffects = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number) => {
      if (enableShadow) {
          ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
          ctx.shadowBlur = shadowBlur;
          ctx.shadowOffsetX = shadowBlur / 3;
          ctx.shadowOffsetY = shadowBlur / 3;
      } else {
          ctx.shadowColor = "transparent";
      }

      if (enableStroke) {
          // Temporarily disable shadow for stroke to avoid double shadow mess
          const tempShadow = ctx.shadowColor;
          ctx.shadowColor = "transparent"; 
          
          ctx.lineWidth = strokeWidth * textScale;
          ctx.strokeStyle = strokeColor;
          ctx.lineJoin = 'round';
          ctx.strokeText(text, x, y);
          
          // Restore shadow for fill
          ctx.shadowColor = tempShadow;
      }
      
      ctx.fillText(text, x, y);
  };

  const draw = useCallback(() => {
    if (!canvasRef.current || !imageRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = imageRef.current;

    // --- MODE: POSTER ---
    if (mode === 'poster') {
        if (template === 'minimal') {
            const borderBottom = img.height * 0.15;
            canvas.width = img.width;
            canvas.height = img.height + borderBottom;

            ctx.fillStyle = getBackgroundFill(ctx, canvas.width, canvas.height);
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            drawImageWithTransform(ctx, 0, 0, img.width, img.height);

            ctx.textAlign = 'left';
            
            // Title
            ctx.save();
            ctx.globalAlpha = titleOpacity;
            ctx.fillStyle = titleColor;
            const fontSizeTitle = Math.max(24, img.width * 0.04) * textScale;
            ctx.font = `bold ${fontSizeTitle}px ${titleFont}`;
            applyTextEffects(ctx, title, (img.width * 0.05) + textOffset.x, img.height + borderBottom * 0.4 + textOffset.y);
            ctx.restore();

            // Subtitle
            ctx.save();
            ctx.globalAlpha = subtitleOpacity;
            const fontSizeSub = Math.max(14, img.width * 0.02) * textScale;
            ctx.fillStyle = subtitleColor;
            ctx.font = `${fontSizeSub}px ${bodyFont}`;
            applyTextEffects(ctx, subtitle + ' • ' + new Date(selectedPhoto?.timestamp || Date.now()).toLocaleDateString(), (img.width * 0.05) + textOffset.x, img.height + borderBottom * 0.7 + textOffset.y);
            ctx.restore();
        
        } else if (template === 'polaroid') {
            const borderSide = img.width * 0.08;
            const borderTop = img.height * 0.08;
            const borderBottom = img.height * 0.25;

            canvas.width = img.width + (borderSide * 2);
            canvas.height = img.height + borderTop + borderBottom;

            ctx.fillStyle = getBackgroundFill(ctx, canvas.width, canvas.height);
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.strokeStyle = 'rgba(0,0,0,0.1)';
            ctx.lineWidth = 1;
            ctx.strokeRect(0, 0, canvas.width, canvas.height);

            drawImageWithTransform(ctx, borderSide, borderTop, img.width, img.height);

            ctx.textAlign = 'center';
            
            // Title
            ctx.save();
            ctx.globalAlpha = titleOpacity;
            ctx.fillStyle = titleColor;
            const fontSizeTitle = Math.max(24, img.width * 0.06) * textScale;
            ctx.font = `italic ${fontSizeTitle}px ${titleFont}`;
            applyTextEffects(ctx, title, (canvas.width / 2) + textOffset.x, img.height + borderTop + (borderBottom * 0.45) + textOffset.y);
            ctx.restore();

            // Subtitle
            ctx.save();
            ctx.globalAlpha = subtitleOpacity;
            const fontSizeSub = Math.max(12, img.width * 0.025) * textScale;
            ctx.font = `${fontSizeSub}px ${bodyFont}`;
            ctx.fillStyle = subtitleColor;
            applyTextEffects(ctx, subtitle.toUpperCase(), (canvas.width / 2) + textOffset.x, img.height + borderTop + (borderBottom * 0.75) + textOffset.y);
            ctx.restore();

        } else if (template === 'cinema') {
            const barHeight = img.height * 0.15;
            canvas.width = img.width;
            canvas.height = img.height + (barHeight * 2);

            ctx.fillStyle = getBackgroundFill(ctx, canvas.width, canvas.height);
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            drawImageWithTransform(ctx, 0, barHeight, img.width, img.height);

            // Title
            ctx.save();
            ctx.globalAlpha = titleOpacity;
            ctx.fillStyle = titleColor;
            ctx.textAlign = 'center';
            const fontSizeTitle = Math.max(20, img.width * 0.035) * textScale;
            ctx.font = `${fontSizeTitle}px ${titleFont}`;
            // Cinema default shadow, unless user overrides with effects
            if (!enableShadow) {
                ctx.shadowColor = "black";
                ctx.shadowBlur = 4;
            }
            applyTextEffects(ctx, title, (canvas.width / 2) + textOffset.x, canvas.height - (barHeight * 0.5) + textOffset.y);
            ctx.restore();
            
            // Subtitle
            ctx.save();
            ctx.globalAlpha = subtitleOpacity;
            ctx.textAlign = 'center';
            ctx.fillStyle = subtitleColor;
            ctx.font = `${Math.max(12, img.width * 0.015) * textScale}px ${bodyFont}`;
            applyTextEffects(ctx, subtitle, (canvas.width / 2) + textOffset.x, (barHeight * 0.6) + textOffset.y);
            ctx.restore();

        } else if (template === 'magazine') {
            canvas.width = img.width;
            canvas.height = img.height;

            drawImageWithTransform(ctx, 0, 0, img.width, img.height);

            const gradient = ctx.createLinearGradient(0, canvas.height * 0.6, 0, canvas.height);
            gradient.addColorStop(0, "transparent");
            gradient.addColorStop(1, "rgba(0,0,0,0.8)");
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Title
            ctx.save();
            ctx.globalAlpha = titleOpacity;
            ctx.fillStyle = titleColor;
            ctx.textAlign = 'left';
            const fontSizeTitle = Math.max(48, img.width * 0.12) * textScale;
            ctx.font = `900 ${fontSizeTitle}px ${titleFont}`;
            // Magazine typically needs shadow if no stroke
            if (!enableShadow && !enableStroke) {
                 ctx.shadowColor = "rgba(0,0,0,0.5)";
                 ctx.shadowBlur = 10;
            }
            applyTextEffects(ctx, title.toUpperCase(), (img.width * 0.05) + textOffset.x, (img.height * 0.85) + textOffset.y);
            
            // Highlight bar follows title color
            ctx.shadowColor = "transparent";
            ctx.fillStyle = titleColor;
            ctx.fillRect((img.width * 0.05) + textOffset.x, (img.height * 0.88) + textOffset.y, (img.width * 0.2) * textScale, img.height * 0.005);
            ctx.restore();
            
            // Subtitle
            ctx.save();
            ctx.globalAlpha = subtitleOpacity;
            ctx.fillStyle = subtitleColor;
            const fontSizeSub = Math.max(18, img.width * 0.03) * textScale;
            ctx.font = `${fontSizeSub}px ${bodyFont}`;
            applyTextEffects(ctx, subtitle, (img.width * 0.05) + textOffset.x, (img.height * 0.94) + textOffset.y);
            ctx.restore();

        } else if (template === 'album') {
            // Square Canvas
            const size = 1000;
            canvas.width = size;
            canvas.height = size;

            drawImageWithTransform(ctx, 0, 0, size, size);

            // Overlay for text visibility
            const gradient = ctx.createLinearGradient(0, 0, 0, size);
            gradient.addColorStop(0, "rgba(0,0,0,0.1)");
            gradient.addColorStop(0.7, "transparent");
            gradient.addColorStop(1, "rgba(0,0,0,0.8)");
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, size, size);

            // Top Left Corner Tag
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${20 * textScale}px "Inter", sans-serif`;
            applyTextEffects(ctx, "STEREO", 50 + textOffset.x, 70 + textOffset.y);

            // Title
            ctx.save();
            ctx.globalAlpha = titleOpacity;
            ctx.fillStyle = titleColor;
            ctx.textAlign = 'left';
            const fontSizeTitle = 80 * textScale;
            ctx.font = `bold ${fontSizeTitle}px ${titleFont}`;
            applyTextEffects(ctx, title, 50 + textOffset.x, size - 120 + textOffset.y);
            ctx.restore();

            // Subtitle
            ctx.save();
            ctx.globalAlpha = subtitleOpacity;
            const fontSizeSub = 30 * textScale;
            ctx.fillStyle = subtitleColor;
            ctx.font = `${fontSizeSub}px ${bodyFont}`;
            applyTextEffects(ctx, subtitle.toUpperCase(), 50 + textOffset.x, size - 70 + textOffset.y);
            ctx.restore();
            
            // Explicit Icon
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.strokeRect(size - 100, 40, 60, 40);
            ctx.font = 'bold 12px Arial';
            ctx.fillText("Hi-Fi", size - 88, 65);

        } else if (template === 'classic') {
            // Thick border, classic gallery look
            const border = 150;
            canvas.width = 1200; 
            // Calculate height based on image aspect ratio relative to fixed width content area
            const contentW = 1200 - (border * 2);
            const imgRatio = img.width / img.height;
            const contentH = contentW / imgRatio;
            
            const textSpace = 200;
            canvas.height = border + contentH + textSpace; // border top + image + text area

            // Background (Matte)
            ctx.fillStyle = getBackgroundFill(ctx, canvas.width, canvas.height);
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Drop shadow for depth
            ctx.shadowColor = "rgba(0,0,0,0.2)";
            ctx.shadowBlur = 20;
            ctx.shadowOffsetY = 10;
            
            // Draw Image
            drawImageWithTransform(ctx, border, border, contentW, contentH);
            
            // Reset shadow for text
            ctx.shadowColor = "transparent";
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;

            ctx.textAlign = 'center';
            
            // Title
            ctx.save();
            ctx.globalAlpha = titleOpacity;
            ctx.fillStyle = titleColor;
            const fontSizeTitle = 48 * textScale;
            ctx.font = `italic ${fontSizeTitle}px ${titleFont}`;
            applyTextEffects(ctx, title, (canvas.width / 2) + textOffset.x, border + contentH + 100 + textOffset.y);
            ctx.restore();

            // Subtitle
            ctx.save();
            ctx.globalAlpha = subtitleOpacity;
            const fontSizeSub = 16 * textScale;
            ctx.font = `${fontSizeSub}px ${bodyFont}`;
            ctx.fillStyle = subtitleColor;
            ctx.letterSpacing = "4px";
            applyTextEffects(ctx, subtitle.toUpperCase(), (canvas.width / 2) + textOffset.x, border + contentH + 150 + textOffset.y);
            ctx.restore();
        }
    } 
    // --- MODE: FRAME ---
    else if (mode === 'frame') {
        const matteSize = Math.max(img.width, img.height) * 0.12;
        const frameSize = Math.max(img.width, img.height) * 0.03;

        canvas.width = img.width + (matteSize * 2) + (frameSize * 2);
        canvas.height = img.height + (matteSize * 2) + (frameSize * 2);

        // Frame
        if (frameType === 'wood') {
             ctx.fillStyle = '#5D4037';
             ctx.fillRect(0, 0, canvas.width, canvas.height);
             const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
             grad.addColorStop(0, 'rgba(0,0,0,0.2)');
             grad.addColorStop(0.5, 'rgba(0,0,0,0)');
             grad.addColorStop(1, 'rgba(0,0,0,0.2)');
             ctx.fillStyle = grad;
             ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (frameType === 'black') {
             ctx.fillStyle = '#1a1a1a';
             ctx.fillRect(0, 0, canvas.width, canvas.height);
        } else if (frameType === 'white') {
             ctx.fillStyle = '#f5f5f5';
             ctx.fillRect(0, 0, canvas.width, canvas.height);
             ctx.strokeStyle = '#e0e0e0';
             ctx.lineWidth = 1;
             ctx.strokeRect(0, 0, canvas.width, canvas.height);
        } else if (frameType === 'gold') {
             const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
             grad.addColorStop(0, '#B8860B');
             grad.addColorStop(0.2, '#FFD700');
             grad.addColorStop(0.4, '#B8860B');
             grad.addColorStop(0.6, '#F0E68C');
             grad.addColorStop(0.8, '#FFD700');
             grad.addColorStop(1, '#B8860B');
             ctx.fillStyle = grad;
             ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        ctx.fillStyle = '#fdfdfd';
        ctx.fillRect(frameSize, frameSize, canvas.width - (frameSize * 2), canvas.height - (frameSize * 2));
        
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.4)";
        ctx.shadowBlur = matteSize * 0.3;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = matteSize * 0.1;
        ctx.fillStyle = "black";
        ctx.fillRect(frameSize + matteSize, frameSize + matteSize, img.width, img.height);
        ctx.restore();

        drawImageWithTransform(ctx, frameSize + matteSize, frameSize + matteSize, img.width, img.height);
        
        ctx.fillStyle = frameTextColor;
        const fontSizeFrame = Math.max(12, img.width * 0.015) * textScale;
        ctx.font = `italic ${fontSizeFrame}px serif`;
        ctx.textAlign = 'right';
        ctx.fillText(frameText, (canvas.width - frameSize - matteSize) + textOffset.x, (canvas.height - frameSize - (matteSize * 0.3)) + textOffset.y);
    }
  }, [selectedPhoto, template, title, subtitle, mode, frameType, filter, zoom, pan, titleFont, bodyFont, frameText, bgMode, bgColor, bgGradientId, textScale, textOffset, titleOpacity, subtitleOpacity, enableShadow, shadowBlur, enableStroke, strokeWidth, strokeColor, titleColor, subtitleColor, frameTextColor]);

  useEffect(() => {
    draw();
  }, [draw]);

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    const suffix = mode === 'poster' ? 'poster' : 'framed';
    try { await downloadCanvas(canvasRef.current, `rays-photograph-${suffix}-${(title || 'artwork').replace(/\s+/g, '-').toLowerCase()}.png`); }
    catch { alert('图片导出失败，请重试。'); }
  };

  const handleResetTransform = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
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
      
      const multiplier = 2; // Speed up drag a bit

      setPan(prev => ({ x: prev.x + dx * multiplier, y: prev.y + dy * multiplier }));
      dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
      setIsDragging(false);
  };

  if (photos.length === 0) {
    return (
       <div className="flex flex-col items-center justify-center py-20 text-center animate-fade-in">
           <Palette size={48} className="text-skin-muted mb-4" />
           <h2 className="text-2xl font-bold text-skin-text mb-2">作品库为空</h2>
           <p className="text-skin-muted">请先上传照片以制作海报。</p>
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
            <div className="absolute inset-0 opacity-10 pointer-events-none bg-[radial-gradient(#888_1px,transparent_1px)] [background-size:16px_16px]"></div>
            
            {/* Canvas Container */}
            <div 
                className="relative shadow-2xl max-w-full max-h-full cursor-move active:cursor-grabbing"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
            >
                <canvas 
                    ref={canvasRef} 
                    className="max-w-full max-h-[70vh] w-auto h-auto object-contain rounded-sm shadow-black/50"
                />
                 {/* Hint Overlay */}
                 <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/50 backdrop-blur-sm text-white text-xs px-3 py-1 rounded-full pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
                    拖拽画布调整位置
                 </div>
            </div>
       </div>

       {/* Right Sidebar: Controls */}
       <div className="w-full lg:w-80 flex-shrink-0 bg-skin-card rounded-xl border border-skin-border flex flex-col overflow-y-auto custom-scrollbar">
          
          {/* Mode Tabs */}
          <div className="flex border-b border-skin-border">
              <button 
                onClick={() => setMode('poster')}
                className={`flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${mode === 'poster' ? 'text-orange-500 border-b-2 border-orange-500 bg-skin-element' : 'text-skin-muted hover:text-skin-text'}`}
              >
                  <Layout size={16} /> 海报设计
              </button>
              <button 
                onClick={() => setMode('frame')}
                className={`flex-1 py-4 text-sm font-bold flex items-center justify-center gap-2 transition-colors ${mode === 'frame' ? 'text-orange-500 border-b-2 border-orange-500 bg-skin-element' : 'text-skin-muted hover:text-skin-text'}`}
              >
                  <Frame size={16} /> 相框装裱
              </button>
          </div>

          <div className="p-6 space-y-8">
              
              {/* Crop & Filter Group */}
              <div className="space-y-6">
                
                {/* Crop / Zoom / Pan */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                     <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider flex items-center gap-2">
                        <Move size={14} /> 构图与缩放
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
                      <ZoomIn size={16} className="text-skin-muted" />
                      <input 
                        type="range" 
                        min="0.1" 
                        max="3" 
                        step="0.05" 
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
                              min="-500" 
                              max="500" 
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
                              min="-500" 
                              max="500" 
                              step="10" 
                              value={pan.y}
                              onChange={(e) => setPan(prev => ({ ...prev, y: parseInt(e.target.value) }))}
                              className="w-full accent-orange-500 h-1 bg-skin-element rounded-lg appearance-none cursor-pointer"
                          />
                      </div>
                  </div>
                  <p className="text-[10px] text-skin-muted mt-2 text-center">提示：直接在画布上拖拽可调整图片位置</p>
                </div>

                {/* Filters */}
                <div>
                    <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                        <Sliders size={14} /> 滤镜调色
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                        {(['none', 'bw', 'sepia', 'vivid', 'cool', 'warm', 'vintage', 'dramatic', 'matte', 'blur', 'nature', 'humanist'] as FilterType[]).map(f => (
                            <button
                                key={f}
                                onClick={() => setFilter(f)}
                                className={`px-2 py-2 rounded-lg text-xs font-medium border transition-all ${
                                    filter === f 
                                    ? 'bg-orange-500 text-white border-orange-500' 
                                    : 'bg-skin-element text-skin-muted border-skin-border hover:border-skin-muted'
                                }`}
                            >
                                {f === 'none' && '原图'}
                                {f === 'bw' && '黑白'}
                                {f === 'sepia' && '怀旧'}
                                {f === 'vivid' && '鲜明'}
                                {f === 'cool' && '冷调'}
                                {f === 'warm' && '暖调'}
                                {f === 'vintage' && '复古'}
                                {f === 'dramatic' && '戏剧'}
                                {f === 'matte' && '哑光'}
                                {f === 'blur' && '模糊蒙版'}
                                {f === 'nature' && '自然'}
                                {f === 'humanist' && '人文'}
                            </button>
                        ))}
                    </div>
                </div>
              </div>

              {/* Specific Controls based on Mode */}
              {mode === 'poster' ? (
                <>
                    {/* Templates */}
                    <div>
                        <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                            <Box size={14} /> 版式风格
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                            {(['minimal', 'polaroid', 'cinema', 'magazine', 'album', 'classic'] as TemplateType[]).map(t => (
                                <button
                                    key={t}
                                    onClick={() => setTemplate(t)}
                                    className={`px-4 py-3 rounded-lg text-sm font-medium border transition-all ${
                                        template === t 
                                        ? 'bg-orange-500 text-white border-orange-500' 
                                        : 'bg-skin-element text-skin-muted border-skin-border hover:border-skin-muted'
                                    }`}
                                >
                                    {t === 'minimal' && '极简画廊'}
                                    {t === 'polaroid' && '复古胶片'}
                                    {t === 'cinema' && '电影字幕'}
                                    {t === 'magazine' && '时尚杂志'}
                                    {t === 'album' && '唱片封面'}
                                    {t === 'classic' && '经典留白'}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Background Settings */}
                    <div>
                        <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                            <Palette size={14} /> 画布背景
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

                    {/* Text Controls with Font Selection */}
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

                        {/* Text Colors & Opacity Module */}
                        <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-4">
                             <h4 className="text-[10px] font-bold text-skin-muted uppercase flex items-center gap-1">
                                <Palette size={10} /> 文字配色与透明度
                             </h4>
                             
                             {/* Title */}
                             <div>
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-xs text-skin-muted">主标题</label>
                                    <span className="text-[10px] text-skin-muted">{Math.round(titleOpacity * 100)}%</span>
                                </div>
                                <div className="flex items-center gap-2 mb-2">
                                    <input 
                                        type="range" min="0" max="1" step="0.1" 
                                        value={titleOpacity}
                                        onChange={(e) => setTitleOpacity(parseFloat(e.target.value))}
                                        className="flex-1 accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {TEXT_COLORS.map(c => (
                                        <button
                                            key={`t-${c}`}
                                            onClick={() => setTitleColor(c)}
                                            className={`w-5 h-5 rounded-full border border-skin-border transition-transform ${titleColor === c ? 'ring-2 ring-orange-500 scale-110' : 'hover:scale-110'}`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                    <div className="relative w-5 h-5 rounded-full border border-skin-border overflow-hidden cursor-pointer group">
                                         <div className="absolute inset-0 flex items-center justify-center bg-white/10 group-hover:bg-white/20">
                                            <div className="w-2 h-2 rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-blue-500"></div>
                                         </div>
                                         <input 
                                            type="color" 
                                            value={titleColor}
                                            onChange={(e) => setTitleColor(e.target.value)}
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            title="自定义颜色"
                                        />
                                    </div>
                                </div>
                             </div>

                             {/* Subtitle */}
                             <div className="pt-2 border-t border-skin-border/50">
                                <div className="flex justify-between items-center mb-1.5">
                                    <label className="text-xs text-skin-muted">副标题</label>
                                    <span className="text-[10px] text-skin-muted">{Math.round(subtitleOpacity * 100)}%</span>
                                </div>
                                <div className="flex items-center gap-2 mb-2">
                                    <input 
                                        type="range" min="0" max="1" step="0.1" 
                                        value={subtitleOpacity}
                                        onChange={(e) => setSubtitleOpacity(parseFloat(e.target.value))}
                                        className="flex-1 accent-orange-500 h-1 bg-skin-card rounded-lg appearance-none cursor-pointer"
                                    />
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {TEXT_COLORS.map(c => (
                                        <button
                                            key={`s-${c}`}
                                            onClick={() => setSubtitleColor(c)}
                                            className={`w-5 h-5 rounded-full border border-skin-border transition-transform ${subtitleColor === c ? 'ring-2 ring-orange-500 scale-110' : 'hover:scale-110'}`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                    <div className="relative w-5 h-5 rounded-full border border-skin-border overflow-hidden cursor-pointer group">
                                         <div className="absolute inset-0 flex items-center justify-center bg-white/10 group-hover:bg-white/20">
                                            <div className="w-2 h-2 rounded-full bg-gradient-to-tr from-yellow-400 via-red-500 to-blue-500"></div>
                                         </div>
                                         <input 
                                            type="color" 
                                            value={subtitleColor}
                                            onChange={(e) => setSubtitleColor(e.target.value)}
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                            title="自定义颜色"
                                        />
                                    </div>
                                </div>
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
                        
                        {/* Title Section */}
                        <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-2">
                            <label className="text-xs text-skin-muted block">主标题内容</label>
                            <input 
                                type="text" 
                                aria-label="海报主标题" value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm"
                            />
                            <select 
                                value={titleFont}
                                onChange={(e) => setTitleFont(e.target.value)}
                                className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-1.5 text-xs text-skin-muted focus:outline-none focus:border-orange-500 cursor-pointer"
                            >
                                {FONT_OPTIONS.map(font => (
                                    <option key={font.name} value={font.value}>{font.name}</option>
                                ))}
                            </select>
                        </div>

                        {/* Subtitle Section */}
                        <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-2">
                             <label className="text-xs text-skin-muted block">副标题内容</label>
                            <input 
                                type="text" 
                                aria-label="海报副标题" value={subtitle}
                                onChange={(e) => setSubtitle(e.target.value)}
                                className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm"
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
                    </div>
                </>
              ) : (
                <>
                    {/* Frames */}
                    <div>
                        <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider mb-4 flex items-center gap-2">
                            <Frame size={14} /> 边框材质
                        </h3>
                        <div className="space-y-2">
                            {(['wood', 'black', 'white', 'gold'] as FrameType[]).map(ft => (
                                <button
                                    key={ft}
                                    onClick={() => setFrameType(ft)}
                                    className={`w-full px-4 py-3 rounded-lg text-sm font-medium border flex items-center gap-3 transition-all ${
                                        frameType === ft 
                                        ? 'bg-skin-element border-orange-500 text-skin-text ring-1 ring-orange-500' 
                                        : 'bg-skin-base border-skin-border text-skin-muted hover:bg-skin-element hover:text-skin-text'
                                    }`}
                                >
                                    {/* Color Indicator */}
                                    <div className={`w-4 h-4 rounded-full border border-white/20 shadow-sm ${
                                        ft === 'wood' ? 'bg-[#5D4037]' :
                                        ft === 'black' ? 'bg-[#1a1a1a]' :
                                        ft === 'white' ? 'bg-[#f5f5f5]' :
                                        'bg-gradient-to-br from-[#FFD700] to-[#B8860B]'
                                    }`}></div>
                                    <span>
                                        {ft === 'wood' && '经典胡桃木'}
                                        {ft === 'black' && '极简哑光黑'}
                                        {ft === 'white' && '美术馆纯白'}
                                        {ft === 'gold' && '复古流金'}
                                    </span>
                                    {frameType === ft && <Check size={16} className="ml-auto text-orange-500" />}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Frame Text Control */}
                    <div className="mt-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-xs font-bold text-skin-muted uppercase tracking-wider flex items-center gap-2">
                                <Type size={14} /> 装裱文字
                            </h3>
                             <button 
                                onClick={handleResetTextLayout}
                                className="text-[10px] text-skin-muted hover:text-orange-500 transition-colors flex items-center gap-1"
                            >
                                <RotateCcw size={10} /> 重置排版
                            </button>
                        </div>

                         {/* Typography Layout Controls */}
                         <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-4 mb-4">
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
                        
                         {/* Frame Text Color & Content */}
                        <div className="bg-skin-element/30 p-3 rounded-lg border border-skin-border space-y-3">
                             <div className="flex items-center justify-between">
                                <label className="text-xs text-skin-muted block">右下角签名颜色</label>
                                <div className="flex items-center gap-1.5">
                                    {TEXT_COLORS.slice(0, 5).map(c => (
                                        <button
                                            key={`f-${c}`}
                                            onClick={() => setFrameTextColor(c)}
                                            className={`w-4 h-4 rounded-full border border-skin-border ${frameTextColor === c ? 'ring-1 ring-orange-500 scale-110' : ''}`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                    <input 
                                        type="color" 
                                        value={frameTextColor}
                                        onChange={(e) => setFrameTextColor(e.target.value)}
                                        className="w-4 h-4 rounded-full border border-skin-border cursor-pointer p-0 overflow-hidden"
                                        title="文字颜色"
                                    />
                                </div>
                             </div>
                            <input 
                                type="text" 
                                value={frameText}
                                onChange={(e) => setFrameText(e.target.value)}
                                className="w-full bg-skin-base border border-skin-border rounded-lg px-3 py-2 text-skin-text focus:outline-none focus:border-orange-500 transition-colors text-sm"
                            />
                        </div>
                    </div>
                </>
              )}

              {/* Action */}
              <div className="pt-4 border-t border-skin-border">
                  <button
                    onClick={handleDownload}
                    className="w-full flex items-center justify-center gap-2 bg-skin-text text-skin-base font-bold py-3 rounded-xl hover:opacity-90 transition-opacity active:scale-95"
                  >
                      <Download size={18} />
                      导出{mode === 'poster' ? '海报' : '装裱图'}
                  </button>
                  <p className="text-xs text-skin-muted text-center mt-3">
                      导出为高清 PNG 格式
                  </p>
              </div>

          </div>
       </div>
    </div>
  );
};