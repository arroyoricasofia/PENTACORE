import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateCouponsPage } from './create-coupons-page';
import { provideRouter } from '@angular/router';

describe('CreateCouponsPage', () => {
  let component: CreateCouponsPage;
  let fixture: ComponentFixture<CreateCouponsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateCouponsPage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateCouponsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
