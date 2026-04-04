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
});
