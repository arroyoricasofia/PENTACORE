import { inject } from '@adonisjs/core'
import { FilesService } from '#services/files_service'

@inject()
export class DiscrepancyReportsService {
  constructor(protected filesService: FilesService) {}

  DiscrepancyReportsIndex() {}

  GetDiscrepancyReport() {}

  CreateDiscrepancyReport() {}

  UpdateDiscrepancyReport() {}

  DeleteDiscrepancyReport() {}

  ApproveDiscrepancyReport() {}

  RejectDiscrepancyReport() {}
}
