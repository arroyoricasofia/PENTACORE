import { TestBed } from '@angular/core/testing';

import { AccountsApi } from './accounts-api';

describe('AccountsApi', () => {
  let service: AccountsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AccountsApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
