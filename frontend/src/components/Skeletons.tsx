export function BrowseSkeleton() {
  return (
    <div className="hm-skeleton-stack" aria-busy="true" aria-label="Loading catalogue">
      <div className="hm-release-grid">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="hm-release-card">
            <div className="hm-skel hm-skel-square" />
            <div className="hm-skel hm-skel-line is-w-75" />
            <div className="hm-skel hm-skel-line is-w-50 is-sm" />
          </div>
        ))}
      </div>

      <div className="hm-table-wrap mt-6">
        <div className="hm-skel-table">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="hm-skel-row">
              <div className="hm-skel hm-skel-avatar" />
              <div className="hm-skel-row-text">
                <div className="hm-skel hm-skel-line is-w-45" />
                <div className="hm-skel hm-skel-line is-w-25 is-sm" />
              </div>
              <div className="hm-skel hm-skel-line is-w-20 is-sm" />
              <div className="hm-skel hm-skel-btn" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ArtistsSkeleton() {
  return (
    <div className="hm-artist-grid" aria-busy="true" aria-label="Loading artists">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div key={idx} className="hm-artist-card is-skeleton">
          <div className="hm-artist-card-head">
            <div className="hm-skel hm-skel-avatar is-lg" />
            <div className="hm-skel-row-text">
              <div className="hm-skel hm-skel-line is-w-65" />
              <div className="hm-skel hm-skel-line is-w-40 is-sm" />
            </div>
          </div>
          <div className="hm-skel hm-skel-line is-w-100 is-sm" />
          <div className="hm-skel hm-skel-line is-w-80 is-sm" />
        </div>
      ))}
    </div>
  );
}

export function ArtistDetailSkeleton() {
  return (
    <div className="hm-skeleton-stack" aria-busy="true" aria-label="Loading artist detail">
      <div className="hm-artist-hero">
        <div className="hm-skel hm-skel-hero-art" />
        <div className="hm-artist-hero-body">
          <div className="hm-skel hm-skel-line is-w-25 is-sm" />
          <div className="hm-skel hm-skel-line is-w-50 is-title mt-3" />
          <div className="hm-skel hm-skel-line is-w-80 is-sm mt-3" />
        </div>
      </div>
      <div className="hm-table-wrap">
        <div className="hm-skel-table">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="hm-skel-row">
              <div className="hm-skel hm-skel-avatar" />
              <div className="hm-skel-row-text">
                <div className="hm-skel hm-skel-line is-w-45" />
                <div className="hm-skel hm-skel-line is-w-25 is-sm" />
              </div>
              <div className="hm-skel hm-skel-btn" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LibrarySkeleton() {
  return (
    <div className="hm-skeleton-stack" aria-busy="true" aria-label="Loading library">
      <div className="hm-panel hm-storage-bar-panel">
        <div className="hm-skel hm-skel-line is-w-35" />
        <div className="hm-skel hm-skel-bar" />
        <div className="hm-skel hm-skel-line is-w-60 is-sm" />
      </div>
      <div className="hm-table-wrap">
        <div className="hm-skel-table">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="hm-skel-row">
              <div className="hm-skel hm-skel-avatar" />
              <div className="hm-skel-row-text">
                <div className="hm-skel hm-skel-line is-w-45" />
                <div className="hm-skel hm-skel-line is-w-25 is-sm" />
              </div>
              <div className="hm-skel hm-skel-line is-w-20 is-sm" />
              <div className="hm-skel hm-skel-btn" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
