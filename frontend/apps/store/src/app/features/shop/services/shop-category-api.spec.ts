import { TestBed } from '@angular/core/testing';

import { ShopCategoryApi } from './shop-category-api';

describe('ShopCategoryApi', () => {
  let service: ShopCategoryApi;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ShopCategoryApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
