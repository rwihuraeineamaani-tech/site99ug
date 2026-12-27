export type ScanOptions = {
  title: string;
  /** Receipts keep their own shape; everything else becomes A4. */
  kind: "paper" | "receipt";
  /** Suggested file name, without .pdf. The person can change it. */
  name?: string;
  done: (file: File, pages: number) => void;
};
export const SCAN: {
  open: (o: ScanOptions) => void;
  shut: () => void;
  kb: (bytes: number) => string;
  pdf: (pages: { w: number; h: number; jpg: Uint8Array }[], small?: boolean) => Uint8Array;
  slug: (text: string) => string;
  good: (corners: number[][]) => boolean;
};
