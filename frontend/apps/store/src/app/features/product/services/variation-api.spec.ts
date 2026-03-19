import { TestBed } from '@angular/core/testing';

import { VariationApi } from './variation-api';

describe('VariationApi', () => {
  let service: VariationApi;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VariationApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
