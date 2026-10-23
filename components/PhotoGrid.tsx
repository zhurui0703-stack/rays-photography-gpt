import React from 'react';
import { Photo } from '../types';
import { Trash2, CheckCircle2, Circle, RefreshCw, Loader2 } from 'lucide-react';

interface PhotoGridProps {
  photos: Photo[];
  onPhotoClick: (photo: Photo) => void;
  onDelete: (id: string) => void;
  onReanalyze: (photo: Photo) => void;
  reanalyzingId: string | null;
  isSelectionMode?: boolean;
  selectedIds?: Set<string>;
  onSelect?: (id: string) => void;
}

export const PhotoGrid: React.FC<PhotoGridProps> = ({ 
  photos, 
  onPhotoClick, 
  onDelete,
  onReanalyze,
  reanalyzingId,
  isSelectionMode = false,
  selectedIds,
  onSelect
}) => {
  return (
    <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-6 space-y-6">
      {photos.map((photo) => {
        const isSelected = selectedIds?.has(photo.id);
        const isReanalyzing = reanalyzingId === photo.id;

        return (
          <div
            key={photo.id}
            onClick={() => {
                if (isSelectionMode && onSelect) {
                    onSelect(photo.id);
                } else {
                    onPhotoClick(photo);
                }
            }}
            className={`group relative break-inside-avoid cursor-pointer overflow-hidden rounded-xl bg-skin-card shadow-xl transition-all duration-300 ${
                isSelectionMode 
                    ? isSelected 
                        ? 'ring-4 ring-orange-500 translate-y-[-4px]' 
                        : 'hover:ring-2 hover:ring-skin-border opacity-80 hover:opacity-100'
                    : 'hover:-translate-y-1 hover:shadow-2xl hover:shadow-orange-500/10'
            }`}
          >
            {/* Image Layer - z-0 */}
            <img
              src={photo.url}
              alt={photo.title}
              className={`w-full h-auto object-cover transform transition-transform duration-700 ${
                  !isSelectionMode ? 'group-hover:scale-110' : ''
              }`}
              loading="lazy"
            />
            
            {/* Selection Indicator - z-30 */}
            {isSelectionMode && (
                <div className={`absolute top-3 right-3 z-30 transition-transform duration-200 ${isSelected ? 'scale-110' : 'scale-100'}`}>
                    {isSelected ? (
                        <div className="bg-white rounded-full">
                            <CheckCircle2 className="text-orange-500 fill-white" size={24} />
                        </div>
                    ) : (
                        <Circle className="text-white drop-shadow-lg" size={24} strokeWidth={2} />
                    )}
                </div>
            )}
            
            {/* Overlay Gradient - z-10 & pointer-events-none */}
            {/* pointer-events-none ensures clicks pass through to the card's main onClick handler */}
            <div className={`absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent transition-opacity duration-300 flex flex-col justify-end p-6 z-10 pointer-events-none ${
                isSelectionMode ? 'opacity-0' : 'opacity-0 group-hover:opacity-100'
            }`}>
              <h3 className="text-white font-semibold text-lg line-clamp-1 translate-y-4 group-hover:translate-y-0 transition-transform duration-300">
                {photo.title}
              </h3>
              <div className="flex flex-wrap gap-1.5 mt-2 translate-y-4 group-hover:translate-y-0 transition-transform duration-300 delay-75">
                {photo.tags.slice(0, 5).map((tag) => (
                    <span 
                        key={tag} 
                        className="text-[10px] font-medium bg-white/20 backdrop-blur-md text-white px-2 py-0.5 rounded-full border border-white/10 shadow-sm"
                    >
                        #{tag}
                    </span>
                ))}
              </div>
            </div>

            {/* Normal Mode Buttons (Delete, Re-analyze & Score) - z-30 & pointer-events-auto */}
            {!isSelectionMode && (
                <>
                    {/* Delete Button */}
                    <button
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (window.confirm('确定要删除这张照片吗？')) {
                                onDelete(photo.id);
                            }
                        }}
                        className="absolute top-3 left-3 bg-black/60 hover:bg-rose-500 backdrop-blur-md p-2 rounded-full text-white border border-white/10 z-40 pointer-events-auto opacity-0 group-hover:opacity-100 transition-all duration-200 transform hover:scale-110 hover:shadow-lg"
                        title="删除作品"
                    >
                        <Trash2 size={16} />
                    </button>

                    {/* Re-analyze Button */}
                    <button
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onReanalyze(photo);
                        }}
                        disabled={isReanalyzing}
                        className={`absolute top-3 left-14 bg-black/60 hover:bg-indigo-500 backdrop-blur-md p-2 rounded-full text-white border border-white/10 z-40 pointer-events-auto transition-all duration-200 transform hover:shadow-lg ${isReanalyzing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 hover:scale-110'}`}
                        title="重新分析"
                    >
                        {isReanalyzing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
                    </button>
                    
                    {photo.score !== undefined && photo.score > 0 && (
                        <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full text-xs font-bold text-white border border-white/10 flex items-center gap-1 z-30 pointer-events-auto shadow-lg">
                            <span className="text-orange-500">★</span> {photo.score}
                        </div>
                    )}
                </>
            )}

          </div>
        );
      })}
    </div>
  );
};