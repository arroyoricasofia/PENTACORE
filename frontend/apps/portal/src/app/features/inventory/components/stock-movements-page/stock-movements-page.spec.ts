import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { StockMovementsPage } from './stock-movements-page';

describe('StockMovementsPage', () => {
  let component: StockMovementsPage;
  let fixture: ComponentFixture<StockMovementsPage>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StockMovementsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
      ],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(StockMovementsPage);
    component = fixture.componentInstance;
  });

  afterEach(() => httpMock.verify());

  it('should create', async () => {
    fixture.detectChanges();

    // Advance for debounceTime(250) in store using a manual delay since we avoid fakeAsync
    await new Promise((resolve) => setTimeout(resolve, 300));

    // Flush any HTTP requests fired by the store's load effect
    httpMock.match(() => true).forEach((req) => req.flush({ data: [], meta: {} }));

    await fixture.whenStable();
    fixture.detectChanges();

    expect(component).toBeTruthy();
  });
});
