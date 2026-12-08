import { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { getArtworkObjectUrl } from '../api/apiClient';
import { isValidAlbumId } from '../utils/musicLogic';

interface ArtworkProps {
  albumId: string | null | undefined;
  alt: string;
  size: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'square' | 'hero';
  shape?: 'rounded' | 'circle';
}

export function Artwork({ albumId, alt, size, shape = 'rounded' }: ArtworkProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);
    if (!isValidAlbumId(albumId)) {
      setSrc(null);
      return;
    }
    void getArtworkObjectUrl(albumId).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [albumId]);

  const iconSize =
    size === 'xl' || size === 'hero'
      ? 68
      : size === 'lg'
        ? 44
        : size === 'square'
          ? 44
          : size === 'md'
            ? 24
            : 18;

  return (
    <div className={`hm-artwork is-${size}${shape === 'circle' ? ' is-circle' : ''}`}>
      <Disc3 size={iconSize} aria-hidden="true" />
      {src && !failed && (
        <img
          src={src}
          alt={alt}
          className="hm-artwork-img"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
