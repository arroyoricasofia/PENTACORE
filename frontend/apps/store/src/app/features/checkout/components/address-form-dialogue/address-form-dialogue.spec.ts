import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AddressFormDialogue } from './address-form-dialogue';
import { AddressApiService } from '../../../../shared/services/address-api';

describe('AddressFormDialogue', () => {
  let component: AddressFormDialogue;
  let fixture: ComponentFixture<AddressFormDialogue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddressFormDialogue],
      providers: [
        MessageService,
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AddressApiService,
          useValue: {
            getProvinces: vi.fn().mockReturnValue(of([])),
            getCitiesMunicipalities: vi.fn().mockReturnValue(of([])),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddressFormDialogue);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
