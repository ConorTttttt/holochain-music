import type { MusicServices } from './services';
import { MockBackend } from './mockBackend';

export const runtimeKind: 'native' | 'demo' | 'browser' = 'demo';
export const fixtures = new MockBackend();

export const serviceOverride: MusicServices | null = null;
