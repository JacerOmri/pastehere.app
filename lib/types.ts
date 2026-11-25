export interface ClipboardItem {
  /** Server message id — stable key for list animations. */
  id?: string;
  kind: 'text' | 'code' | 'link' | 'image' | 'file';
  content: string;
  source: 'local' | 'remote';
  time: number;
  size?: number;
  dataUrl?: string;
  /**
   * Stable React/animation key, assigned once at creation. For optimistic
   * uploads this stays fixed while `id` flips from a temp id to the server id,
   * so the card animates in place instead of being unmounted and re-inserted.
   */
  clientKey?: string;
  /** UUID of the device that posted this item, if known. */
  senderDeviceId?: string | null;
  fileMeta?: {
    name: string;
    mime: string;
    size: number;
    blobRef: string;
    iv: string;
    filenameIv: string;
    filenameCt: string;
  };
  blobState?: 'uploading' | 'downloading' | 'ready' | 'error';
}

export interface Room {
  code: string;
  createdAt: number;
  isEncrypted: boolean;
}

export type ThemeMode = 'auto' | 'light' | 'dark';

export interface SettingsState {
  encryption: boolean;
  autoClear: boolean;
  showPreviews: boolean;
  soundOnReceive: boolean;
}

export type DetectTypeResult = 'text' | 'code' | 'link' | 'image' | 'file';
