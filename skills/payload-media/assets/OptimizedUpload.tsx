'use client'

import { Upload, useDocumentInfo, useUploadControls } from '@payloadcms/ui'
import { useCallback, useRef } from 'react'

import { optimizeImage } from './optimizeImage'

// Replaces the default upload control on an upload collection's edit view.
// The selected image is optimized in the browser, then handed to Payload's own
// upload control with setUploadControlFile. Payload's effect refreshes the preview,
// the filename input, and form state together, so the editor sees the WebP name and
// thumbnail and the optimized file is what gets uploaded (including direct client
// uploads to storage). Do not use setValue: it swaps the file behind Payload and
// leaves the original name/preview on screen, so a later rename writes the old
// name onto WebP bytes.
export function OptimizedUpload() {
  const { collectionSlug, docConfig, initialState } = useDocumentInfo()
  const { setUploadControlFile } = useUploadControls()
  const produced = useRef(new Set<number>())

  const handleChange = useCallback(
    async (file?: File) => {
      // Renaming a file in the admin calls onChange again with a copy that keeps lastModified.
      if (!file || produced.current.has(file.lastModified)) return
      const optimized = await optimizeImage(file)
      if (optimized === file) return
      produced.current.add(optimized.lastModified)
      setUploadControlFile(optimized)
    },
    [setUploadControlFile],
  )

  if (!collectionSlug || !docConfig || !('upload' in docConfig)) return null

  return (
    <Upload
      collectionSlug={collectionSlug}
      initialState={initialState}
      uploadConfig={docConfig.upload}
      onChange={(file) => {
        void handleChange(file)
      }}
    />
  )
}
