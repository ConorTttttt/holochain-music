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

const browserCapabilities = {
  ...nativeCapabilities,
  artistApproval: 'unsupported',
  publishing: 'unsupported',
  albumCreation: 'unsupported',
  localArtwork: 'unsupported',
  playlists: 'unsupported',
  offlineDownload: 'unsupported',
  offlineVerification: 'unsupported',
  wavExport: 'unsupported',
  hostManagement: 'unsupported',
  identityBackup: 'unsupported',
  identityRestore: 'unsupported',
} as const;
export const runtime = { kind: runtimeKind,
  capabilities: runtimeKind === 'browser' ? browserCapabilities : nativeCapabilities };

export function supports(capability: keyof typeof nativeCapabilities) {
  return runtime.capabilities[capability] !== 'unsupported';
}
