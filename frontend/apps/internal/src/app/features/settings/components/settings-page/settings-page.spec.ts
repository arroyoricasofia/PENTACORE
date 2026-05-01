import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SettingsPage } from './settings-page';
import { AuthService } from '../../../../core/services/auth-service';
import { of, throwError } from 'rxjs';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { signal } from '@angular/core';
import { User } from '@pentacore/models';

import { vi } from 'vitest';

describe('SettingsPage', () => {
  let component: SettingsPage;
  let fixture: ComponentFixture<SettingsPage>;
  let mockAuthService: {
    changePassword: ReturnType<typeof vi.fn>;
    currentUser: ReturnType<typeof signal<User>>;
    fullName: ReturnType<typeof signal<string>>;
  };

  const mockUser = {
    id: '1',
    email: 'test@example.com',
    firstName: 'John',
    lastName: 'Doe',
    name: 'John Doe',
    roles: [{ id: 1, roleName: 'Admin' }],
    createdAt: '2023-01-01T00:00:00Z',
  } as unknown as User;

  beforeEach(async () => {
    mockAuthService = {
      changePassword: vi.fn(),
      currentUser: signal(mockUser),
      fullName: signal('John Doe'),
    };

    await TestBed.configureTestingModule({
      imports: [SettingsPage],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        provideNoopAnimations(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display user profile data', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('John Doe');
    expect(compiled.textContent).toContain('test@example.com');
    expect(compiled.textContent).toContain('Admin');
  });

  it('should call changePassword on form submit', () => {
    mockAuthService.changePassword.mockReturnValue(of(undefined));

    component.passwordForm.patchValue({
      currentPassword: 'old-password',
      newPassword: 'new-password123',
      confirmPassword: 'new-password123',
    });

    component.onSavePassword();

    expect(mockAuthService.changePassword).toHaveBeenCalledWith({
      password: 'old-password',
      newPassword: 'new-password123',
      confirmPassword: 'new-password123',
    });
    expect(component.statusMessage()?.severity).toBe('success');
  });

  it('should show error message on changePassword failure', () => {
    mockAuthService.changePassword.mockReturnValue(
      throwError(() => ({ error: { message: 'Invalid current password' } }))
    );

    component.passwordForm.patchValue({
      currentPassword: 'wrong-password',
      newPassword: 'new-password123',
      confirmPassword: 'new-password123',
    });

    component.onSavePassword();

    expect(component.statusMessage()?.severity).toBe('error');
    expect(component.statusMessage()?.text).toBe('Invalid current password');
  });
});
