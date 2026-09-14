import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmationService, MessageService } from 'primeng/api';
import { vi } from 'vitest';
import { EditProfileModal } from './edit-profile-modal';
import { UserProfile } from '../user-page/user-page';

describe('EditProfileModal', () => {
  let component: EditProfileModal;
  let fixture: ComponentFixture<EditProfileModal>;

  const mockProfile: UserProfile = {
    fullName: 'Juan Dela Cruz',
    companyName: 'Acme Corp',
    email: 'juan@example.com',
    mobileNumber: '09171234567',
    addressLine: '123 Main St',
    city: 'Makati',
    province: 'Metro Manila',
    address: '123 Main St, Makati, Metro Manila',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditProfileModal],
      providers: [provideNoopAnimations(), MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(EditProfileModal);
    component = fixture.componentInstance;
    component.profile = mockProfile;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('mobileNumber validation', () => {
    beforeEach(() => {
      component.ngOnChanges({
        visible: {
          currentValue: true,
          previousValue: false,
          firstChange: true,
          isFirstChange: () => true,
        },
      });
    });

    it('should initialize form with profile mobileNumber', () => {
      expect(component.form.get('mobileNumber')?.value).toBe('09171234567');
      expect(component.form.get('mobileNumber')?.valid).toBe(true);
    });

    it('should validate valid Philippine and international phone formats', () => {
      const control = component.form.get('mobileNumber')!;

      control.setValue('09171234567');
      expect(control.valid).toBe(true);

      control.setValue('+639171234567');
      expect(control.valid).toBe(true);

      control.setValue('0917 123 4567');
      expect(control.valid).toBe(true);

      control.setValue('0917-123-4567');
      expect(control.valid).toBe(true);

      control.setValue('(02) 8123-4567');
      expect(control.valid).toBe(true);

      control.setValue('+1 (415) 555-2671');
      expect(control.valid).toBe(true);

      control.setValue('+44 7911 123456');
      expect(control.valid).toBe(true);
    });

    it('should reject invalid phone numbers', () => {
      const control = component.form.get('mobileNumber')!;

      control.setValue('12345');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('abcdefghijk');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('00000000000');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('1234567890');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('1234567');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);

      control.setValue('111222333');
      expect(control.valid).toBe(false);
      expect(control.errors?.['invalidPhone']).toBe(true);
    });

    it('should return error message when formSubmitted and phone is invalid', () => {
      component.formSubmitted = true;
      const control = component.form.get('mobileNumber')!;

      control.setValue('12345');
      expect(component.getError('mobileNumber')).toBe('Please enter a valid phone number.');

      control.setValue('');
      expect(component.getError('mobileNumber')).toBe('This field is required.');
    });
  });

  describe('Form submission and Enter key handling', () => {
    beforeEach(() => {
      component.ngOnChanges({
        visible: {
          currentValue: true,
          previousValue: false,
          firstChange: true,
          isFirstChange: () => true,
        },
      });
    });

    it('should emit profileSaved and close modal on onSave() when form is valid', () => {
      const saveSpy = vi.spyOn(component.profileSaved, 'emit');
      const closeSpy = vi.spyOn(component.visibleChange, 'emit');

      component.form.patchValue({
        fullName: 'Juan Dela Cruz Updated',
        companyName: 'New Corp',
        mobileNumber: '09181234567',
      });

      component.onSave();

      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: 'Juan Dela Cruz Updated',
          companyName: 'New Corp',
          mobileNumber: '09181234567',
        })
      );
      expect(closeSpy).toHaveBeenCalledWith(false);
    });

    it('should not emit profileSaved and keep modal open on onSave() when form is invalid', () => {
      const saveSpy = vi.spyOn(component.profileSaved, 'emit');
      const closeSpy = vi.spyOn(component.visibleChange, 'emit');

      component.form.patchValue({
        mobileNumber: 'invalid-phone',
      });

      component.onSave();

      expect(saveSpy).not.toHaveBeenCalled();
      expect(closeSpy).not.toHaveBeenCalled();
      expect(component.formSubmitted).toBe(true);
    });

    it('should save profile and close modal on Enter key submission flow', () => {
      const saveSpy = vi.spyOn(component.profileSaved, 'emit');
      const closeSpy = vi.spyOn(component.visibleChange, 'emit');

      component.form.patchValue({
        fullName: 'Maria Santos',
        companyName: 'Santos Tech',
        mobileNumber: '+63 917 999 8888',
      });

      component.onSave();

      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: 'Maria Santos',
          companyName: 'Santos Tech',
          mobileNumber: '+63 917 999 8888',
        })
      );
      expect(closeSpy).toHaveBeenCalledWith(false);
    });
  });
});
