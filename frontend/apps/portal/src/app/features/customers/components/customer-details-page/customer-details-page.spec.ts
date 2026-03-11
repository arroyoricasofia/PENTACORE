import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomerDetailsPage } from './customer-details-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('CustomerDetailsPage', () => {
  let component: CustomerDetailsPage;
  let fixture: ComponentFixture<CustomerDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomerDetailsPage],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
