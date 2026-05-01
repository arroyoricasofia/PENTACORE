import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditPasswordModal } from './edit-password-modal';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { vi } from 'vitest';

describe('EditPasswordModal', () => {
  let component: EditPasswordModal;
  let fixture: ComponentFixture<EditPasswordModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditPasswordModal],
      providers: [
        { provide: AuthService, useValue: { changePassword: vi.fn() } },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EditPasswordModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
