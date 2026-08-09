import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TransactionsPage } from './transactions-page';
import {MessageService} from 'primeng/api';
import {of} from 'rxjs';

describe('TransactionsPage', () => {
  let component: TransactionsPage;
  let fixture: ComponentFixture<TransactionsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionsPage],
      providers: [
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
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
