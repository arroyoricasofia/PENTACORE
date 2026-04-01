import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { CreateSuppliersPage } from './create-suppliers-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { AddressApiService } from '../../../../shared/services/address-api';

describe('CreateSuppliersPage', () => {
  let component: CreateSuppliersPage;
  let fixture: ComponentFixture<CreateSuppliersPage>;

  const addressApiMock = {
    getCountries: () => of([]),
    getProvinces: () => of([]),
    getCitiesMunicipalities: () => of([]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateSuppliersPage, RouterTestingModule],
      providers: [
        { provide: AddressApiService, useValue: addressApiMock },
        Title
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CreateSuppliersPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
