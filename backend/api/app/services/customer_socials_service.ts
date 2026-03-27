import {
  type CustomerSocialCreateRequest,
  type CustomerSocialUpdateRequest,
} from '@pentacore/validators'
import CustomerSocial from '#models/customer_social'

export class CustomerSocialsService {
  async createSocial(userId: string, request: CustomerSocialCreateRequest) {
    return await CustomerSocial.create({
      userId,
      platform: request.platform,
      url: request.url,
    })
  }

  async updateSocial(id: number, request: CustomerSocialUpdateRequest) {
    const social = await CustomerSocial.findOrFail(id)

    if (request.platform !== undefined) {
      social.platform = request.platform
    }
    if (request.url !== undefined) {
      social.url = request.url
    }

    await social.save()
    return social
  }

  async deleteSocial(id: number) {
    const social = await CustomerSocial.findOrFail(id)
    await social.delete()
  }
}
