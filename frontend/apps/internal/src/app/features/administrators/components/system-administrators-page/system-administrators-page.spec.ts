import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmationService, MessageService } from 'primeng/api';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { SystemAdministratorsPage } from './system-administrators-page';

describe('SystemAdministratorsPage', () => {
  let component: SystemAdministratorsPage;
  let fixture: ComponentFixture<SystemAdministratorsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SystemAdministratorsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SystemAdministratorsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
