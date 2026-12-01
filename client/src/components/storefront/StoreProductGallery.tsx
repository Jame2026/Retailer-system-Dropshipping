import React from 'react';

export interface StoreProductGalleryProps {
  title: string;
  activeImage: string;
  images: string[];
  onSelect: (img: string) => void;
}

export const StoreProductGallery: React.FC<StoreProductGalleryProps> = ({
  title,
  activeImage,
  images,
  onSelect,
}) => {
  return (
    <div className="p-6 bg-zinc-50 flex flex-col gap-3">
      <div className="aspect-square rounded-xl overflow-hidden bg-white border border-zinc-200">
        <img key={activeImage} src={activeImage} alt={title} className="w-full h-full object-contain p-2 transition-opacity duration-200 animate-backdrop-in" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.slice(0, 6).map((img) => (
            <button
              key={img}
              type="button"
              onClick={() => onSelect(img)}
              className={`w-14 h-14 rounded-lg overflow-hidden border-2 shrink-0 bg-white transition-all duration-150 ${
                activeImage === img ? 'border-zinc-900 scale-[1.03]' : 'border-zinc-200 opacity-75 hover:opacity-100'
              }`}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
