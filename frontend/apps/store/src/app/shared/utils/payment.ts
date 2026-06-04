export function getPaymentMethodIcon(codeOrIcon: string | null | undefined): string {
  if (!codeOrIcon) {
    return '/icons/payment/unknown.svg';
  }
  const cleanKey = codeOrIcon.trim().toLowerCase();

  const knownAssets: Record<string, string> = {
    // E-Wallets
    gcash: 'gcash',
    paymaya: 'maya',
    maya: 'maya',

    // Direct Debits / Virtual Accounts / Banks
    bdo: 'BDO',
    bdo_epay: 'BDO',
    bpi: 'BPI',
    ubp: 'UnionBank',
    unionbank: 'UnionBank',
    rcbc: 'RCBC',
    metrobank: 'Metrobank',
    security_bank: 'SecurityBank',

    // Over the counter
    '7eleven': '7Eleven',
    '7eleven_cliqq': '7Eleven',
    '7-eleven': '7Eleven',
    cebuana: 'CebuanaLhuillier',
    ecpay: 'ECPay',
    lbc: 'LBC',
    mlhuillier: 'MLhuillier',
    palawan: 'PalawanExpress',
    palawan_express: 'PalawanExpress',
  };

  const assetName = knownAssets[cleanKey];
  if (assetName) {
    return `/assets/${assetName}.svg`;
  }

  // Fallback to the original icons/payment folder
  return `/icons/payment/${codeOrIcon}.svg`;
}
