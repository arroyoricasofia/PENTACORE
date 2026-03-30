import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { PublicQueuePage } from './public-queue-page';
import { ReleasingApiService } from '../../services/releasing-api';

describe('PublicQueuePage', () => {
  let component: PublicQueuePage;
  let fixture: ComponentFixture<PublicQueuePage>;

  const releasingApiMock = {
    getQueue: () => of([]),
    getQueueStream: () => of([]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicQueuePage],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
            },
          },
        },
        { provide: ReleasingApiService, useValue: releasingApiMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PublicQueuePage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
