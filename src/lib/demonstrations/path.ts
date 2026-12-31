/** Ledger's own drawings live under this address. Imported photos and uploads never do. */
export const DRAWINGS_PATH = '/demonstrations/'

export const isDrawing = (url: string) => url.startsWith(DRAWINGS_PATH)
