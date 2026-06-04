import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Title } from '@angular/platform-browser';
import { signal } from '@angular/core';

import { ConfirmationService, MessageService } from 'primeng/api';
import { SystemAdministratorDetailsPage } from './system-administrator-details-page';
import { SystemAdminsStore } from '../../store/system-admins.store';

describe('SystemAdministratorDetailsPage', () => {
  let component: SystemAdministratorDetailsPage;
  let fixture: ComponentFixture<SystemAdministratorDetailsPage>;

  const mockStore = {
    selectedAdmin: signal(null),
    generatedPassword: signal(null),
    detailsLoading: signal(false),
    error: signal(null),
    loadOne: () => void 0,
    clearSelectedAdmin: () => void 0,
    clearGeneratedPassword: () => void 0,
    resetPassword: () => void 0,
    delete: () => void 0,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemAdministratorDetailsPage, RouterTestingModule],
      providers: [
        Title,
        { provide: SystemAdminsStore, useValue: mockStore },
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemAdministratorDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
