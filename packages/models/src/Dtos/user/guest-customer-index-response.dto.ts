import { CustomerSocial } from '../customer-social/customer-social.dto.js';
import { CustomerProductDiscount } from '../customer-product-discount/customer-product-discount.dto.js';

export interface GuestCustomerIndexResponse {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  contactNo: string | null;
  customerSocials?: CustomerSocial[];
  customerProductDiscounts?: CustomerProductDiscount[] | null;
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
