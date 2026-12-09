import { createNativeAdapter } from './nativeAdapter';

export const runtimeKind: 'native' | 'demo' | 'browser' = 'native';
export const { services, getArtworkObjectUrl } = createNativeAdapter(null);
