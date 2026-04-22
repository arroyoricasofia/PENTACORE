import { CustomerSocial } from '../customer-social/customer-social.dto.js';

export interface GuestCustomerIndexResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  contactNo: string | null;
  customerSocials?: CustomerSocial[];
  customerProfile?: {
    companyName: string | null;
    shippingAddress?: {
      addressLine: string;
      barangay: string | null;
      cityMunicipality: string;
      province: string | null;
    } | null;
  } | null;
}
