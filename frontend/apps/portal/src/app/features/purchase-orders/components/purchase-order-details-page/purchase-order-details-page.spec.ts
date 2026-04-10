import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { PurchaseOrderDetailsPage } from './purchase-order-details-page';
import { PurchaseRequisitionsApiService } from '../../services/purchase-requisitions-api.service';

describe('PurchaseOrderDetailsPage', () => {
  let component: PurchaseOrderDetailsPage;
  let fixture: ComponentFixture<PurchaseOrderDetailsPage>;

  beforeEach(async () => {
    const mockActivatedRoute = {
      snapshot: { paramMap: { get: () => null } },
    };

    await TestBed.configureTestingModule({
      imports: [PurchaseOrderDetailsPage],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        {
          provide: PurchaseRequisitionsApiService,
          useValue: {
            getRequisition: () => of(null),
            cancelRequisition: () => of(void 0),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PurchaseOrderDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
