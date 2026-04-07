import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CreateCouponsPage } from './create-coupons-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('CreateCouponsPage', () => {
  let component: CreateCouponsPage;
  let fixture: ComponentFixture<CreateCouponsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateCouponsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateCouponsPage);
    component = fixture.componentInstance;
  });

  it('should create', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(component).toBeTruthy();
  });
});
