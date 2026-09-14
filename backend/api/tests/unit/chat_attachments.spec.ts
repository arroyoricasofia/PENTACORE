import { test } from '@japa/runner'
import { FilesService } from '#services/files_service'
import { FileResourceType, FileType } from '@pentacore/models'
import File from '#models/file'

test.group('FilesService Chat Attachments', () => {
  const filesService = new FilesService()

  test('recognizes FileResourceType.MESSAGE as a public resource', ({ assert }) => {
    const isPublic = (filesService as any).isPublicResource(FileResourceType.MESSAGE)
    assert.isTrue(isPublic)
  })

  test('resolves local fs file URL properly', async ({ assert }) => {
    const file = new File()
    file.disk = 'fs'
    file.key = 'sample-attachment.pdf'
    file.resourceType = FileResourceType.MESSAGE
    file.fileType = FileType.ATTACHMENT

    const url = await filesService.getUrl(file)
    assert.equal(url, '/uploads/attachments/sample-attachment.pdf')
  })

  test('preserves existing public file URL for spaces disk', async ({ assert }) => {
    const file = new File()
    file.disk = 'spaces'
    file.key = 'sample-uuid.pdf'
    file.url = 'https://bucket.endpoint/attachments/sample-uuid.pdf'
    file.visibility = 'public'
    file.resourceType = FileResourceType.MESSAGE
    file.fileType = FileType.ATTACHMENT

    const url = await filesService.getUrl(file)
    assert.equal(url, 'https://bucket.endpoint/attachments/sample-uuid.pdf')
  })

  test('does not return expired signed URL for private resources on local fs', async ({
    assert,
  }) => {
    const file = new File()
    file.disk = 'fs'
    file.key = 'adjustments/sample.jpg'
    file.url = 'https://bucket.endpoint/adjustments/sample.jpg?X-Amz-Signature=expired'
    file.visibility = 'private'
    file.resourceType = FileResourceType.ADJUSTMENT
    file.fileType = FileType.ATTACHMENT

    const url = await filesService.getUrl(file)
    assert.equal(url, '/uploads/adjustments/sample.jpg')
  })

  test('resolves correct folders for private resources including DELIVERY_RECEIPT', ({
    assert,
  }) => {
    assert.equal(
      filesService.getFolder(FileResourceType.DELIVERY_RECEIPT, FileType.PDF),
      'releases/delivery-receipts'
    )
    assert.equal(
      filesService.getFolder(FileResourceType.REFUND_REQUEST, FileType.IMAGE),
      'refund-requests'
    )
    assert.equal(
      filesService.getFolder(FileResourceType.INVENTORY_ORDER, FileType.ATTACHMENT),
      'inventory-orders'
    )
    assert.equal(
      filesService.getFolder(FileResourceType.ADJUSTMENT, FileType.ATTACHMENT),
      'adjustments'
    )
    assert.equal(
      filesService.getFolder(FileResourceType.DISCREPANCY_REPORT, FileType.ATTACHMENT),
      'discrepancy-reports'
    )
    assert.equal(
      filesService.getFolder(FileResourceType.PAYMENT_APPROVAL, FileType.PAYMENT_RECEIPT),
      'payment-approvals'
    )
    assert.equal(
      filesService.getFolder(FileResourceType.PURCHASE_REQUISITION, FileType.PDF),
      'purchase-requisitions/pdfs'
    )
  })

  test('File model getPathOnDisk handles delivery receipts and preserves clean keys', ({
    assert,
  }) => {
    const file = new File()
    file.resourceType = FileResourceType.DELIVERY_RECEIPT
    file.key = 'sample-receipt.pdf'
    assert.equal(file.getPathOnDisk(), 'releases/delivery-receipts/sample-receipt.pdf')

    const fileWithSubfolder = new File()
    fileWithSubfolder.resourceType = FileResourceType.PAYMENT_APPROVAL
    fileWithSubfolder.key = 'wallet-topup-proofs/sample-proof.jpg'
    assert.equal(fileWithSubfolder.getPathOnDisk(), 'wallet-topup-proofs/sample-proof.jpg')
  })

  test('getPresignedUrlFromPathOrUrl handles fs disk correctly', async ({ assert }) => {
    const res1 = await filesService.getPresignedUrlFromPathOrUrl('wallet-topup-proofs/sample.jpg')
    assert.isTrue(res1.includes('wallet-topup-proofs/sample.jpg'))

    const res2 = await filesService.getPresignedUrlFromPathOrUrl(
      '/uploads/payment-proofs/order.png'
    )
    assert.equal(res2, '/uploads/payment-proofs/order.png')

    const res3 = await filesService.getPresignedUrlFromPathOrUrl('')
    assert.equal(res3, '')
  })

  test('File model getPathOnDisk strips leading slashes', ({ assert }) => {
    const file = new File()
    file.resourceType = FileResourceType.MESSAGE
    file.key = '/attachments/uuid-test.jpg'
    assert.equal(file.getPathOnDisk(), 'attachments/uuid-test.jpg')

    const file2 = new File()
    file2.resourceType = FileResourceType.PRODUCT
    file2.key = '///products/sample.png'
    assert.equal(file2.getPathOnDisk(), 'products/sample.png')
  })
})
