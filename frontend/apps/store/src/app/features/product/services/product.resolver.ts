import { ResolveFn } from '@angular/router';
import { inject } from '@angular/core';
import { Title, Meta } from '@angular/platform-browser';
import { DOCUMENT } from '@angular/common';
import { catchError, map, of } from 'rxjs';
import { ProductStore } from '../store/product.store';
import { ProductsApi, ProductDetailResponse } from './products-api';
import { BrandThemeService } from '../../../core/services/brand-theme.service';
import { getImageUrl } from '../../../core/services/get-image-url';
import { getDefaultPrice } from '../../../shared/utils/get-default-price';

export const productResolver: ResolveFn<ProductDetailResponse | null> = (route) => {
  const store = inject(ProductStore);
  const productsApi = inject(ProductsApi);
  const titleService = inject(Title);
  const meta = inject(Meta);
  const document = inject(DOCUMENT);
  const brandTheme = inject(BrandThemeService);

  const id = route.paramMap.get('slug-and-id');
  if (!id) {
    const brandName = brandTheme.companyName();
    titleService.setTitle(`Product Not Found | ${brandName}`);
    meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    return of(null);
  }

  return productsApi.getProduct(id).pipe(
    map((product) => {
      const brandName = brandTheme.companyName();

      if (!product) {
        titleService.setTitle(`Product Not Found | ${brandName}`);
        meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
        return null;
      }

      // Explicitly allow search engines to index valid products
      meta.updateTag({ name: 'robots', content: 'index, follow' });

      // Hydrate the store immediately so UI components render without layout shift or delay
      store.setProduct(product);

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

      const productUrl =
        typeof window !== 'undefined'
          ? window.location.href
          : `https://store.pentacore.ph/product/${product.slug}`;

      // canonical link
      let link = document.querySelector<HTMLLinkElement>("link[rel='canonical']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = productUrl;

      // JSON-LD structured data (@graph containing Product + BreadcrumbList)
      const breadcrumbItems = [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: typeof window !== 'undefined' ? window.location.origin : 'https://store.pentacore.ph',
        },
      ];

      if (product.category?.name) {
        breadcrumbItems.push({
          '@type': 'ListItem',
          position: 2,
          name: product.category.name,
          item: typeof window !== 'undefined'
            ? `${window.location.origin}/?category=${product.category.id}`
            : `https://store.pentacore.ph/?category=${product.category.id}`,
        });
      }

      breadcrumbItems.push({
        '@type': 'ListItem',
        position: breadcrumbItems.length + 1,
        name: product.name,
        item: productUrl,
      });

      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);

      const jsonLd: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: breadcrumbItems,
          },
          {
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
              itemCondition: 'https://schema.org/NewCondition',
              priceValidUntil: nextYear.toISOString().split('T')[0],
              availability: inStock
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
              url: productUrl,
            },
          },
        ],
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
    catchError((err) => {
      console.error('[productResolver] Failed to load product:', err);
      const brandName = brandTheme.companyName();
      titleService.setTitle(`Product Not Found | ${brandName}`);
      meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
      return of(null);
    })
  );
};
