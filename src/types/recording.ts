export interface RecordingItem {
  id: string;
  name: string;
  createdAt: number;
  duration: number;
  sampleRate: number;
  channels: number;
  wavBlob: Blob;
  wavUrl: string;
  audioBuffer: AudioBuffer;
  sizeBytes: number;
}
