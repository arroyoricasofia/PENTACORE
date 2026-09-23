import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PortalLayout } from './portal-layout';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AuthService } from '../../core/services/auth-service';
import { BadgeCountersService } from '../../core/services/badge-counters.service';
import { signal } from '@angular/core';
import { of } from 'rxjs';

describe('PortalLayout', () => {
  let component: PortalLayout;
  let fixture: ComponentFixture<PortalLayout>;

  beforeEach(async () => {
    const mockAuthService = {
      user: signal(null),
      currentUser: signal(null),
      logout: () => of(void 0),
      hasPermission: () => true,
      hasRole: () => signal(true),
    };

    const mockBadgeCountersService = {
      counts: signal(null),
      rawCounts: signal(null),
      activeWarehouseId: signal(null),
      isLoading: signal(false),
      refresh: () => undefined,
      loadCounts: () => of(null),
      getBadgeCount: () => 0,
      setActiveWarehouse: () => undefined,
    };

    await TestBed.configureTestingModule({
      imports: [PortalLayout],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: mockAuthService },
        { provide: BadgeCountersService, useValue: mockBadgeCountersService },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PortalLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
