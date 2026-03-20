import { TestBed } from '@angular/core/testing';

import { AccountsCreateApi } from './accounts-create-api';

describe('AccountsCreateApi', () => {
  let service: AccountsCreateApi;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AccountsCreateApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
