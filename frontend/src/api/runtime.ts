import type { MusicServices } from './services';
import type { MockBackend } from './mockBackend';

export const runtimeKind: 'native' | 'demo' | 'browser' = 'native';
export const fixtures: MockBackend | null = null;

export const serviceOverride: MusicServices | null = null;
