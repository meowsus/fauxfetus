export type { IAudioMetadata } from 'music-metadata';
export { ApeTag } from './src/ApeTag';
export type { PathMetadataTuple } from './src/types';
export { Validator, type ValidationFailure, type ValidationSummary } from './src/Validator';
export { findUnaccountedAudio, readAudioMetadata } from './src/walk';
