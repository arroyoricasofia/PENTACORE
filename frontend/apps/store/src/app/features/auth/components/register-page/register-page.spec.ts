import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { RegisterPage } from './register-page';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthApiService } from '../../services/auth-api';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('RegisterPage', () => {
  let component: RegisterPage;
  let fixture: ComponentFixture<RegisterPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthApiService,
          useValue: {
            register: () => of({ message: 'ok', user: {} }),
            checkEmail: () => of({ available: true }),
          },
        },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render Continue button as type="submit" so Enter key triggers submission', () => {
    const continueBtn = fixture.nativeElement.querySelector('#continue-btn button') || fixture.nativeElement.querySelector('#continue-btn');
    expect(continueBtn).toBeTruthy();
    expect(continueBtn.getAttribute('type')).toBe('submit');
  });

  it('should trigger goNextStep when form is submitted on step 1', () => {
    const spy = vi.spyOn(component, 'goNextStep');
    const form = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit'));
    expect(spy).toHaveBeenCalled();
  });

  it('should advance to step 2 when step 1 fields are valid and submitted', () => {
    component.form.controls.firstName.setValue('Jane');
    component.form.controls.lastName.setValue('Doe');
    component.form.controls.email.setValue('jane.doe@example.com');
    fixture.detectChanges();

    component.goNextStep();
    expect(component.step()).toBe(2);
  });
});
