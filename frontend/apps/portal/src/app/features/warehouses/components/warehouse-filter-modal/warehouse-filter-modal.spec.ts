import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { WarehouseFilterModal } from './warehouse-filter-modal';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AddressApiService } from '../../../../shared/services/address-api';

describe('WarehouseFilterModal', () => {
  let component: WarehouseFilterModal;
  let fixture: ComponentFixture<WarehouseFilterModal>;

  const accountsApiMock = {
    getAll: () => of([]),
  };

  const addressApiMock = {
    getProvinces: () => of([]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WarehouseFilterModal],
      providers: [
        { provide: AccountsApiService, useValue: accountsApiMock },
        { provide: AddressApiService, useValue: addressApiMock },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(WarehouseFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
