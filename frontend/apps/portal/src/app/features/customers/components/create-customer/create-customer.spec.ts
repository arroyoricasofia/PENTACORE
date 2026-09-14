import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateCustomer } from './create-customer';
import { MessageService, ConfirmationService } from 'primeng/api';
import { GuestCustomersApiService } from '../../services/guest-customers-api';
import { of } from 'rxjs';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('CreateCustomer', () => {
  let component: CreateCustomer;
  let fixture: ComponentFixture<CreateCustomer>;

  beforeEach(async () => {
    const mockGuestApi = {
      create: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [CreateCustomer],
      providers: [
        MessageService,
        ConfirmationService,
        { provide: GuestCustomersApiService, useValue: mockGuestApi },
        provideAnimationsAsync('noop'),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateCustomer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('contactNo validation', () => {
    it('should validate Philippine and international phone formats', () => {
      const control = component.form.get('contactNo')!;

      control.setValue('09171234567');
      expect(control.valid).toBe(true);

      control.setValue('+639171234567');
      expect(control.valid).toBe(true);

      control.setValue('(02) 8123-4567');
      expect(control.valid).toBe(true);

      control.setValue('+1 (415) 555-2671');
      expect(control.valid).toBe(true);

      control.setValue('+44 7911 123456');
      expect(control.valid).toBe(true);

      control.setValue('+81 90 1234 5678');
      expect(control.valid).toBe(true);
    });

    it('should reject invalid phone numbers', () => {
      const control = component.form.get('contactNo')!;

      control.setValue('12345');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('phone12345');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('00000000000');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);
    });

    it('should return error message when control is touched and phone is invalid', () => {
      const control = component.form.get('contactNo')!;
      control.markAsTouched();

      control.setValue('12345');
      expect(component.getError('contactNo')).toBe('Please enter a valid phone number.');

      control.setValue('');
      expect(component.getError('contactNo')).toBe('This field is required.');
    });
  });
});
