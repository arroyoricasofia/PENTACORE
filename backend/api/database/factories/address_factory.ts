import factory from '@adonisjs/lucid/factories'
import Address from '#models/address'

export const AddressFactory = factory
  .define(Address, ({ faker }) => {
    const provinces = [
      { name: 'Metro Manila', code: '133900000' },
      { name: 'Cebu', code: '072200000' },
      { name: 'Davao del Sur', code: '112300000' },
      { name: 'Laguna', code: '045800000' },
      { name: 'Bulacan', code: '031400000' },
    ]

    const citiesByProvince: Record<string, { name: string; code: string }[]> = {
      '133900000': [
        { name: 'City of Manila', code: '133900000' },
        { name: 'Quezon City', code: '137404000' },
        { name: 'City of Makati', code: '137601000' },
      ],
      '072200000': [
        { name: 'City of Cebu', code: '072217000' },
        { name: 'City of Mandaue', code: '072222000' },
      ],
      '112300000': [
        { name: 'City of Davao', code: '112302000' },
        { name: 'Digos City', code: '112303000' },
      ],
      '045800000': [
        { name: 'City of San Pablo', code: '045818000' },
        { name: 'City of Calamba', code: '045805000' },
      ],
      '031400000': [
        { name: 'City of Malolos', code: '031405000' },
        { name: 'City of Meycauayan', code: '031410000' },
      ],
    }

    const barangays = [
      { name: 'Barangay 1', code: '000000001' },
      { name: 'Barangay 2', code: '000000002' },
      { name: 'Barangay 3', code: '000000003' },
      { name: 'Barangay 4', code: '000000004' },
      { name: 'Barangay 5', code: '000000005' },
    ]

    const province = faker.helpers.arrayElement(provinces)
    const city = faker.helpers.arrayElement(citiesByProvince[province.code])
    const barangay = faker.helpers.arrayElement(barangays)

    return {
      addressLine: faker.location.buildingNumber() + ' ' + faker.location.street(),
      province: province.name,
      provinceCode: province.code,
      cityMunicipality: city.name,
      cityMunicipalityCode: city.code,
      barangay: barangay.name,
      barangayCode: barangay.code,
      street: faker.location.streetAddress(),
    }
  })
  .build()
