import { ListMusic } from 'lucide-react';
import type { LibraryTrack } from '../types/api';
import { isValidAlbumId } from '../utils/musicLogic';
import { Artwork } from './Artwork';

interface PlaylistCollageProps {
  trackIds: readonly string[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

export function PlaylistCollage({
  trackIds,
  libraryById,
  name,
  size = 'lg',
}: PlaylistCollageProps) {
  const uniqueAlbums: string[] = [];
  for (const fileId of trackIds) {
    const albumId = libraryById.get(fileId)?.album_id;
    if (isValidAlbumId(albumId) && !uniqueAlbums.includes(albumId)) {
      uniqueAlbums.push(albumId);
      if (uniqueAlbums.length === 4) break;
    }
  }

  if (uniqueAlbums.length === 0) {
    return (
      <div className={`hm-collage is-${size} is-empty`} aria-hidden="true">
        <ListMusic size={size === 'lg' ? 42 : size === 'md' ? 28 : 18} />
      </div>
    );
  }

  if (uniqueAlbums.length === 1) {
    return (
      <div className={`hm-collage is-${size} is-single`}>
        <Artwork albumId={uniqueAlbums[0]} alt={name} size="square" />
      </div>
    );
  }

  const cells = [
    uniqueAlbums[0],
    uniqueAlbums[1],
    uniqueAlbums[2] ?? uniqueAlbums[1],
    uniqueAlbums[3] ?? uniqueAlbums[0],
  ];

  return (
    <div className={`hm-collage is-${size} is-grid`} aria-hidden="true">
      {cells.map((albumId, idx) => (
        <div key={`${albumId}-${idx}`} className="hm-collage-cell">
          <Artwork albumId={albumId} alt="" size="square" />
        </div>
      ))}
    </div>
  );
}
