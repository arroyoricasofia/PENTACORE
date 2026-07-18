import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { DiscrepancyReportsService } from '#services/discrepancy_reports_service'

@inject()
export default class DiscrepancyReportsController {
  constructor(protected discrepancyReports: DiscrepancyReportsService) {}

  async index({ logger, params, response, bouncer }: HttpContext) {}

  async store({ logger, params, request, response, bouncer }: HttpContext) {}

  async show({ logger, params, response, bouncer }: HttpContext) {}

  async update({ logger, params, request, response, bouncer }: HttpContext) {}

  async destroy({ logger, params, response, bouncer }: HttpContext) {}

  async approve({ logger, params, response, bouncer }: HttpContext) {}

  async reject({ logger, params, response, bouncer }: HttpContext) {}
}
