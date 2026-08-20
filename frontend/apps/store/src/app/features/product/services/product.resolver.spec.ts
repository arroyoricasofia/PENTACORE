import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Title, Meta } from '@angular/platform-browser';
import { firstValueFrom, Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { productResolver } from './product.resolver';
import { ProductsApi, ProductDetailResponse } from './products-api';
import { ProductStore } from '../store/product.store';
import { BrandThemeService } from '../../../core/services/brand-theme.service';

describe('productResolver', () => {
  let productsApiMock: { getProduct: ReturnType<typeof vi.fn> };
  let titleService: Title;
  let metaService: Meta;
  let productStore: InstanceType<typeof ProductStore>;

  const mockProduct: ProductDetailResponse = {
    id: 1,
    name: 'Dark Brown Melamine Laminated Marine Plywood',
    slug: 'dark-brown-melamine-laminated-marine-plywood',
    sku: 'PROD-1',
    images: ['https://example.com/image.jpg'],
    stock: 50,
    price: 1250,
    description: 'High quality marine plywood',
    increment: 1,
    attributes: [],
    edgebanding: [],
    viewerCount: 5,
  };

  beforeEach(() => {
    productsApiMock = {
      getProduct: vi.fn().mockReturnValue(of(mockProduct)),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: ProductsApi, useValue: productsApiMock },
        Title,
        Meta,
        BrandThemeService,
      ],
    });

    titleService = TestBed.inject(Title);
    metaService = TestBed.inject(Meta);
    productStore = TestBed.inject(ProductStore);
  });

  it('should set index, follow robots tag and hydrate store on successful product fetch', async () => {
    const route = {
      paramMap: {
        get: (key: string) => (key === 'slug-and-id' ? 'dark-brown-melamine-laminated-marine-plywood' : null),
      },
    } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    const result$ = TestBed.runInInjectionContext(() => productResolver(route, state));
    const result = await firstValueFrom(result$ as Observable<ProductDetailResponse | null>);

    expect(result).toEqual(mockProduct);
    expect(productsApiMock.getProduct).toHaveBeenCalledWith('dark-brown-melamine-laminated-marine-plywood');

    const robotsTag = metaService.getTag('name="robots"');
    expect(robotsTag?.content).toBe('index, follow');

    expect(titleService.getTitle()).toContain('Dark Brown Melamine Laminated Marine Plywood');
    expect(productStore.product()).toEqual(mockProduct);
  });

  it('should set noindex, nofollow robots tag when route param is missing', async () => {
    const route = {
      paramMap: {
        get: () => null,
      },
    } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    const result$ = TestBed.runInInjectionContext(() => productResolver(route, state));
    const result = await firstValueFrom(result$ as Observable<ProductDetailResponse | null>);

    expect(result).toBeNull();
    const robotsTag = metaService.getTag('name="robots"');
    expect(robotsTag?.content).toBe('noindex, nofollow');
    expect(titleService.getTitle()).toContain('Product Not Found');
  });

  it('should set noindex, nofollow robots tag when product fetch fails (404/error)', async () => {
    productsApiMock.getProduct.mockReturnValue(throwError(() => new Error('Not found')));

    const route = {
      paramMap: {
        get: (key: string) => (key === 'slug-and-id' ? 'non-existent-product' : null),
      },
    } as unknown as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;

    const result$ = TestBed.runInInjectionContext(() => productResolver(route, state));
    const result = await firstValueFrom(result$ as Observable<ProductDetailResponse | null>);

    expect(result).toBeNull();
    const robotsTag = metaService.getTag('name="robots"');
    expect(robotsTag?.content).toBe('noindex, nofollow');
    expect(titleService.getTitle()).toContain('Product Not Found');
  });
});
