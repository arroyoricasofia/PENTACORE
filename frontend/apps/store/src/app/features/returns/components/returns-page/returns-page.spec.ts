import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReturnsPage } from './returns-page';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ReturnsApiService } from '../../services/returns-api.service';
import { of } from 'rxjs';

describe('ReturnsPage', () => {
  let component: ReturnsPage;
  let fixture: ComponentFixture<ReturnsPage>;

  const mockReturnsApi = {
    getReturns: () => of({ data: [], meta: { total: 0, currentPage: 1, lastPage: 1 } })
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ReturnsApiService, useValue: mockReturnsApi }
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ReturnsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
