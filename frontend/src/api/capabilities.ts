import { runtimeKind } from '#music-runtime';

type Requirement = 'local-session' | 'network' | 'valid-grant' | 'permanent-licence' | 'native-cli' | 'unsupported';

export const nativeCapabilities = {
  catalogue: 'network',
  search: 'network',
  playback: 'valid-grant',
  accessRequests: 'network',
  grantSync: 'network',
  artistApproval: 'network',
  publishing: 'network',
  albumCreation: 'network',
  albumEditing: 'unsupported',
  localArtwork: 'local-session',
  distributedArtwork: 'unsupported',
  queue: 'local-session',
  playlists: 'local-session',
  offlineDownload: 'permanent-licence',
  offlineVerification: 'permanent-licence',
  wavExport: 'permanent-licence',
  hostManagement: 'local-session',
  identity: 'local-session',
  identityBackup: 'native-cli',
  identityRestore: 'native-cli',
} as const satisfies Record<string, Requirement>;

export const runtime = { kind: runtimeKind, capabilities: nativeCapabilities };
