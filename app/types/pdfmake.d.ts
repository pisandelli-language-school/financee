declare module 'pdfmake/build/pdfmake' {
  const pdfMake: {
    addVirtualFileSystem: (vfs: Record<string, string>) => void
    createPdf: (definition: unknown) => { download: (filename: string) => Promise<void>; print: (window: Window) => Promise<void> }
  }
  export default pdfMake
}
declare module 'pdfmake/build/vfs_fonts' {
  const fonts: Record<string, string>
  export default fonts
}
