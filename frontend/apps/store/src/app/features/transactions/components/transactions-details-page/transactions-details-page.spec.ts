import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TransactionsDetailsPage } from './transactions-details-page';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';

describe('TransactionsDetailsPage', () => {
  let component: TransactionsDetailsPage;
  let fixture: ComponentFixture<TransactionsDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionsDetailsPage],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            params: of({}),
            snapshot: {
              queryParams: {},
            },
          },
        },
        {
          provide: MessageService,
          useValue: {
            snapshot: {
              paramMap: {
                get: () => 'test-id', // adjust to match your param name
              },
            },
            paramMap: of({
              get: () => 'test-id',
            }),
          },
        },
      ],
    })
      .overrideComponent(TransactionsDetailsPage, {
        set: { template: '' },
      })
      .compileComponents();

    fixture = TestBed.createComponent(TransactionsDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
