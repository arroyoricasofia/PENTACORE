export interface AttachmentDto {
    id: string
    messageId: string
    url: string
    name?: string | null
    originalFilename?: string | null
    fileType?: string | null
    mimeType?: string | null
    size?: number | null
    uploadedAt: string
    [key: string]: any
}