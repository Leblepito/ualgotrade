/**
 * Central Video Content Configuration
 * Allows updating YouTube video IDs without modifying component code.
 */

export interface VideoContent {
  id: string;
  title: string;
  description: string;
  tag: string;
  duration: string;
}

// Array'ler şimdilik boş — ID'ler bulundukça buraya eklenecek.
// Section'lar otomatik olarak array boşsa gizlenecek.

export const SHOWCASE_VIDEOS: VideoContent[] = [];

export const GALLERY_VIDEOS: VideoContent[] = [];

export const LANDING_VIDEOS: VideoContent[] = [];
