import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiClient, getArtworkObjectUrl } from './api/apiClient';
import { runtime, supports } from './api/capabilities';
import { createPlaybackLane } from './api/playback';
import { MobileBottomNav } from './components/MobileBottomNav';
import {
  AccessRequestModal,
  AddToPlaylistModal,
  AudioQualityModal,
  ConfirmModal,
  ExportWavModal,
  KeyboardShortcutsModal,
  StorageManagementModal,
} from './components/Modals';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import { PlayerBar } from './components/PlayerBar';
import { RightPanel } from './components/RightPanel';
import { Sidebar } from './components/Sidebar';
import { ToastHost } from './components/ToastHost';
import { TopBar } from './components/TopBar';
import { TrackMenuProvider, type TrackMenuActions } from './components/TrackActionMenu';
import type {
  AccessKind,
  AccessRequestItem,
  AlbumSummary,
  AppearanceMode,
  AppSettings,
  AppStateResponse,
  ArtistDetailResponse,
  ArtistSummary,
  ArtistTrackRelease,
  CatalogueTrack,
  HistoryEntry,
  IdentityResponse,
  LibraryTrack,
  OfflineStorageStats,
  OfflineVerifyResult,
  PlayerStatus,
  Playlist,
  RouteEntry,
  ToastItem,
  ViewId,
} from './types/api';
import {
  clampSeekFrame,
  createPlaylistId,
  findFavouritesPlaylist,
  isFavouritesName,
  formatBytes,
  resolveDisplayedFrame,
  shouldApplyPlayerUpdate,
  shouldClearPendingSeek,
  shuffleList,
  sortAlbumTracks,
  toggleTrackInFavourites,
  type PendingSeek,
} from './utils/musicLogic';
import {
  extractAmbientThemeFromBlobUrl,
  type AmbientThemeClass,
} from './utils/waveformAndTheme';
import { AlbumDetailView } from './views/AlbumDetailView';
import { ArtistStudioWorkspace } from './views/ArtistStudioViews';
import { ArtistDetailView, ArtistsGridView } from './views/ArtistsView';
import { BrowseView } from './views/BrowseView';
import { HistoryView } from './views/HistoryView';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { PlaylistsView } from './views/PlaylistsView';
import { QueueView } from './views/QueueView';
import { SearchView } from './views/SearchView';
import { Appearance, SettingsView } from './views/SettingsView';

const APPEARANCE_KEY = 'holochain_music_appearance';
const VALID_THEMES = new Set<AppearanceMode>([
  'ocean-dark',
  'obsidian',
  'amethyst-night',
  'daylight',
]);

function loadInitialAppearance(): AppearanceMode {
  try {
    const saved = window.localStorage.getItem(APPEARANCE_KEY) as AppearanceMode | null;
    if (saved && VALID_THEMES.has(saved)) return saved;
  } catch {
    // ignore restricted storage
  }
  return 'ocean-dark';
}

export default function App() {
  // Navigation history stack (opens directly to music-first Home)
  const [historyStack, setHistoryStack] = useState<RouteEntry[]>([
    { view: 'home', arg: null },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [showStudio, setShowStudio] = useState(runtime.kind === 'demo');
  const studioEnabled = supports('publishing') && showStudio;
  const route = historyStack[historyIndex];
  const currentRoute = (!studioEnabled && ['studio', 'publish', 'mytracks', 'requests'].includes(route?.view)
    ? undefined : route) ?? { view: 'home', arg: null };

  // Core backend state
  const [player, setPlayer] = useState<PlayerStatus | null>(null);
  const [queue, setQueue] = useState<string[]>([]);
  const [online, setOnline] = useState(false);
  const [browserConnection, setBrowserConnection] = useState<AppStateResponse['connection']>();
  const [networkStatus, setNetworkStatus] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const searchGeneration = useRef(0);
  const artistGeneration = useRef(0);
  const playerTrackRef = useRef<string | null>(null);
  const verificationGeneration = useRef(0);
  const libraryVerificationSnapshot = useRef('');
  const verificationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousAgent = useRef<string | null>(null);
  const [selfAgent, setSelfAgent] = useState<string | null>(null);

  // Domain collections
  const [library, setLibrary] = useState<LibraryTrack[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [catalogueTracks, setCatalogueTracks] = useState<CatalogueTrack[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CatalogueTrack[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [artistsLoading, setArtistsLoading] = useState(true);
  const [artistDetail, setArtistDetail] = useState<ArtistDetailResponse | null>(null);
  const [artistDetailLoading, setArtistDetailLoading] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const playlistSnapshot = useRef<Playlist[]>([]);
  const playlistLane = useMemo(createPlaybackLane, []);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [storageStats, setStorageStats] = useState<OfflineStorageStats | null>(null);
  const [storageLoading, setStorageLoading] = useState(false);

  // Artist Studio & Identity
  const [selfAlbums, setSelfAlbums] = useState<AlbumSummary[]>([]);
  const [selfTracks, setSelfTracks] = useState<ArtistTrackRelease[]>([]);
  const [artistRequests, setArtistRequests] = useState<AccessRequestItem[]>([]);
  const [identity, setIdentity] = useState<IdentityResponse | null>(null);

  // Verification cache
  const [verifiedMap, setVerifiedMap] = useState<Map<string, OfflineVerifyResult>>(new Map());

  const invalidateVerification = useCallback(() => {
    verificationGeneration.current++;
    if (verificationTimer.current) clearTimeout(verificationTimer.current);
    setVerifiedMap(new Map());
  }, []);

  // Shell & overlay state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [audioQualityOpen, setAudioQualityOpen] = useState(false);
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [syncingGrants, setSyncingGrants] = useState(false);
  const [appearance, setAppearance] = useState<AppearanceMode>(loadInitialAppearance);
  const [ambientTheme, setAmbientTheme] = useState<AmbientThemeClass>('theme-ocean');

  // Single deduplicated toast
  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modal targets
  const [accessModalTrack, setAccessModalTrack] = useState<CatalogueTrack | null>(null);
  const [exportModalTrack, setExportModalTrack] = useState<LibraryTrack | null>(null);
  const [playlistModalTrack, setPlaylistModalTrack] = useState<LibraryTrack | null>(null);
  const [removeDownloadTarget, setRemoveDownloadTarget] = useState<LibraryTrack | null>(null);
  const [deletePlaylistTarget, setDeletePlaylistTarget] = useState<Playlist | null>(null);
  const [shutdownConfirmOpen, setShutdownConfirmOpen] = useState(false);

  // Ordered player state refs
  const lastSeqRef = useRef<number>(-1);
  const pendingSeekRef = useRef<PendingSeek | null>(null);
  const [pendingSeek, setPendingSeek] = useState<PendingSeek | null>(null);
  const seekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const volTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPlayerErrRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const libraryById = useMemo(
    () => new Map(library.flatMap((t) => [[t.file_id, t], [t.track_key, t]] as const)),
    [library],
  );

  const currentTrack = player?.track_key ? libraryById.get(player.track_key) : undefined;
  const pendingRequestCount = useMemo(
    () => artistRequests.filter((r) => !r.granted).length,
    [artistRequests],
  );

  const selfProfile = useMemo(
    () => artists.find((a) => a.agent === selfAgent) ?? null,
    [artists, selfAgent],
  );

  const favouriteIds = useMemo(() => {
    const fav = findFavouritesPlaylist(playlists);
    return new Set(fav?.tracks.map((id) => libraryById.get(id)?.file_id ?? id) ?? []);
  }, [libraryById, playlists]);

  const offlineTracks = useMemo(
    () => library.filter((t) => t.offline_ready),
    [library],
  );

  // Single deduplicated toast helper (replaces previous toast cleanly)
  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToast({ id, message, tone });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  // Appearance theme attribute (zero inline styles)
  useEffect(() => {
    if (appearance === 'ocean-dark') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', appearance);
    }
    try {
      window.localStorage.setItem(APPEARANCE_KEY, appearance);
    } catch {
      // ignore storage errors
    }
  }, [appearance]);

  // CSP-safe Ambient Colour Theming from current track artwork
  useEffect(() => {
    let active = true;
    const albumId = currentTrack?.album_id;
    if (!albumId) {
      setAmbientTheme('theme-slate');
      return;
    }
    void getArtworkObjectUrl(albumId)
      .then((blobUrl) => extractAmbientThemeFromBlobUrl(blobUrl))
      .then((theme) => {
        if (active) setAmbientTheme(theme);
      });
    return () => {
      active = false;
    };
  }, [currentTrack?.album_id]);

  const cancelSeek = useCallback(() => {
    if (seekTimerRef.current) clearTimeout(seekTimerRef.current);
    seekTimerRef.current = null;
    pendingSeekRef.current = null;
    setPendingSeek(null);
  }, []);

  // Ordered player state update
  const applyPlayerStatus = useCallback(
    (incoming: PlayerStatus | null | undefined) => {
      if (!shouldApplyPlayerUpdate(incoming, lastSeqRef.current) || !incoming) return;
      if (incoming.track_key !== playerTrackRef.current) cancelSeek();
      playerTrackRef.current = incoming.track_key;
      lastSeqRef.current = incoming.seq;
      setPlayer(incoming);

      if (shouldClearPendingSeek(incoming, pendingSeekRef.current)) {
        pendingSeekRef.current = null;
        setPendingSeek(null);
      }

      if (incoming.state === 'error' && incoming.error && lastPlayerErrRef.current !== incoming.error) {
        pushToast(incoming.error, 'error');
      }
      lastPlayerErrRef.current = incoming.error;
    },
    [cancelSeek, pushToast],
  );

  // Data refresh helpers
  const refreshLibrary = useCallback(async () => {
    try {
      const res = await apiClient.getLibrary();
      const snapshot = JSON.stringify(res.tracks.map((track) => [
        track.file_id, track.grant_kind, track.grant_expires_at, track.playable, track.complete,
        track.download?.state, track.download?.available_chunks,
      ]));
      if (libraryVerificationSnapshot.current !== snapshot) {
        libraryVerificationSnapshot.current = snapshot;
        invalidateVerification();
      }
      setLibrary(res.tracks);
    } catch {
      // ignore transient offline error
    } finally {
      setLibraryLoading(false);
    }
  }, [invalidateVerification]);

  const refreshStorage = useCallback(async () => {
    if (!supports('offlineDownload')) return;
    setStorageLoading(true);
    try {
      const stats = await apiClient.getOfflineStorage();
      setStorageStats(stats);
    } catch {
      // ignore
    } finally {
      setStorageLoading(false);
    }
  }, []);

  const refreshPlaylists = useCallback(async () => {
    if (!supports('playlists')) return;
    try {
      await playlistLane(async () => {
        const res = await apiClient.getPlaylists();
        playlistSnapshot.current = res.playlists;
        setPlaylists(res.playlists);
      });
    } catch {
      // The next successful refresh reconciles with native storage.
    }
  }, [playlistLane]);

  const refreshHistory = useCallback(async () => {
    try {
      const res = await apiClient.getHistory();
      setHistoryEntries(res.history);
    } catch {
      // ignore
    }
  }, []);

  const refreshArtistRequests = useCallback(async () => {
    try {
      const res = await apiClient.getArtistRequests();
      setArtistRequests(res.requests);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!studioEnabled || !online) return;
    void refreshArtistRequests();
    const timer = setInterval(refreshArtistRequests, 30000);
    return () => clearInterval(timer);
  }, [studioEnabled, online, refreshArtistRequests]);

  const refreshBrowse = useCallback(async () => {
    setCatalogueLoading(true);
    try {
      const res = await apiClient.browseCatalogue();
      setCatalogueTracks(res.tracks);
    } catch {
      // ignore
    } finally {
      setCatalogueLoading(false);
    }
  }, []);

  const refreshArtists = useCallback(async () => {
    setArtistsLoading(true);
    try {
      const res = await apiClient.getArtists();
      setArtists(res.artists);
    } catch {
      // ignore
    } finally {
      setArtistsLoading(false);
    }
  }, []);

  const refreshArtistDetail = useCallback(
    async (agent: string) => {
      const generation = ++artistGeneration.current;
      setArtistDetail(null);
      setArtistDetailLoading(true);
      try {
        const res = await apiClient.getArtist(agent);
        if (generation === artistGeneration.current) setArtistDetail(res);
      } catch (err) {
        if (generation === artistGeneration.current) pushToast(err instanceof Error ? err.message : 'Unable to load artist', 'error');
      } finally {
        if (generation === artistGeneration.current) setArtistDetailLoading(false);
      }
    },
    [pushToast],
  );

  const refreshStudioData = useCallback(async () => {
    try {
      const [albumsRes, tracksRes, reqRes] = await Promise.all([
        apiClient.getArtistAlbums(),
        apiClient.getArtistTracks(),
        apiClient.getArtistRequests(),
      ]);
      setSelfAlbums(albumsRes.albums);
      setSelfTracks(tracksRes.tracks);
      setArtistRequests(reqRes.requests);
    } catch {
      // ignore
    }
  }, []);

  const refreshIdentity = useCallback(async () => {
    if (runtime.kind === 'browser') return;
    try {
      const id = await apiClient.getIdentity();
      setIdentity(id);
    } catch {
      // ignore
    }
  }, []);

  // Navigation helpers
  const navigateTo = useCallback(
    (view: ViewId, arg: string | null = null) => {
      if (!studioEnabled && ['studio', 'publish', 'mytracks', 'requests'].includes(view)) return;
      if (!supports('playlists') && view === 'playlists') return;
      setHistoryStack((prev) => {
        const current = prev[historyIndex];
        if (current && current.view === view && current.arg === arg) return prev;
        const sliced = prev.slice(0, historyIndex + 1);
        const next = [...sliced, { view, arg }];
        setHistoryIndex(next.length - 1);
        return next;
      });
      mainRef.current?.scrollTo({ top: 0 });
    },
    [historyIndex, studioEnabled],
  );

  const goBack = useCallback(() => {
    setHistoryIndex((idx) => Math.max(0, idx - 1));
  }, []);

  const goForward = useCallback(() => {
    setHistoryIndex((idx) => Math.min(historyStack.length - 1, idx + 1));
  }, [historyStack.length]);

  const runSearch = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (trimmed.length < 2) return;
      const generation = ++searchGeneration.current;
      setSearchResults([]);
      setSearchQuery(trimmed);
      navigateTo('search', trimmed);
      setSearchLoading(true);
      try {
        const res = await apiClient.searchCatalogue(trimmed);
        if (generation === searchGeneration.current) setSearchResults(res.tracks);
      } catch (err) {
        if (generation === searchGeneration.current) pushToast(err instanceof Error ? err.message : 'Search failed', 'error');
      } finally {
        if (generation === searchGeneration.current) setSearchLoading(false);
      }
    },
    [navigateTo, pushToast],
  );

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout>;
    let connected = false;
    let networkReady = false;
    let nextLibraryRefresh = 0;

    async function pollState() {
      try {
        const state = await apiClient.getState();
        if (!mounted) return;
        setConnectionError(null);
        setOnline(state.online);
        setNetworkStatus(state.online ? null : state.status);
        if (state.connection) setBrowserConnection(state.connection);
        if (runtime.kind === 'native') setShowStudio(state.show_artist_studio ?? true);
        setSelfAgent(state.agent);
        setQueue(state.queue);
        if (!connected || previousAgent.current !== state.agent) {
          previousAgent.current = state.agent;
          invalidateVerification();
          void Promise.all([refreshPlaylists(), refreshHistory(), refreshStorage(), refreshIdentity()]);
        }
        if (state.online && !networkReady) void Promise.all([refreshBrowse(), refreshArtists()]);
        if (Date.now() >= nextLibraryRefresh) {
          nextLibraryRefresh = Date.now() + 4_000;
          void refreshLibrary();
        }
        connected = true;
        networkReady = state.online;
        applyPlayerStatus(state.player);
      } catch (err) {
        if (!mounted) return;
        if (connected) invalidateVerification();
        connected = false;
        networkReady = false;
        lastSeqRef.current = -1;
        nextLibraryRefresh = 0;
        cancelSeek();
        if (volTimerRef.current) clearTimeout(volTimerRef.current);
        setPlayer(null);
        setOnline(false);
        setConnectionError(err instanceof Error ? err.message : 'Connection to Music was lost.');
      } finally {
        if (mounted) timer = setTimeout(pollState, document.hidden || !connected ? 3_000 : 500);
      }
    }
    void pollState();
    return () => {
      mounted = false;
      clearTimeout(timer);
      if (seekTimerRef.current) clearTimeout(seekTimerRef.current);
      if (volTimerRef.current) clearTimeout(volTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (verificationTimer.current) clearTimeout(verificationTimer.current);
    };
  }, [applyPlayerStatus, cancelSeek, invalidateVerification, refreshLibrary, refreshBrowse,
    refreshArtists, refreshPlaylists, refreshHistory, refreshStorage, refreshIdentity]);

  const connectBrowser = useCallback(() => {
    void apiClient.connect?.().catch(error => setConnectionError(error.message));
  }, []);

  useEffect(() => {
    if (runtime.kind === 'browser') connectBrowser();
  }, [connectBrowser]);

  // Route-specific data refresh
  useEffect(() => {
    const { view, arg } = currentRoute;
    if (view === 'home') {
      void refreshHistory();
    } else if (view === 'browse') {
      void refreshBrowse();
    } else if (view === 'artists') {
      void refreshArtists();
    } else if (view === 'artist' && arg) {
      void refreshArtistDetail(arg);
    } else if (view === 'library') {
      void refreshLibrary();
      void refreshStorage();
    } else if (view === 'playlists') {
      void refreshPlaylists();
    } else if (view === 'history') {
      void refreshHistory();
    } else if (
      view === 'studio' ||
      view === 'publish' ||
      view === 'mytracks' ||
      view === 'requests'
    ) {
      void refreshStudioData();
      void refreshArtists();
    } else if (view === 'settings') {
      void refreshIdentity();
    }
  }, [
    currentRoute,
    refreshBrowse,
    refreshArtists,
    refreshArtistDetail,
    refreshLibrary,
    refreshStorage,
    refreshPlaylists,
    refreshHistory,
    refreshStudioData,
    refreshIdentity,
  ]);

  // Playback command handlers
  const handlePlayFile = useCallback(
    async (fileId: string) => {
      try {
        cancelSeek();
        const status = await apiClient.play(fileId);
        applyPlayerStatus(status);
        void refreshLibrary();
        void refreshHistory();
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Unable to start playback', 'error');
        return false;
      }
    },
    [applyPlayerStatus, cancelSeek, pushToast, refreshLibrary, refreshHistory],
  );

  const handleTogglePlayPause = useCallback(async () => {
    if (!player?.track_key) return;
    try {
      let status: PlayerStatus;
      if (player.state === 'playing' || player.state === 'buffering') {
        status = await apiClient.pause();
      } else if (player.state === 'paused') {
        status = await apiClient.resume();
      } else {
        status = await apiClient.play(player.track_key);
      }
      applyPlayerStatus(status);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Playback action failed', 'error');
    }
  }, [player, applyPlayerStatus, pushToast]);

  const requestSeekFrame = useCallback(
    (targetFrame: number) => {
      if (!player || !player.total_frames) return;
      const clamped = clampSeekFrame(targetFrame, player.total_frames);
      const nextPending: PendingSeek = { frame: clamped };
      pendingSeekRef.current = nextPending;
      setPendingSeek(nextPending);

      if (seekTimerRef.current) clearTimeout(seekTimerRef.current);
      seekTimerRef.current = setTimeout(async () => {
        if (playerTrackRef.current !== player.track_key) return;
        try {
          const status = await apiClient.seek(clamped);
          if (pendingSeekRef.current === nextPending) {
            pendingSeekRef.current = { frame: clamped, sentSeq: status.seq };
            setPendingSeek({ frame: clamped, sentSeq: status.seq });
          }
          applyPlayerStatus(status);
        } catch (err) {
          pendingSeekRef.current = null;
          setPendingSeek(null);
          pushToast(err instanceof Error ? err.message : 'Seek failed', 'error');
        }
      }, 100);
    },
    [player, applyPlayerStatus, pushToast],
  );

  const handleNudge = useCallback(
    (seconds: number) => {
      if (!player || !player.total_frames || !player.sample_rate) return;
      const baseFrame = resolveDisplayedFrame(player, pendingSeekRef.current);
      requestSeekFrame(baseFrame + seconds * player.sample_rate);
    },
    [player, requestSeekFrame],
  );

  const handleNext = useCallback(async () => {
    try {
      cancelSeek();
      const status = await apiClient.nextTrack();
      applyPlayerStatus(status);
      const latest = await apiClient.getState();
      setQueue(latest.queue);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to skip to next track', 'error');
    }
  }, [applyPlayerStatus, cancelSeek, pushToast]);

  const handleVolumeChange = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setPlayer((prev) => (prev ? { ...prev, volume: clamped } : prev));
      if (volTimerRef.current) clearTimeout(volTimerRef.current);
      volTimerRef.current = setTimeout(async () => {
        try {
          const status = await apiClient.setVolume(clamped);
          applyPlayerStatus(status);
        } catch (err) {
          pushToast(err instanceof Error ? err.message : 'Volume change failed', 'error');
        }
      }, 90);
    },
    [applyPlayerStatus, pushToast],
  );

  const handleUpdateQueue = useCallback(
    async (items: string[], successMessage?: string) => {
      try {
        const res = await apiClient.setQueue(items);
        setQueue(res.queue);
        if (successMessage) pushToast(successMessage, 'success');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to update Up Next', 'error');
      }
    },
    [pushToast],
  );

  const handleSilentReorderQueue = useCallback(
    (items: string[]) => { void handleUpdateQueue(items); },
    [handleUpdateQueue],
  );

  const handleShuffleQueue = useCallback(() => {
    if (queue.length < 2) return;
    const shuffled = shuffleList(queue);
    void handleUpdateQueue(shuffled, 'Queue shuffled');
  }, [queue, handleUpdateQueue]);

  const handlePlayTracks = useCallback(
    async (fileIds: string[], shuffle = false) => {
      const playable = fileIds.map((id) => libraryById.get(id)).filter((track) => track?.playable).map((track) => track!.file_id);
      if (playable.length === 0) {
        pushToast('No playable tracks available yet.', 'info');
        return;
      }
      const order = shuffle ? shuffleList(playable) : playable;
      if (await handlePlayFile(order[0])) await handleUpdateQueue(order.slice(1));
    },
    [libraryById, handlePlayFile, handleUpdateQueue, pushToast],
  );

  const albumCatalogueTracks = useMemo(() => {
    const tracks = new Map(catalogueTracks.map(track => [track.file_id, track]));
    for (const track of [...searchResults, ...(artistDetail?.tracks ?? [])]) {
      const album = artistDetail?.albums.find(row => row.album_id === track.album_id);
      tracks.set(track.file_id, { ...track, album_title: album?.title ?? track.album_title ?? null });
    }
    return [...tracks.values()];
  }, [artistDetail, catalogueTracks, searchResults]);

  const handlePlayAlbum = useCallback(
    (albumId: string) => {
      const source = albumCatalogueTracks.some(track => track.album_id === albumId) ? albumCatalogueTracks : library;
      const albumTracks = sortAlbumTracks(source.filter((t) => t.album_id === albumId));
      const ids = albumTracks.map((t) => t.file_id);
      void handlePlayTracks(ids, false);
    },
    [albumCatalogueTracks, library, handlePlayTracks],
  );

  const handlePlayNext = useCallback(
    (fileId: string) => {
      const track = libraryById.get(fileId);
      void handleUpdateQueue(
        [fileId, ...queue],
        `"${track?.title ?? 'Track'}" will play next`,
      );
    },
    [queue, libraryById, handleUpdateQueue],
  );

  const handleAddToQueue = useCallback(
    (fileId: string) => {
      const track = libraryById.get(fileId);
      void handleUpdateQueue(
        [...queue, fileId],
        `Added "${track?.title ?? 'track'}" to Up Next`,
      );
    },
    [queue, libraryById, handleUpdateQueue],
  );

  // Access updates & offline management
  const handleSyncGrants = useCallback(async () => {
    setSyncingGrants(true);
    try {
      invalidateVerification();
      const res = await apiClient.syncGrants();
      await refreshLibrary();
      if (res.new_grants > 0) {
        pushToast(
          `${res.new_grants} new ${res.new_grants === 1 ? 'release' : 'releases'} ready to play`,
          'success',
        );
      } else {
        pushToast('No new grants received. Pending requests still require artist approval and delivery.', 'info');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to check for access updates', 'error');
    } finally {
      setSyncingGrants(false);
    }
  }, [invalidateVerification, refreshLibrary, pushToast]);

  const handleRequestAccessSubmit = useCallback(
    async (trackKey: string, kind: AccessKind, note: string) => {
      try {
        const res = await apiClient.requestAccess(trackKey, kind, note || undefined);
        await refreshLibrary();
        pushToast(
          res.queued
            ? 'Artist is offline — your request will be delivered automatically'
            : 'Access request sent directly to the artist',
          'success',
        );
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Access request failed', 'error');
        return false;
      }
    },
    [refreshLibrary, pushToast],
  );

  const handleDownload = useCallback(
    async (fileId: string) => {
      try {
        invalidateVerification();
        const res = await apiClient.download(fileId);
        await Promise.all([refreshLibrary(), refreshStorage()]);
        pushToast(
          res.state === 'complete'
            ? 'Saved for offline listening'
            : 'Saving lossless copy to this device…',
          'info',
        );
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Download failed', 'error');
      }
    },
    [invalidateVerification, refreshLibrary, refreshStorage, pushToast],
  );

  const handleVerifyOffline = useCallback(
    async (fileId: string) => {
      try {
        const generation = verificationGeneration.current;
        const result = await apiClient.verifyOffline(fileId);
        if (generation !== verificationGeneration.current) return;
        if (verificationTimer.current) clearTimeout(verificationTimer.current);
        verificationTimer.current = setTimeout(invalidateVerification, 30_000);
        setVerifiedMap((prev) => {
          const next = new Map(prev);
          next.set(fileId, result);
          return next;
        });
        pushToast(
          result.state === 'ready' ? 'Offline copy verified' : result.message,
          result.state === 'ready' ? 'success' : 'error',
        );
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Verification failed', 'error');
      }
    },
    [invalidateVerification, pushToast],
  );

  const handleConfirmRemoveDownload = useCallback(async () => {
    if (!removeDownloadTarget) return;
    try {
      invalidateVerification();
      const res = await apiClient.removeOffline(removeDownloadTarget.file_id);
      setVerifiedMap((prev) => {
        const next = new Map(prev);
        next.delete(removeDownloadTarget.file_id);
        return next;
      });
      await Promise.all([refreshLibrary(), refreshStorage()]);
      pushToast(
        `Freed ${formatBytes(res.removed_bytes)}. Your permanent access remains intact.`,
        'success',
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not remove file', 'error');
    }
  }, [removeDownloadTarget, invalidateVerification, refreshLibrary, refreshStorage, pushToast]);

  const handleExportWav = useCallback(
    async (fileId: string, destinationPath: string) => {
      try {
        const res = await apiClient.exportWav(fileId, destinationPath);
        pushToast(`Exported audio file to ${res.exported}`, 'success');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Audio export failed', 'error');
      }
    },
    [pushToast],
  );

  const editPlaylists = useCallback(
    async (edit: (current: Playlist[]) => { playlists: Playlist[]; message?: string } | null) => {
      try {
        await playlistLane(async () => {
          const change = edit(playlistSnapshot.current);
          if (!change) return;
          const result = await apiClient.savePlaylists(change.playlists);
          playlistSnapshot.current = result.playlists;
          setPlaylists(result.playlists);
          if (change.message) pushToast(change.message, 'success');
        });
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Could not save playlist', 'error');
      }
    },
    [playlistLane, pushToast],
  );

  const handleToggleFavourite = useCallback((fileId: string) => {
    void editPlaylists((current) => {
      const favourites = findFavouritesPlaylist(current);
      const reference = favourites?.tracks.find((id) => (libraryById.get(id)?.file_id ?? id) === fileId);
      const result = toggleTrackInFavourites(current, reference ?? fileId);
      return { playlists: result.playlists, message: result.added ? 'Saved to Favourites' : 'Removed from Favourites' };
    });
  }, [editPlaylists, libraryById]);

  const createPlaylist = useCallback((name: string, tracks: string[]) => editPlaylists((current) => {
    if (isFavouritesName(name)) {
      pushToast('Use Save to Favourites to add music to your Favourites collection.', 'info');
      return null;
    }
    return { playlists: [...current, { id: createPlaylistId(), name, tracks }], message: `Created "${name}"` };
  }), [editPlaylists, pushToast]);

  const handleCreatePlaylist = useCallback((name: string) => createPlaylist(name, []), [createPlaylist]);
  const handleCreateAndAddToPlaylist = useCallback(
    (name: string, fileId: string) => createPlaylist(name, [fileId]), [createPlaylist],
  );

  const handleRenamePlaylist = useCallback((playlistId: string, name: string) => editPlaylists((current) => {
    if (isFavouritesName(name) || isFavouritesName(current.find((p) => p.id === playlistId)?.name ?? '')) {
      pushToast('The Favourites collection has a reserved name.', 'info');
      return null;
    }
    return { playlists: current.map((p) => p.id === playlistId ? { ...p, name } : p), message: `Renamed playlist to "${name}"` };
  }), [editPlaylists, pushToast]);

  const handleConfirmDeletePlaylist = useCallback(async () => {
    if (!deletePlaylistTarget) return;
    await editPlaylists((current) => ({
      playlists: current.filter((p) => p.id !== deletePlaylistTarget.id),
      message: `Deleted "${deletePlaylistTarget.name}"`,
    }));
  }, [deletePlaylistTarget, editPlaylists]);

  const handleUpdatePlaylistTracks = useCallback(
    (playlistId: string, tracks: string[], silent = false) => editPlaylists((current) => ({
      playlists: current.map((p) => p.id === playlistId ? { ...p, tracks } : p),
      message: silent ? undefined : 'Playlist updated',
    })), [editPlaylists],
  );

  const handleAddTrackToPlaylist = useCallback(
    (playlistId: string, fileId: string) => editPlaylists((current) => {
      const target = current.find((p) => p.id === playlistId);
      if (!target) return null;
      if (target.tracks.includes(fileId)) {
        pushToast(`Already in "${target.name}"`, 'info');
        return null;
      }
      return {
        playlists: current.map((p) => p.id === playlistId ? { ...p, tracks: [...p.tracks, fileId] } : p),
        message: `Added to "${target.name}"`,
      };
    }), [editPlaylists, pushToast],
  );

  const handlePlayPlaylist = useCallback(
    async (playlist: Playlist, shuffle = false) => {
      await handlePlayTracks(playlist.tracks, shuffle);
    },
    [handlePlayTracks],
  );

  const handleQueuePlaylist = useCallback(
    (playlist: Playlist) => {
      const playable = playlist.tracks.map((id) => libraryById.get(id)).filter((track) => track?.playable).map((track) => track!.file_id);
      if (playable.length === 0) {
        pushToast('No playable tracks in this playlist.', 'info');
        return;
      }
      void handleUpdateQueue(
        [...queue, ...playable],
        `Added "${playlist.name}" to Up Next`,
      );
    },
    [libraryById, queue, handleUpdateQueue, pushToast],
  );

  // Artist Studio & Settings
  const handleSaveProfile = useCallback(
    async (displayName: string, biography: string) => {
      try {
        await apiClient.saveArtistProfile(displayName, biography);
        await Promise.all([refreshArtists(), refreshBrowse(), refreshLibrary()]);
        pushToast('Artist profile saved', 'success');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Could not save profile', 'error');
      }
    },
    [refreshArtists, refreshBrowse, refreshLibrary, pushToast],
  );

  const handleCreateAlbum = useCallback(
    async (payload: { title: string; release_date?: string; artwork_path?: string }) => {
      try {
        const album = await apiClient.createAlbum(payload);
        await refreshStudioData();
        pushToast(`Created album "${payload.title}"`, 'success');
        return album;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Could not create album', 'error');
        return null;
      }
    },
    [refreshStudioData, pushToast],
  );

  const handlePublishTrack = useCallback(
    async (payload: {
      path: string;
      title: string;
      album_id?: string;
      track_number?: number;
      rights_basis?: string;
    }) => {
      try {
        await apiClient.publishTrack(payload);
        await Promise.all([refreshStudioData(), refreshLibrary(), refreshBrowse()]);
        pushToast(`Published "${payload.title}"`, 'success');
        return true;
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Publish failed', 'error');
        return false;
      }
    },
    [refreshStudioData, refreshLibrary, refreshBrowse, pushToast],
  );

  const handleGrantRequest = useCallback(
    async (requestHash: string, kind: AccessKind) => {
      try {
        const res = await apiClient.grantArtistRequest(requestHash, kind);
        await refreshArtistRequests();
        pushToast(
          res.queued
            ? 'Access approved — will deliver when listener reconnects'
            : `Approved ${kind === 'stream' ? '24h streaming access' : 'permanent access'}`,
          'success',
        );
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Failed to approve request', 'error');
      }
    },
    [refreshArtistRequests, pushToast],
  );

  const handleSaveSettings = useCallback(
    async (changes: Partial<AppSettings>) => {
      try {
        const res = await apiClient.saveSettings(changes);
        if (typeof res.settings.show_artist_studio === 'boolean') setShowStudio(res.settings.show_artist_studio);
        setIdentity((prev) => (prev ? { ...prev, settings: res.settings } : prev));
        pushToast('Settings saved', 'success');
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Settings validation failed', 'error');
      }
    },
    [pushToast],
  );

  const handleCopyText = useCallback(
    async (label: string, value: string) => {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(value);
          pushToast(`${label} copied`, 'success');
          return;
        }
      } catch {
        // fallback below
      }
      try {
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', 'true');
        area.className = 'hm-sr-only';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) {
          pushToast(`${label} copied`, 'success');
          return;
        }
      } catch {
        // ignore
      }
      pushToast('Copy unavailable', 'error');
    },
    [pushToast],
  );

  const handleConfirmShutdown = useCallback(async () => {
    try {
      await apiClient.shutdown();
      setOnline(false);
      pushToast('Closing Holochain Music…', 'info');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Shutdown failed', 'error');
    }
  }, [pushToast]);

  const openArtist = useCallback(
    (agent: string) => navigateTo('artist', agent),
    [navigateTo],
  );

  const openAlbum = useCallback(
    (albumId: string) => {
      const known = albumCatalogueTracks.find(track => track.album_id === albumId)
        ?? library.find(track => track.album_id === albumId);
      if (online && known && !artistDetail?.albums.some(album => album.album_id === albumId)) {
        void refreshArtistDetail(known.artist_agent);
      }
      navigateTo('album', albumId);
    },
    [albumCatalogueTracks, artistDetail, library, navigateTo, online, refreshArtistDetail],
  );

  // Shared TrackActionMenu callbacks
  const menuActions = useMemo<TrackMenuActions>(
    () => ({
      playlists,
      online,
      selfAgent,
      favouriteIds,
      onToggleFavourite: handleToggleFavourite,
      onPlayNext: handlePlayNext,
      onAddToQueue: handleAddToQueue,
      onAddTrackToPlaylist: handleAddTrackToPlaylist,
      onOpenAddToPlaylistModal: setPlaylistModalTrack,
      onDownload: handleDownload,
      onVerifyOffline: handleVerifyOffline,
      onOpenExportWav: setExportModalTrack,
      onRequestRemoveDownload: setRemoveDownloadTarget,
      onOpenRequestPerpetual: setAccessModalTrack,
      onOpenArtist: openArtist,
      onOpenAlbum: openAlbum,
    }),
    [
      playlists,
      online,
      selfAgent,
      favouriteIds,
      handleToggleFavourite,
      handlePlayNext,
      handleAddToQueue,
      handleAddTrackToPlaylist,
      handleDownload,
      handleVerifyOffline,
      openArtist,
      openAlbum,
    ],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? '';
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (e.key === 'Escape') {
        if (shortcutsOpen) setShortcutsOpen(false);
        else if (audioQualityOpen) setAudioQualityOpen(false);
        else if (storageModalOpen) setStorageModalOpen(false);
        else if (accessModalTrack) setAccessModalTrack(null);
        else if (exportModalTrack) setExportModalTrack(null);
        else if (playlistModalTrack) setPlaylistModalTrack(null);
        else if (removeDownloadTarget) setRemoveDownloadTarget(null);
        else if (deletePlaylistTarget) setDeletePlaylistTarget(null);
        else if (shutdownConfirmOpen) setShutdownConfirmOpen(false);
        else if (nowPlayingOpen) setNowPlayingOpen(false);
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === '/') {
        e.preventDefault();
        if (nowPlayingOpen) setNowPlayingOpen(false);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault();
        void handleTogglePlayPause();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleNudge(-10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNudge(10);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange((player?.volume ?? 0.85) + 0.05);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange((player?.volume ?? 0.85) - 0.05);
      } else if (e.key.toLowerCase() === 'n' && queue.length > 0) {
        e.preventDefault();
        void handleNext();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setNowPlayingOpen((prev) => !prev);
      } else if (e.key.toLowerCase() === 'q') {
        e.preventDefault();
        setRightPanelOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsOpen,
    audioQualityOpen,
    storageModalOpen,
    accessModalTrack,
    exportModalTrack,
    playlistModalTrack,
    removeDownloadTarget,
    deletePlaylistTarget,
    shutdownConfirmOpen,
    nowPlayingOpen,
    handleTogglePlayPause,
    handleNudge,
    handleVolumeChange,
    handleNext,
    player?.volume,
    queue.length,
  ]);

  const isCurrentFavourite = Boolean(currentTrack && favouriteIds.has(currentTrack.file_id));

  const studioInitialTab =
    currentRoute.view === 'requests'
      ? 'requests'
      : currentRoute.view === 'mytracks'
        ? 'releases'
        : 'publish';

  return (
    <TrackMenuProvider>
      <div
        className={`hm-app ${ambientTheme}${sidebarCollapsed ? ' is-sidebar-collapsed' : ''}${rightPanelOpen ? ' has-right-panel' : ''}`}
        data-ambient-theme={ambientTheme}
        data-runtime={runtime.kind}
        data-network-ready={online}
        data-player-state={player?.state}
        data-played-frames={player?.audio_output?.frames_played}
        data-total-frames={player?.total_frames}
        data-underruns={player?.audio_output?.underruns}
        data-verified-chunks={player?.audio_output?.chunks_verified}
      >
        <a href="#hm-main-content" className="hm-skip-link">
          Skip to content
        </a>

        <Sidebar
          currentView={currentRoute.view}
          currentArg={currentRoute.arg}
          collapsed={sidebarCollapsed}
          studioEnabled={studioEnabled}
          pendingRequestCount={pendingRequestCount}
          playlists={playlists}
          onToggleCollapsed={() => setSidebarCollapsed((c) => !c)}
          onNavigate={(view, arg = null) => navigateTo(view, arg)}
          onDropTrackOnPlaylist={(playlistId, fileId) =>
            void handleAddTrackToPlaylist(playlistId, fileId)
          }
        />

        <div className="hm-workspace">
          <TopBar
            canGoBack={historyIndex > 0}
            canGoForward={historyIndex < historyStack.length - 1}
            searchQuery={searchQuery}
            searchInputRef={searchInputRef}
            syncingGrants={syncingGrants}
            online={online}
            rightPanelOpen={rightPanelOpen}
            onBack={goBack}
            onForward={goForward}
            onSearchChange={setSearchQuery}
            onSearchSubmit={runSearch}
            onSyncGrants={handleSyncGrants}
            onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
            onOpenSettings={() => navigateTo('settings', null)}
          />

          <main id="hm-main-content" ref={mainRef} className="hm-main" tabIndex={-1}>
            {runtime.kind === 'demo' && <p className="hm-runtime-notice" role="status">Demonstration · sample music and identities</p>}
            {connectionError && !(runtime.kind === 'browser' && currentRoute.view === 'settings') && <p className="hm-runtime-notice" role="alert">{connectionError}</p>}
            {!connectionError && networkStatus && !(runtime.kind === 'browser' && currentRoute.view === 'settings') && <p className="hm-runtime-notice" role="status">{networkStatus}</p>}
            {runtime.kind === 'browser' && currentRoute.view !== 'settings' && !online &&
              <button type="button" className="hm-btn" onClick={connectBrowser}>Connect browser</button>}
            <div className="hm-main-inner">
              {currentRoute.view === 'home' && (
                <HomeView
                  online={online}
                  loading={catalogueLoading && libraryLoading}
                  catalogueTracks={catalogueTracks}
                  library={library}
                  libraryById={libraryById}
                  artists={artists}
                  history={historyEntries}
                  onPlay={handlePlayFile}
                  onPlayAlbum={handlePlayAlbum}
                  onOpenAlbum={openAlbum}
                  onOpenArtist={openArtist}
                  onOpenRequestAccess={setAccessModalTrack}
                  onSeeAllRecent={() => navigateTo('history', null)}
                  onSeeAllDiscover={() => navigateTo('browse', null)}
                  onSeeAllArtists={() => navigateTo('artists', null)}
                  onGoLibrary={() => navigateTo('library', null)}
                />
              )}

              {currentRoute.view === 'browse' && (
                <BrowseView
                  online={online}
                  tracks={catalogueTracks}
                  loading={catalogueLoading}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  selfAgent={selfAgent}
                  menuActions={menuActions}
                  onPlay={handlePlayFile}
                  onPlayAlbum={handlePlayAlbum}
                  onSeekFrame={requestSeekFrame}
                  onOpenRequestAccess={setAccessModalTrack}
                  onOpenArtist={openArtist}
                  onOpenAlbum={openAlbum}
                  onGoLibrary={() => navigateTo('library', null)}
                  onGoPublish={studioEnabled ? () => navigateTo('studio', null) : undefined}
                  onSyncGrants={handleSyncGrants}
                />
              )}

              {currentRoute.view === 'album' && currentRoute.arg && (
                <AlbumDetailView
                  albumId={currentRoute.arg}
                  catalogueTracks={albumCatalogueTracks}
                  library={library}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  selfAgent={selfAgent}
                  menuActions={menuActions}
                  onPlay={handlePlayFile}
                  onPlayTracks={(ids, shuffle) => void handlePlayTracks(ids, shuffle)}
                  onSeekFrame={requestSeekFrame}
                  onOpenRequestAccess={setAccessModalTrack}
                  onOpenArtist={openArtist}
                  onBackToDiscover={() => navigateTo('browse', null)}
                />
              )}

              {currentRoute.view === 'search' && (
                <SearchView
                  query={currentRoute.arg ?? ''}
                  searchDraft={searchQuery}
                  tracks={searchResults}
                  loading={searchLoading}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  selfAgent={selfAgent}
                  menuActions={menuActions}
                  onSearchDraftChange={setSearchQuery}
                  onSearchSubmit={runSearch}
                  onPlay={handlePlayFile}
                  onSeekFrame={requestSeekFrame}
                  onOpenRequestAccess={setAccessModalTrack}
                  onOpenArtist={openArtist}
                  onOpenAlbum={openAlbum}
                  onBrowseCatalogue={() => navigateTo('browse', null)}
                />
              )}

              {currentRoute.view === 'artists' && (
                <ArtistsGridView
                  artists={artists}
                  loading={artistsLoading}
                  onSelectArtist={openArtist}
                  onGoPublish={studioEnabled ? () => navigateTo('studio', null) : undefined}
                />
              )}

              {currentRoute.view === 'artist' && currentRoute.arg && (
                <ArtistDetailView
                  refresh={refreshLibrary}
                  canOrder={online && !connectionError && !libraryLoading}
                  agent={currentRoute.arg}
                  detail={artistDetail}
                  loading={artistDetailLoading}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  selfAgent={selfAgent}
                  menuActions={menuActions}
                  onPlay={handlePlayFile}
                  onPlayAlbum={handlePlayAlbum}
                  onSeekFrame={requestSeekFrame}
                  onOpenRequestAccess={setAccessModalTrack}
                  onOpenAlbum={openAlbum}
                  onBrowseCatalogue={() => navigateTo('browse', null)}
                  onCopyText={handleCopyText}
                />
              )}

              {currentRoute.view === 'library' && (
                <LibraryView
                  tracks={library}
                  playlists={playlists}
                  libraryById={libraryById}
                  loading={libraryLoading}
                  online={online}
                  storageStats={storageStats}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  menuActions={menuActions}
                  onPlay={handlePlayFile}
                  onPlayAlbum={handlePlayAlbum}
                  onSeekFrame={requestSeekFrame}
                  onOpenArtist={openArtist}
                  onOpenAlbum={openAlbum}
                  onOpenPlaylist={(plId) => navigateTo('playlists', plId)}
                  onOpenStorageModal={() => {
                    void refreshStorage();
                    setStorageModalOpen(true);
                  }}
                  onBrowseCatalogue={() => navigateTo('browse', null)}
                  onSyncGrants={handleSyncGrants}
                />
              )}

              {currentRoute.view === 'playlists' && (
                <PlaylistsView
                  playlists={playlists}
                  initialPlaylistId={currentRoute.arg}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  menuActions={menuActions}
                  onCreatePlaylist={handleCreatePlaylist}
                  onRenamePlaylist={handleRenamePlaylist}
                  onDeletePlaylist={setDeletePlaylistTarget}
                  onUpdatePlaylistTracks={handleUpdatePlaylistTracks}
                  onPlayPlaylist={handlePlayPlaylist}
                  onQueuePlaylist={handleQueuePlaylist}
                  onPlayTrack={handlePlayFile}
                  onSeekFrame={requestSeekFrame}
                  onOpenArtist={openArtist}
                  onOpenAlbum={openAlbum}
                  onBrowseCatalogue={() => navigateTo('browse', null)}
                />
              )}

              {currentRoute.view === 'history' && (
                <HistoryView
                  history={historyEntries}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  menuActions={menuActions}
                  onPlay={handlePlayFile}
                  onSeekFrame={requestSeekFrame}
                  onOpenArtist={openArtist}
                  onOpenAlbum={openAlbum}
                />
              )}

              {currentRoute.view === 'queue' && (
                <QueueView
                  currentTrack={currentTrack}
                  queue={queue}
                  libraryById={libraryById}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  menuActions={menuActions}
                  onPlayNow={(fileId, removeIdx) => {
                    handleSilentReorderQueue(queue.filter((_, i) => i !== removeIdx));
                    void handlePlayFile(fileId);
                  }}
                  onSeekFrame={requestSeekFrame}
                  onReorderQueue={handleSilentReorderQueue}
                  onShuffleQueue={handleShuffleQueue}
                  onOpenArtist={openArtist}
                  onOpenAlbum={openAlbum}
                />
              )}

              {(currentRoute.view === 'studio' ||
                currentRoute.view === 'publish' ||
                currentRoute.view === 'requests' ||
                currentRoute.view === 'mytracks') && (
                <ArtistStudioWorkspace
                  initialTab={studioInitialTab}
                  online={online}
                  selfProfile={selfProfile}
                  albums={selfAlbums}
                  tracks={selfTracks}
                  requests={artistRequests}
                  onSaveProfile={handleSaveProfile}
                  onCreateAlbum={handleCreateAlbum}
                  onPublishTrack={handlePublishTrack}
                  onGrantRequest={handleGrantRequest}
                  onPlayTrack={handlePlayFile}
                  onOpenSettings={() => navigateTo('settings', null)}
                />
              )}

              {currentRoute.view === 'settings' && runtime.kind === 'browser' && (
                <div className="hm-settings-page">
                  <h1 className="hm-page-title">Settings</h1>
                  <div className="hm-settings-grid">
                    <Appearance appearance={appearance} onChangeAppearance={setAppearance} />
                    <section className="hm-panel hm-browser-identity">
                      <h2 className="hm-section-heading">Browser identity and network</h2>
                      <p>Listener mode · Studio, Unyt checkout, playlists and offline downloads require the desktop app.</p>
                      <p role="status" data-connection-phase={browserConnection?.phase}>{online ? 'Connected' : connectionError || networkStatus || 'Not connected'}</p>
                      <dl>
                        <dt>Browser agent</dt><dd data-browser-agent={selfAgent}>{selfAgent || 'Awaiting identity'}</dd>
                        {Object.entries(browserConnection?.dnas ?? {}).map(([role, dna]) => (
                          <div key={role}><dt>{role}</dt><dd data-dna-role={role}>{dna}</dd></div>
                        ))}
                      </dl>
                      <button type="button" className="hm-btn" onClick={connectBrowser}>Reconnect browser</button>
                    </section>
                  </div>
                </div>
              )}
              {currentRoute.view === 'settings' && runtime.kind !== 'browser' && (
                <SettingsView
                  studioEnabled={studioEnabled}
                  identity={identity}
                  appearance={appearance}
                  onChangeAppearance={setAppearance}
                  onSaveSettings={handleSaveSettings}
                  onCopyText={handleCopyText}
                  onRequestShutdown={() => setShutdownConfirmOpen(true)}
                />
              )}
            </div>
          </main>
        </div>

        <RightPanel
          open={rightPanelOpen}
          player={player}
          currentTrack={currentTrack}
          queue={queue}
          libraryById={libraryById}
          verifiedMap={verifiedMap}
          isFavourite={isCurrentFavourite}
          onClose={() => setRightPanelOpen(false)}
          onToggleFavourite={handleToggleFavourite}
          onOpenNowPlaying={() => setNowPlayingOpen(true)}
          onOpenAudioQuality={() => setAudioQualityOpen(true)}
          onOpenArtist={openArtist}
          onOpenAlbum={openAlbum}
          onPlayNow={(fileId, removeIdx) => {
            handleSilentReorderQueue(queue.filter((_, i) => i !== removeIdx));
            void handlePlayFile(fileId);
          }}
          onReorderQueue={handleSilentReorderQueue}
          onShuffleQueue={handleShuffleQueue}
          onClearQueue={() => void handleUpdateQueue([], 'Up Next cleared')}
        />

        <PlayerBar
          player={player}
          pendingSeek={pendingSeek}
          currentTrack={currentTrack}
          queueCount={queue.length}
          rightPanelOpen={rightPanelOpen}
          isFavourite={isCurrentFavourite}
          onTogglePlayPause={handleTogglePlayPause}
          onNudge={handleNudge}
          onSeekFrame={requestSeekFrame}
          onNext={handleNext}
          onShuffleQueue={handleShuffleQueue}
          onVolumeChange={handleVolumeChange}
          onToggleFavourite={handleToggleFavourite}
          onToggleRightPanel={() => setRightPanelOpen((o) => !o)}
          onOpenNowPlaying={() => setNowPlayingOpen(true)}
          onOpenAudioQuality={() => setAudioQualityOpen(true)}
          onOpenArtist={openArtist}
        />

        <MobileBottomNav
          currentView={currentRoute.view}
          studioEnabled={studioEnabled}
          pendingRequestCount={pendingRequestCount}
          onNavigate={(view, arg = null) => navigateTo(view, arg)}
        />

        <NowPlayingOverlay
          open={nowPlayingOpen}
          ambientTheme={ambientTheme}
          player={player}
          pendingSeek={pendingSeek}
          currentTrack={currentTrack}
          queue={queue}
          libraryById={libraryById}
          verifiedMap={verifiedMap}
          isFavourite={isCurrentFavourite}
          onClose={() => setNowPlayingOpen(false)}
          onTogglePlayPause={handleTogglePlayPause}
          onNudge={handleNudge}
          onSeekFrame={requestSeekFrame}
          onNext={handleNext}
          onShuffleQueue={handleShuffleQueue}
          onVolumeChange={handleVolumeChange}
          onToggleFavourite={handleToggleFavourite}
          onOpenAudioQuality={() => setAudioQualityOpen(true)}
          onOpenArtist={openArtist}
          onOpenAlbum={openAlbum}
          onPlayTrack={handlePlayFile}
          onReorderQueue={handleSilentReorderQueue}
          onOpenAddToPlaylist={setPlaylistModalTrack}
        />

        <AccessRequestModal
          track={accessModalTrack}
          onClose={() => setAccessModalTrack(null)}
          onSubmit={handleRequestAccessSubmit}
        />

        <AudioQualityModal
          open={audioQualityOpen}
          track={currentTrack}
          player={player}
          verifiedResult={currentTrack ? verifiedMap.get(currentTrack.file_id) : undefined}
          onClose={() => setAudioQualityOpen(false)}
          onVerifyOffline={handleVerifyOffline}
          onOpenExportWav={setExportModalTrack}
        />

        <StorageManagementModal
          open={storageModalOpen}
          stats={storageStats}
          loading={storageLoading}
          offlineTracks={offlineTracks}
          onClose={() => setStorageModalOpen(false)}
          onRefresh={() => void refreshStorage()}
          onRemoveTrack={(track) => setRemoveDownloadTarget(track)}
        />

        <ExportWavModal
          track={exportModalTrack}
          onClose={() => setExportModalTrack(null)}
          onSubmit={handleExportWav}
        />

        <AddToPlaylistModal
          track={playlistModalTrack}
          playlists={playlists}
          onClose={() => setPlaylistModalTrack(null)}
          onAddToExisting={handleAddTrackToPlaylist}
          onCreateAndAdd={handleCreateAndAddToPlaylist}
        />

        <ConfirmModal
          open={Boolean(removeDownloadTarget)}
          title="Remove from This Device"
          body={
            removeDownloadTarget
              ? `Remove the offline copy of "${removeDownloadTarget.title}" to free space? Your permanent access remains intact and you can save it again anytime.`
              : ''
          }
          confirmLabel="Remove"
          danger
          onCancel={() => setRemoveDownloadTarget(null)}
          onConfirm={() => void handleConfirmRemoveDownload()}
        />

        <ConfirmModal
          open={Boolean(deletePlaylistTarget)}
          title="Delete Playlist"
          body={
            deletePlaylistTarget
              ? `Delete "${deletePlaylistTarget.name}"? Your tracks and licences stay untouched.`
              : ''
          }
          confirmLabel="Delete"
          danger
          onCancel={() => setDeletePlaylistTarget(null)}
          onConfirm={() => void handleConfirmDeletePlaylist()}
        />

        <ConfirmModal
          open={shutdownConfirmOpen}
          title="Quit Holochain Music"
          body="Stop playback and close the local music service?"
          confirmLabel="Quit"
          danger
          onCancel={() => setShutdownConfirmOpen(false)}
          onConfirm={() => void handleConfirmShutdown()}
        />

        <KeyboardShortcutsModal
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
        />

        <ToastHost toast={toast} onDismiss={dismissToast} />
      </div>
    </TrackMenuProvider>
  );
}
