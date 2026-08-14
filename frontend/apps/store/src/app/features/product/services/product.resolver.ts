import { ResolveFn } from '@angular/router';
import { inject } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { catchError, filter, map, of, take, timeout } from 'rxjs';
import { ProductStore } from '../store/product.store';
import { ProductDetailResponse } from './products-api';
import { BrandThemeService } from '../../../core/services/brand-theme.service';
import { toObservable } from '@angular/core/rxjs-interop';
import { getImageUrl } from '../../../core/services/get-image-url';
import { getDefaultPrice } from '../../../shared/utils/get-default-price';

export const productResolver: ResolveFn<ProductDetailResponse | null> = (route) => {
  const store = inject(ProductStore);
  const titleService = inject(Title);
  const meta = inject(Meta);
  const document = inject(DOCUMENT);
  const brandTheme = inject(BrandThemeService);

  const id = route.paramMap.get('slug-and-id');
  if (!id) {
    return of(null);
  }

  store.loadProduct(id);

  return toObservable(store.product).pipe(
    filter((product) => product !== undefined), // adjust to your store's "not yet loaded" sentinel
    take(1),
    timeout(8000), // don't block navigation forever if the fetch hangs
    map((product) => {
      const brandName = brandTheme.companyName();

      if (!product) {
        titleService.setTitle(`Product Not Found | ${brandName}`);
        meta.updateTag({ name: 'robots', content: 'noindex' });
        return null;
      }

      const primaryVariation = product.defaultVariation || product.variations?.[0];
      const pageTitle = `${product.name} | ${brandName}`;
      const description = product.description || brandTheme.storeDescription();

      const imageUrl =
        product.thumbnail?.url ||
        (product.images?.length ? product.images[0] : '') ||
        primaryVariation?.image?.url ||
        '';
      const fullImageUrl = imageUrl ? (imageUrl.startsWith('http') ? imageUrl : getImageUrl(imageUrl)) : '';

      const price = getDefaultPrice(primaryVariation);
      const sku = primaryVariation?.sku || `PROD-${product.id}`;

      const inStock = primaryVariation
        ? (primaryVariation.isAvailable ?? true) && ((primaryVariation.totalStock ?? 1) > 0)
        : (product.isActive ?? true);

      titleService.setTitle(pageTitle);
      meta.updateTag({ name: 'description', content: description });
      meta.updateTag({ property: 'og:title', content: pageTitle });
      meta.updateTag({ property: 'og:description', content: description });
      if (fullImageUrl) {
        meta.updateTag({ property: 'og:image', content: fullImageUrl });
      }
      meta.updateTag({ property: 'og:type', content: 'product' });

      // canonical link
      let link = document.querySelector<HTMLLinkElement>("link[rel='canonical']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = typeof window !== 'undefined' ? window.location.href : `https://pentacore.app/products/${product.slug}`;

      // JSON-LD structured data
      const jsonLd: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description,
        sku,
        brand: {
          '@type': 'Brand',
          name: brandName,
        },
        ...(product.category?.name ? { category: product.category.name } : {}),
        ...(fullImageUrl ? { image: fullImageUrl } : {}),
        offers: {
          '@type': 'Offer',
          price,
          priceCurrency: 'PHP',
          availability: inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          url: typeof window !== 'undefined' ? window.location.href : `https://pentacore.app/products/${product.slug}`,
        },
      };
      let script = document.getElementById('product-jsonld') as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.type = 'application/ld+json';
        script.id = 'product-jsonld';
        document.head.appendChild(script);
      }
      script.text = JSON.stringify(jsonLd);

      return product;
    }),
    catchError(() => of(null))
  );
};
