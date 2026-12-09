import { MockBackend } from './mockBackend';
import { createNativeAdapter } from './nativeAdapter';

export const runtimeKind: 'native' | 'demo' | 'browser' = 'demo';
export const { services, getArtworkObjectUrl } = createNativeAdapter(new MockBackend());
