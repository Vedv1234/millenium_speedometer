/**
 * Camera frame source (integration round). A tiny pub/sub hub that decouples *where frames come
 * from* (a vision-camera frame processor, an expo-gl readback, a test injector) from *what consumes
 * them* (the vision pipeline). Producers call `push`; the pipeline subscribes. This is the single
 * documented seam where a real camera plugs in — until then the app runs fine with no frames
 * (every vision hook no-ops), consistent with the project's "configure later, it just works" design.
 * Pure + testable.
 */
export interface RgbFrame {
  data: Uint8Array; // packed RGB, length = width*height*3
  width: number;
  height: number;
  t: number; // capture timestamp (ms epoch)
}

export type FrameListener = (frame: RgbFrame) => void;

export class FrameSource {
  private listeners = new Set<FrameListener>();
  private lastFrame: RgbFrame | null = null;
  private frameCount = 0;

  /** A producer pushes a new frame; fan it out to all subscribers. */
  push(frame: RgbFrame): void {
    this.lastFrame = frame;
    this.frameCount++;
    for (const l of this.listeners) l(frame);
  }

  subscribe(listener: FrameListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  get latest(): RgbFrame | null {
    return this.lastFrame;
  }

  get hasProducer(): boolean {
    return this.frameCount > 0;
  }

  get subscriberCount(): number {
    return this.listeners.size;
  }

  reset(): void {
    this.listeners.clear();
    this.lastFrame = null;
    this.frameCount = 0;
  }
}

/** App-wide singleton so a native frame processor and the pipeline can find each other. */
export const sharedFrameSource = new FrameSource();
