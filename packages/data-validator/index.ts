export type { IAudioMetadata } from 'music-metadata';
export { ApeTag } from './src/ApeTag';
export { ffmpegAvailable } from './src/decode';
export type { PathMetadataTuple } from './src/types';
export { Validator, type ValidationFailure, type ValidationSummary } from './src/Validator';
export { findUnaccountedAudio, listAudioInventory, readAudioMetadata } from './src/walk';
export type { AudioInventory, AudioInventoryEntry } from './src/walk';
