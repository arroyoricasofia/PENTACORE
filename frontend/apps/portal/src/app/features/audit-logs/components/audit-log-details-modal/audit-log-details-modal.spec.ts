import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { AuditLogDetailsModal } from './audit-log-details-modal';
import { AuthService } from '../../../../core/services/auth-service';

describe('AuditLogDetailsModal', () => {
  let component: AuditLogDetailsModal;
  let fixture: ComponentFixture<AuditLogDetailsModal>;

  beforeEach(async () => {
    const mockAuthService = {
      hasRole: () => signal(true),
    };

    await TestBed.configureTestingModule({
      imports: [AuditLogDetailsModal],
      providers: [
        { provide: AuthService, useValue: mockAuthService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AuditLogDetailsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
