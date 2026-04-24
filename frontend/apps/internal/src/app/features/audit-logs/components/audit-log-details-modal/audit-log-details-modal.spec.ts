import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AuditLogDetailsModal } from './audit-log-details-modal';

describe('AuditLogDetailsModal', () => {
  let component: AuditLogDetailsModal;
  let fixture: ComponentFixture<AuditLogDetailsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuditLogDetailsModal],
    }).compileComponents();

    fixture = TestBed.createComponent(AuditLogDetailsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
